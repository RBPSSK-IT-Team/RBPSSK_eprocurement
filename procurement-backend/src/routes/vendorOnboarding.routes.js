const express = require('express');
const controller = require('../controllers/vendorOnboarding.controller');
const { authenticateToken, requirePasswordChanged } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const { handleVendorDocumentUpload } = require('../middleware/vendorUpload.middleware');
const { verifyCaptcha } = require('../middleware/captcha.middleware');
const { createRateLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

const adminOnly = [
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('PURCHASE_ADMIN')
];

const vendorOnly = [
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('SUPPLIER')
];

const publicRegisterLimiter = createRateLimiter({
    name: 'vendor-public-register',
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').trim().toLowerCase()}`,
    message: 'Too many registration attempts. Please try again later.'
});

const publicVerifyOtpLimiter = createRateLimiter({
    name: 'vendor-public-verify-otp',
    windowMs: 15 * 60 * 1000,
    max: 15,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').trim().toLowerCase()}`,
    message: 'Too many OTP verification attempts. Please try again later.'
});

const publicResendOtpLimiter = createRateLimiter({
    name: 'vendor-public-resend-otp',
    windowMs: 15 * 60 * 1000,
    max: 6,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').trim().toLowerCase()}`,
    message: 'Too many OTP resend requests. Please wait before trying again.'
});

// Public Self-Registration (Flipkart-style)
router.post('/public/register', publicRegisterLimiter, verifyCaptcha, controller.registerSelfVendor);
router.post('/public/verify-otp', publicVerifyOtpLimiter, controller.verifySelfVendorOtp);
router.post('/public/resend-otp', publicResendOtpLimiter, verifyCaptcha, controller.resendSelfVendorOtp);

// Admin: Vendor Onboarding & Approval (keeps Admin-Initiated flow intact)
router.post('/admin/accounts', ...adminOnly, controller.createVendorAccount);
router.get('/admin/notifications-summary', ...adminOnly, controller.getAdminNotificationsSummary);
router.get('/admin/registrations', ...adminOnly, controller.listRegistrationsForAdmin);
router.get('/admin/registrations/:supplierId', ...adminOnly, controller.getRegistrationDetailsForAdmin);
router.post('/admin/registrations/:supplierId/approve', ...adminOnly, controller.approveVendorProfile);
router.post('/admin/registrations/:supplierId/reject', ...adminOnly, controller.rejectVendorProfile);
router.post('/admin/registrations/:supplierId/reopen', ...adminOnly, controller.reopenVendorProfile);
router.post('/admin/registrations/:supplierId/reopen-request/reject', ...adminOnly, controller.rejectReopenRequest);
router.get('/admin/registrations/:supplierId/change-logs/export', ...adminOnly, controller.exportVendorChangeLogsCsv);
router.get('/admin/registrations/:supplierId/certificate/pdf', ...adminOnly, controller.downloadVendorCertificatePdfForAdmin);
router.get('/admin/documents/:documentId/download', ...adminOnly, controller.downloadDocumentForAdmin);

// Vendor Self-Service: Profile & Supporting Documents
router.get('/me/profile', ...vendorOnly, controller.getMyProfile);
router.put('/me/profile/draft', ...vendorOnly, controller.saveProfileDraft);
router.post('/me/profile/submit', ...vendorOnly, controller.submitProfileForApproval);
router.post('/me/profile/reopen-request', ...vendorOnly, controller.requestMyProfileReopen);
router.post('/me/profile/reopen-request/withdraw', ...vendorOnly, controller.withdrawMyReopenRequest);
router.get('/me/certificate/pdf', ...vendorOnly, controller.downloadMyCertificatePdf);
router.post('/me/documents', ...vendorOnly, handleVendorDocumentUpload, controller.uploadMyDocument);
router.delete('/me/documents/:documentId', ...vendorOnly, controller.deleteMyDocument);
router.get('/me/documents/:documentId/download', ...vendorOnly, controller.downloadMyDocument);

module.exports = router;
