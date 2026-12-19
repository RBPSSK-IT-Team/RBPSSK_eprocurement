const emailService = require('./email.service');
const smsService = require('./sms.service');

const sendOtpNotification = async ({ channel = 'EMAIL', to, recipientName, otp, purpose, expiresMinutes }) => {
    const normalizedChannel = String(channel || 'EMAIL').toUpperCase();

    if (normalizedChannel === 'SMS') {
        return smsService.sendOtpSms({ to, otp, purpose, expiresMinutes });
    }

    return emailService.sendOtpEmail({
        to,
        recipientName,
        otp,
        purpose,
        expiresMinutes
    });
};

module.exports = {
    sendOtpNotification
};
