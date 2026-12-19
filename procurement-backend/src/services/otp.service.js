const crypto = require('crypto');
const db = require('../config/db');
const { computeOtpHash } = require('./encryption.service');
const notificationService = require('./notification.service');
const emailService = require('./email.service');

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES || 10);
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);
const OTP_RESEND_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60);
const OTP_MAX_RESENDS = Number(process.env.OTP_MAX_RESENDS || 5);

const httpError = (message, statusCode = 400, code = null) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    if (code) err.code = code;
    return err;
};

const generateNumericOtp = () => String(crypto.randomInt(100000, 1000000));

const issueOtp = async ({
    purpose,
    channel = 'EMAIL',
    recipient,
    recipientName,
    targetType,
    targetId,
    ipAddress = null,
    connection = null,
    enforceResendCooldown = false
}) => {
    const conn = connection || db;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // Check recent active OTP for cooldown & resend tracking
    const [existingRows] = await conn.execute(
        `SELECT otp_id, resend_count, last_sent_at, locked_until
         FROM verification_otps
         WHERE purpose = ? AND channel = ? AND target_type = ? AND target_id = ?
           AND consumed_at IS NULL
         ORDER BY otp_id DESC
         LIMIT 1`,
        [purpose, channel, targetType, targetId]
    );

    let nextResendCount = 0;
    const latest = existingRows[0];
    if (latest) {
        if (latest.locked_until && new Date(latest.locked_until) > now) {
            throw httpError('Too many invalid OTP attempts. Please wait before requesting a new code.', 429, 'OTP_LOCKED');
        }
        if (enforceResendCooldown) {
            const elapsedSec = Math.floor((now.getTime() - new Date(latest.last_sent_at).getTime()) / 1000);
            if (elapsedSec < OTP_RESEND_COOLDOWN_SECONDS) {
                throw httpError(
                    `Please wait ${OTP_RESEND_COOLDOWN_SECONDS - elapsedSec} seconds before requesting another OTP.`,
                    429,
                    'OTP_COOLDOWN'
                );
            }
            if (Number(latest.resend_count) >= OTP_MAX_RESENDS) {
                throw httpError('Maximum OTP resend limit reached. Please start registration again later.', 429, 'OTP_RESEND_LIMIT');
            }
            nextResendCount = Number(latest.resend_count) + 1;
        }
    }

    // Invalidate all previous unconsumed OTPs for this target+purpose
    await conn.execute(
        `UPDATE verification_otps
         SET consumed_at = CURRENT_TIMESTAMP
         WHERE purpose = ? AND channel = ? AND target_type = ? AND target_id = ?
           AND consumed_at IS NULL`,
        [purpose, channel, targetType, targetId]
    );

    const otp = generateNumericOtp();
    const otpHash = computeOtpHash(otp);

    const [insertRes] = await conn.execute(
        `INSERT INTO verification_otps
        (purpose, channel, recipient, target_type, target_id, otp_hash, attempts, max_attempts, resend_count, last_sent_at, expires_at, ip_address)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, ?, ?)`,
        [purpose, channel, recipient, targetType, targetId, otpHash, OTP_MAX_ATTEMPTS, nextResendCount, expiresAt, ipAddress]
    );

    const delivery = await notificationService.sendOtpNotification({
        channel,
        to: recipient,
        recipientName,
        otp,
        purpose,
        expiresMinutes: OTP_EXPIRY_MINUTES
    });

    const allowDevPreview =
        process.env.NODE_ENV !== 'production' &&
        channel === 'EMAIL' &&
        !emailService.isSmtpConfigured();

    return {
        otpId: insertRes.insertId,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        emailSent: Boolean(delivery.sent),
        emailSkipped: Boolean(delivery.skipped),
        ...(allowDevPreview ? { devPreviewOtp: otp } : {})
    };
};

const verifyOtp = async ({
    purpose,
    channel = 'EMAIL',
    recipient,
    otp,
    connection = null
}) => {
    const conn = connection || db;
    const cleanOtp = String(otp || '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
        throw httpError('A valid 6-digit OTP is required', 400, 'INVALID_OTP_FORMAT');
    }

    const [rows] = await conn.execute(
        `SELECT *
         FROM verification_otps
         WHERE purpose = ? AND channel = ? AND recipient = ? AND consumed_at IS NULL
         ORDER BY otp_id DESC
         LIMIT 1
         FOR UPDATE`,
        [purpose, channel, recipient]
    );

    const record = rows[0];
    if (!record) {
        throw httpError('No active OTP found. Please request a new verification code.', 400, 'OTP_NOT_FOUND');
    }

    const now = new Date();
    if (record.locked_until && new Date(record.locked_until) > now) {
        throw httpError('OTP verification temporarily locked due to too many failed attempts.', 429, 'OTP_LOCKED');
    }

    if (new Date(record.expires_at) <= now) {
        throw httpError('OTP has expired. Please request a new verification code.', 400, 'OTP_EXPIRED');
    }

    if (Number(record.attempts) >= Number(record.max_attempts)) {
        throw httpError('Maximum OTP verification attempts exceeded. Please request a new code.', 429, 'OTP_MAX_ATTEMPTS');
    }

    const candidateHash = computeOtpHash(cleanOtp);
    const isMatch = crypto.timingSafeEqual(
        Buffer.from(candidateHash, 'hex'),
        Buffer.from(record.otp_hash, 'hex')
    );

    if (!isMatch) {
        const nextAttempts = Number(record.attempts) + 1;
        const lockUntil = nextAttempts >= Number(record.max_attempts)
            ? new Date(now.getTime() + 15 * 60 * 1000)
            : null;

        await conn.execute(
            `UPDATE verification_otps
             SET attempts = ?, locked_until = ?, updated_at = CURRENT_TIMESTAMP
             WHERE otp_id = ?`,
            [nextAttempts, lockUntil, record.otp_id]
        );

        const remaining = Math.max(0, Number(record.max_attempts) - nextAttempts);
        throw httpError(
            remaining > 0
                ? `Invalid OTP. ${remaining} attempt(s) remaining.`
                : 'Maximum OTP attempts exceeded. Please request a new verification code.',
            remaining > 0 ? 400 : 429,
            remaining > 0 ? 'OTP_MISMATCH' : 'OTP_MAX_ATTEMPTS'
        );
    }

    await conn.execute(
        `UPDATE verification_otps
         SET consumed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE otp_id = ?`,
        [record.otp_id]
    );

    return record;
};

module.exports = {
    OTP_EXPIRY_MINUTES,
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_SECONDS,
    issueOtp,
    verifyOtp
};
