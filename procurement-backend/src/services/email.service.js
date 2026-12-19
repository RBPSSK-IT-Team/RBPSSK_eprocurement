const nodemailer = require('nodemailer');

const getSmtpConfig = () => {
    const host = (process.env.SMTP_HOST || '').trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';
    const user = (process.env.SMTP_USER || '').trim();
    const pass = process.env.SMTP_PASSWORD || '';
    const from = (process.env.SMTP_FROM || user || 'no-reply@purchase-system.local').trim();

    return {
        host,
        port,
        secure,
        user,
        pass,
        from
    };
};

const isSmtpConfigured = () => {
    const cfg = getSmtpConfig();
    return Boolean(cfg.host);
};

let cachedTransporter = null;

const getTransporter = () => {
    if (!isSmtpConfigured()) {
        return null;
    }

    if (!cachedTransporter) {
        const cfg = getSmtpConfig();
        const transportOptions = {
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure
        };

        if (cfg.user && cfg.pass) {
            transportOptions.auth = {
                user: cfg.user,
                pass: cfg.pass
            };
        }

        cachedTransporter = nodemailer.createTransport(transportOptions);
    }

    return cachedTransporter;
};

/**
 * Sends an email when SMTP is configured; gracefully skips otherwise.
 */
const sendMailSafe = async ({ to, subject, text, html }) => {
    if (!to || !String(to).trim()) {
        return { sent: false, skipped: true, reason: 'No recipient email address' };
    }

    if (!isSmtpConfigured()) {
        console.warn(`[Email] SMTP_HOST not configured; skipping email to ${to} (${subject})`);
        return { sent: false, skipped: true, reason: 'SMTP not configured' };
    }

    try {
        const transporter = getTransporter();
        const cfg = getSmtpConfig();
        const info = await transporter.sendMail({
            from: cfg.from,
            to: String(to).trim(),
            subject,
            text,
            html
        });

        return { sent: true, skipped: false, messageId: info.messageId };
    } catch (error) {
        console.error(`[Email] Failed sending "${subject}" to ${to}:`, error.message);
        return { sent: false, skipped: false, error: error.message };
    }
};

const sendVendorCredentialsEmail = async ({
    to,
    vendorName,
    vendorCode,
    username,
    temporaryPassword
}) => {
    const subject = `Vendor Registration Initiated - ${vendorCode}`;
    const text = [
        `Dear ${vendorName},`,
        '',
        'Your Vendor account has been initiated in the Purchase Management System.',
        `Vendor Code: ${vendorCode}`,
        `Username: ${username}`,
        `Temporary Password: ${temporaryPassword}`,
        '',
        'Please sign in and change your password on your first login, then complete your Vendor Registration Profile and submit it for approval.'
    ].join('\n');

    return sendMailSafe({ to, subject, text });
};

const sendVendorStatusEmail = async ({
    to,
    vendorName,
    vendorCode,
    registrationCode = null,
    status,
    reason = null
}) => {
    const statusLabels = {
        PENDING_APPROVAL: 'Submitted for Approval',
        APPROVED: 'Approved',
        REJECTED: 'Rejected',
        REOPENED: 'Reopened for Update',
        REOPEN_REQUEST_REJECTED: 'Reopen Request Declined'
    };

    const displayCode = vendorCode || registrationCode || 'PENDING';
    const label = statusLabels[status] || status;
    const subject = `Vendor Profile ${label} - ${displayCode}`;
    const lines = [
        `Dear ${vendorName},`,
        '',
        status === 'REOPEN_REQUEST_REJECTED'
            ? `Your request to reopen Vendor Registration Profile (${displayCode}) was declined by Purchase Admin.`
            : `Your Vendor Registration Profile (${displayCode}) status is now: ${label}.`
    ];

    if (status === 'APPROVED' && registrationCode && vendorCode) {
        lines.push(`Application ID: ${registrationCode}`);
        lines.push(`Assigned Permanent Vendor Code: ${vendorCode}`);
    }

    if (reason) {
        lines.push(`Reason / Remarks: ${reason}`);
    }

    if (status === 'APPROVED') {
        lines.push('You now have access to Purchase Enquiry and Work Enquiry quotations.');
    } else if (status === 'REJECTED' || status === 'REOPENED') {
        lines.push('Please sign in, update your profile/documents as needed, and resubmit for approval.');
    }

    return sendMailSafe({
        to,
        subject,
        text: lines.join('\n')
    });
};

const sendOtpEmail = async ({
    to,
    recipientName = 'Vendor',
    otp,
    purpose = 'VENDOR_REGISTRATION',
    expiresMinutes = 10
}) => {
    const purposeTitles = {
        VENDOR_REGISTRATION: 'Vendor Registration Email Verification',
        PASSWORD_RESET: 'Password Reset Verification Code',
        MOBILE_VERIFICATION: 'Account Verification Code'
    };

    const title = purposeTitles[purpose] || 'Verification Code';
    const subject = `${title} - Purchase Management System`;
    const text = [
        `Dear ${recipientName},`,
        '',
        `Your one-time verification code (OTP) is: ${otp}`,
        '',
        `This code expires in ${expiresMinutes} minutes. Do not share this code with anyone.`,
        'If you did not request this, please ignore this email.'
    ].join('\n');

    return sendMailSafe({ to, subject, text });
};

module.exports = {
    isSmtpConfigured,
    sendMailSafe,
    sendVendorCredentialsEmail,
    sendVendorStatusEmail,
    sendOtpEmail
};
