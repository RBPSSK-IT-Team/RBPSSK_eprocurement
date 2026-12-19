const fs = require('fs');
const path = require('path');
const service = require('../services/vendorOnboarding.service');
const { VENDOR_UPLOAD_ROOT } = require('../middleware/vendorUpload.middleware');

const sendError = (res, error, fallback) => {
    const status = error.statusCode || 400;
    if (status >= 500) {
        console.error(fallback, error.message);
    }
    return res.status(status).json({
        success: false,
        ...(error.code ? { code: error.code } : {}),
        message: error.message || fallback
    });
};

const streamDocumentFile = (res, doc) => {
    const resolvedRoot = path.resolve(VENDOR_UPLOAD_ROOT);
    const resolvedFile = path.resolve(doc.storage_path);

    if (!resolvedFile.startsWith(resolvedRoot + path.sep) && resolvedFile !== resolvedRoot) {
        return res.status(403).json({
            success: false,
            message: 'Invalid document storage path'
        });
    }

    if (!fs.existsSync(resolvedFile)) {
        return res.status(404).json({
            success: false,
            message: 'Document file not found on server'
        });
    }

    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(doc.original_file_name)}"`
    );
    return res.sendFile(resolvedFile);
};

// ============================================================================
// ADMIN ENDPOINTS
// ============================================================================
const createVendorAccount = async (req, res) => {
    try {
        const data = await service.createVendorAccount({
            ...req.body,
            createdBy: req.user.userId
        });

        return res.status(201).json({
            success: true,
            message: 'Vendor account created with temporary credentials',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to create vendor account');
    }
};

const listRegistrationsForAdmin = async (req, res) => {
    try {
        const [data, meta] = await Promise.all([
            service.listRegistrationsForAdmin({
                approvalStatus: req.query.approvalStatus,
                registrationSource: req.query.registrationSource,
                reopenRequestStatus: req.query.reopenRequestStatus,
                search: req.query.search
            }),
            service.getAdminAlertCounts()
        ]);

        return res.status(200).json({
            success: true,
            data,
            meta
        });
    } catch (error) {
        return sendError(res, error, 'Failed to load vendor registrations');
    }
};

const getAdminNotificationsSummary = async (req, res) => {
    try {
        const data = await service.getAdminAlertCounts();
        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to load notification summary');
    }
};

const getRegistrationDetailsForAdmin = async (req, res) => {
    try {
        const data = await service.getRegistrationDetailsForAdmin(req.params.supplierId);

        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to load vendor registration details');
    }
};

const approveVendorProfile = async (req, res) => {
    try {
        const data = await service.approveVendorProfile({
            supplierId: req.params.supplierId,
            officeUse: req.body?.officeUse || req.body,
            adminUserId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: 'Vendor profile approved and supplier synchronized',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to approve vendor profile');
    }
};

const rejectVendorProfile = async (req, res) => {
    try {
        const data = await service.rejectVendorProfile({
            supplierId: req.params.supplierId,
            rejectionReason: req.body?.rejectionReason || req.body?.reason,
            officeUse: req.body?.officeUse || req.body,
            adminUserId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: 'Vendor profile rejected',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to reject vendor profile');
    }
};

const reopenVendorProfile = async (req, res) => {
    try {
        const data = await service.reopenVendorProfile({
            supplierId: req.params.supplierId,
            reopenReason: req.body?.reopenReason || req.body?.reason,
            adminUserId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: 'Vendor profile reopened for update',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to reopen vendor profile');
    }
};

const rejectReopenRequest = async (req, res) => {
    try {
        const data = await service.rejectReopenRequest({
            supplierId: req.params.supplierId,
            reviewNote: req.body?.reviewNote || req.body?.reason,
            adminUserId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: 'Vendor reopen request declined',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to decline reopen request');
    }
};

const exportVendorChangeLogsCsv = async (req, res) => {
    try {
        const { filename, csvContent } = await service.exportVendorChangeLogsCsv(req.params.supplierId);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
        return res.status(200).send(csvContent);
    } catch (error) {
        return sendError(res, error, 'Failed to export vendor change log');
    }
};

const downloadVendorCertificatePdfForAdmin = async (req, res) => {
    try {
        const { filename, buffer } = await service.generateVendorCertificatePdf(req.params.supplierId, {
            allowPending: true
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}"`);
        return res.status(200).send(buffer);
    } catch (error) {
        return sendError(res, error, 'Failed to generate vendor certificate');
    }
};

const downloadDocumentForAdmin = async (req, res) => {
    try {
        const doc = await service.getDocumentForDownload({
            documentId: req.params.documentId,
            requesterRole: req.user.role,
            requesterSupplierId: null
        });

        return streamDocumentFile(res, doc);
    } catch (error) {
        return sendError(res, error, 'Failed to download document');
    }
};

// ============================================================================
// VENDOR SELF-SERVICE ENDPOINTS
// ============================================================================
const getMyProfile = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.getMyProfile(supplierId);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return sendError(res, error, 'Failed to load vendor profile');
    }
};

const saveProfileDraft = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.saveProfileDraft({
            supplierId,
            userId: req.user.userId,
            payload: req.body || {}
        });

        return res.status(200).json({
            success: true,
            message: 'Vendor profile draft saved successfully',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to save vendor profile draft');
    }
};

const submitProfileForApproval = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.submitProfileForApproval({
            supplierId,
            userId: req.user.userId,
            payload: req.body || {}
        });

        return res.status(200).json({
            success: true,
            message: 'Vendor profile submitted for approval',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to submit vendor profile');
    }
};

const requestMyProfileReopen = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.requestReopenVendorProfile({
            supplierId,
            userId: req.user.userId,
            reason: req.body?.reason
        });

        return res.status(200).json({
            success: true,
            message: 'Reopen request submitted to Purchase Admin',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to submit reopen request');
    }
};

const withdrawMyReopenRequest = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.withdrawReopenRequest({
            supplierId,
            userId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: 'Reopen request withdrawn',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to withdraw reopen request');
    }
};

const downloadMyCertificatePdf = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const { filename, buffer } = await service.generateVendorCertificatePdf(supplierId);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}"`);
        return res.status(200).send(buffer);
    } catch (error) {
        return sendError(res, error, 'Failed to generate vendor certificate');
    }
};

const uploadMyDocument = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.uploadVendorDocument({
            supplierId,
            userId: req.user.userId,
            documentType: req.body?.documentType,
            expiryDate: req.body?.expiryDate,
            file: req.file
        });

        return res.status(201).json({
            success: true,
            message: 'Document uploaded successfully',
            data: {
                documentId: data.document_id,
                documentType: data.document_type,
                originalFileName: data.original_file_name,
                mimeType: data.mime_type,
                fileSize: data.file_size,
                expiryDate: data.expiryDate || null,
                expiryStatus: data.expiryStatus || null,
                daysToExpiry: data.daysToExpiry ?? null,
                uploadedAt: data.uploaded_at
            }
        });
    } catch (error) {
        return sendError(res, error, 'Failed to upload document');
    }
};

const deleteMyDocument = async (req, res) => {
    try {
        const supplierId = req.user?.supplierId;
        if (!supplierId) {
            return res.status(403).json({ success: false, message: 'Vendor account is required' });
        }

        const data = await service.deleteVendorDocument({
            supplierId,
            userId: req.user.userId,
            documentId: req.params.documentId
        });

        return res.status(200).json({
            success: true,
            message: 'Document removed successfully',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to delete document');
    }
};

const downloadMyDocument = async (req, res) => {
    try {
        const doc = await service.getDocumentForDownload({
            documentId: req.params.documentId,
            requesterRole: req.user.role,
            requesterSupplierId: req.user.supplierId
        });

        return streamDocumentFile(res, doc);
    } catch (error) {
        return sendError(res, error, 'Failed to download document');
    }
};

// ============================================================================
// PUBLIC SELF-REGISTRATION ENDPOINTS (EMAIL OTP -> REG-XXXXX)
// ============================================================================
const registerSelfVendor = async (req, res) => {
    try {
        const data = await service.initiateSelfRegistration({
            ...req.body,
            captchaVerified: Boolean(req.captchaVerified),
            ipAddress: req.ip || null,
            userAgent: req.get('user-agent') || null
        });

        return res.status(200).json({
            success: true,
            message: 'Verification OTP sent to your email address',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to initiate vendor registration');
    }
};

const verifySelfVendorOtp = async (req, res) => {
    try {
        const data = await service.verifySelfRegistrationOtp({
            email: req.body?.email,
            otp: req.body?.otp,
            ipAddress: req.ip || null
        });

        return res.status(201).json({
            success: true,
            message: 'Email verified and vendor application created',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to verify registration OTP');
    }
};

const resendSelfVendorOtp = async (req, res) => {
    try {
        const data = await service.resendSelfRegistrationOtp({
            email: req.body?.email,
            ipAddress: req.ip || null
        });

        return res.status(200).json({
            success: true,
            message: 'A new verification OTP has been sent to your email address',
            data
        });
    } catch (error) {
        return sendError(res, error, 'Failed to resend verification OTP');
    }
};

module.exports = {
    registerSelfVendor,
    verifySelfVendorOtp,
    resendSelfVendorOtp,
    createVendorAccount,
    getAdminNotificationsSummary,
    listRegistrationsForAdmin,
    getRegistrationDetailsForAdmin,
    approveVendorProfile,
    rejectVendorProfile,
    reopenVendorProfile,
    rejectReopenRequest,
    exportVendorChangeLogsCsv,
    downloadVendorCertificatePdfForAdmin,
    downloadDocumentForAdmin,
    getMyProfile,
    saveProfileDraft,
    submitProfileForApproval,
    requestMyProfileReopen,
    withdrawMyReopenRequest,
    downloadMyCertificatePdf,
    uploadMyDocument,
    deleteMyDocument,
    downloadMyDocument
};
