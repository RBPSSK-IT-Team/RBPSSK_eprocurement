const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const db = require('../config/db');
const authRepository = require('../repositories/auth.repository');
const otpService = require('./otp.service');
const { normalizeEmail } = require('../utils/vendorNormalization.util');

const httpError = (message, statusCode = 400, code = null) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    if (code) err.code = code;
    return err;
};

const validatePasswordStrength = (password) => {
    const nextPassword = String(password || '');

    if (nextPassword.length < 8) {
        throw httpError('Password must be at least 8 characters long', 400);
    }

    if (!/[A-Za-z]/.test(nextPassword) || !/\d/.test(nextPassword)) {
        throw httpError('Password must contain at least one letter and one number', 400);
    }

    return nextPassword;
};

const buildTokenPayload = (user) => ({
    userId: user.user_id,
    username: user.username,
    role: user.role,
    supplierId: user.supplier_id,
    mustChangePassword: Boolean(user.must_change_password)
});

const buildUserResponse = (user) => ({
    userId: user.user_id,
    username: user.username,
    role: user.role,
    supplierId: user.supplier_id,
    fullName: user.full_name,
    email: user.email,
    mobile: user.mobile || null,
    emailVerified: Boolean(user.email_verified),
    mustChangePassword: Boolean(user.must_change_password),
    approvalStatus: user.role === 'SUPPLIER' ? (user.approval_status || null) : null,
    approvalType: user.role === 'SUPPLIER' ? (user.approval_type || null) : null,
    registrationSource: user.role === 'SUPPLIER' ? (user.registration_source || null) : null,
    registrationCode: user.role === 'SUPPLIER' ? (user.registration_code || null) : null,
    vendorCode: user.role === 'SUPPLIER' ? (user.vendor_code || null) : null
});

const signUserToken = (user) =>
    jwt.sign(buildTokenPayload(user), process.env.JWT_SECRET, { expiresIn: '8h' });

const login = async (identifier, password) => {
    if (!identifier || !password) {
        throw new Error('Email / Username and password are required');
    }

    const user = await authRepository.findUserByLoginIdentifier(String(identifier).trim());

    if (!user) {
        throw new Error('Invalid credentials');
    }

    if (!user.is_active) {
        throw new Error('User account is inactive');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
        throw new Error('Invalid credentials');
    }

    await authRepository.updateLastLogin(user.user_id);

    return {
        token: signUserToken(user),
        user: buildUserResponse(user)
    };
};

const changePassword = async ({ userId, currentPassword, newPassword }) => {
    if (!currentPassword || !newPassword) {
        throw httpError('Current password and new password are required', 400);
    }

    const nextPassword = validatePasswordStrength(newPassword);

    const user = await authRepository.findUserById(userId);

    if (!user || !user.is_active) {
        throw httpError('Active user account not found', 403);
    }

    const currentValid = await bcrypt.compare(String(currentPassword), user.password_hash);

    if (!currentValid) {
        throw httpError('Current password is incorrect', 403);
    }

    const sameAsCurrent = await bcrypt.compare(nextPassword, user.password_hash);

    if (sameAsCurrent) {
        throw httpError('New password must be different from your current password', 400);
    }

    const newHash = await bcrypt.hash(nextPassword, 12);
    await authRepository.updatePassword(userId, newHash);

    const updatedUser = await authRepository.findUserById(userId);

    return {
        token: signUserToken(updatedUser),
        user: buildUserResponse(updatedUser)
    };
};

const requestPasswordReset = async ({ identifier, ipAddress = null }) => {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) {
        throw httpError('Email, Username, or Vendor Code is required', 400);
    }

    const genericMessage =
        'If an active account matches that identifier, a password reset OTP has been sent to its registered email.';

    const user = await authRepository.findUserByLoginIdentifier(cleanId);
    const recipient = normalizeEmail(user?.normalized_email || user?.email);

    if (!user || !user.is_active || !recipient) {
        return { message: genericMessage };
    }

    const otpMeta = await otpService.issueOtp({
        purpose: 'PASSWORD_RESET',
        channel: 'EMAIL',
        recipient,
        recipientName: user.full_name || user.username,
        targetType: 'USER',
        targetId: user.user_id,
        ipAddress
    });

    return {
        message: genericMessage,
        expiresInMinutes: otpMeta.expiresInMinutes,
        ...(otpMeta.devPreviewOtp ? { devPreviewOtp: otpMeta.devPreviewOtp } : {})
    };
};

const resetPassword = async ({ identifier, otp, newPassword }) => {
    const cleanId = String(identifier || '').trim();
    if (!cleanId || !otp || !newPassword) {
        throw httpError('Identifier, OTP, and new password are required', 400);
    }

    const nextPassword = validatePasswordStrength(newPassword);

    const user = await authRepository.findUserByLoginIdentifier(cleanId);
    const recipient = normalizeEmail(user?.normalized_email || user?.email);

    if (!user || !user.is_active || !recipient) {
        throw httpError('Invalid or expired OTP', 400);
    }

    const sameAsCurrent = await bcrypt.compare(nextPassword, user.password_hash);
    if (sameAsCurrent) {
        throw httpError('New password must be different from your current password', 400);
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const verifiedOtp = await otpService.verifyOtp({
            purpose: 'PASSWORD_RESET',
            channel: 'EMAIL',
            recipient,
            otp,
            connection
        });

        if (verifiedOtp.target_type !== 'USER' || Number(verifiedOtp.target_id) !== Number(user.user_id)) {
            throw httpError('Invalid password reset OTP for this account', 400);
        }

        const newHash = await bcrypt.hash(nextPassword, 12);
        await authRepository.updatePassword(user.user_id, newHash, connection);

        if (user.role === 'SUPPLIER' && user.supplier_id) {
            const [vpRows] = await connection.execute(
                `SELECT profile_id, profile_version, approval_status
                 FROM vendor_profiles
                 WHERE supplier_id = ?
                 LIMIT 1`,
                [user.supplier_id]
            );
            if (vpRows[0]) {
                await connection.execute(
                    `INSERT INTO vendor_profile_history
                    (profile_id, supplier_id, profile_version, action, from_status, to_status, reason, profile_snapshot, acted_by)
                    VALUES (?, ?, ?, 'PASSWORD_RESET', ?, ?, 'Password reset via verified email OTP', ?, ?)`,
                    [
                        vpRows[0].profile_id,
                        user.supplier_id,
                        vpRows[0].profile_version,
                        vpRows[0].approval_status,
                        vpRows[0].approval_status,
                        JSON.stringify({ event: 'PASSWORD_RESET', user_id: user.user_id }),
                        user.user_id
                    ]
                );
            }
        }

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    return { reset: true };
};

const getMe = async (userId) => {
    const user = await authRepository.findUserById(userId);

    if (!user || !user.is_active) {
        throw httpError('User account not found or inactive', 401);
    }

    return buildUserResponse(user);
};

module.exports = {
    login,
    changePassword,
    requestPasswordReset,
    resetPassword,
    getMe,
    buildUserResponse,
    signUserToken,
    validatePasswordStrength
};
