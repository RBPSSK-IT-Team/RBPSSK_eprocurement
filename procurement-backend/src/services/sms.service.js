/**
 * SMS notification adapter stub for future AWS SNS / DLT SMS integration.
 * Email OTP is active in Phase 1; SMS OTP can be enabled here without
 * modifying auth, OTP, or vendor registration services.
 */
const isSmsConfigured = () => Boolean(process.env.SMS_PROVIDER && process.env.SMS_PROVIDER !== 'disabled');

const sendOtpSms = async ({ to, otp, purpose, expiresMinutes }) => {
    if (!isSmsConfigured()) {
        console.warn(`[SMS] SMS provider not configured; skipping SMS OTP to ${to} (${purpose})`);
        return { sent: false, skipped: true, reason: 'SMS provider not configured' };
    }

    // Future AWS SNS / DLT gateway implementation hook
    void otp;
    void expiresMinutes;
    return { sent: false, skipped: true, reason: 'SMS provider integration pending' };
};

module.exports = {
    isSmsConfigured,
    sendOtpSms
};
