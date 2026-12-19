const authService = require('../services/auth.service');

const login = async (req, res) => {
    try {
        const identifier = req.body?.identifier ?? req.body?.username;
        const { password } = req.body || {};

        const result = await authService.login(identifier, password);

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: result
        });
    } catch (error) {
        console.error('Login error:', error.message);

        res.status(401).json({
            success: false,
            message: error.message
        });
    }
};

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};

        const result = await authService.changePassword({
            userId: req.user.userId,
            currentPassword,
            newPassword
        });

        res.status(200).json({
            success: true,
            message: 'Password updated successfully',
            data: result
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({
            success: false,
            message: error.message
        });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const identifier = req.body?.identifier ?? req.body?.email ?? req.body?.username;
        const result = await authService.requestPasswordReset({
            identifier,
            ipAddress: req.ip || null
        });

        res.status(200).json({
            success: true,
            message: result.message,
            data: result
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({
            success: false,
            code: error.code || undefined,
            message: error.message
        });
    }
};

const resetPassword = async (req, res) => {
    try {
        const identifier = req.body?.identifier ?? req.body?.email ?? req.body?.username;
        const { otp, newPassword } = req.body || {};

        await authService.resetPassword({
            identifier,
            otp,
            newPassword
        });

        res.status(200).json({
            success: true,
            message: 'Password has been reset successfully. Please sign in with your new password.'
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({
            success: false,
            code: error.code || undefined,
            message: error.message
        });
    }
};

const getMe = async (req, res) => {
    try {
        const user = await authService.getMe(req.user.userId);

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        res.status(error.statusCode || 401).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    login,
    changePassword,
    forgotPassword,
    resetPassword,
    getMe
};
