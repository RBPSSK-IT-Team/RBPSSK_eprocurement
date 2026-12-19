const express = require('express');

const authController = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { verifyCaptcha } = require('../middleware/captcha.middleware');
const { createRateLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

const loginLimiter = createRateLimiter({
    name: 'auth-login',
    windowMs: 15 * 60 * 1000,
    max: 25,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.identifier || req.body?.username || '').trim().toLowerCase()}`,
    message: 'Too many login attempts. Please wait a few minutes and try again.'
});

const forgotPasswordLimiter = createRateLimiter({
    name: 'auth-forgot-password',
    windowMs: 15 * 60 * 1000,
    max: 5,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.identifier || req.body?.email || '').trim().toLowerCase()}`,
    message: 'Too many password reset requests. Please try again later.'
});

const resetPasswordLimiter = createRateLimiter({
    name: 'auth-reset-password',
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.identifier || req.body?.email || '').trim().toLowerCase()}`,
    message: 'Too many password reset attempts. Please try again later.'
});

router.post('/login', loginLimiter, authController.login);
router.post('/forgot-password', forgotPasswordLimiter, verifyCaptcha, authController.forgotPassword);
router.post('/reset-password', resetPasswordLimiter, authController.resetPassword);
router.post('/change-password', authenticateToken, authController.changePassword);
router.get('/me', authenticateToken, authController.getMe);

module.exports = router;
