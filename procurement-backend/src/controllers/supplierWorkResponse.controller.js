const service =
    require('../services/supplierWorkResponse.service');


// =========================================================
// SUPPLIER - WORK ENQUIRY RESPONSE CONTROLLER
// =========================================================

const requireSupplier = (req, res) => {

    const supplierId = req.user?.supplierId;

    if (!supplierId) {
        res.status(403).json({
            success: false,
            message: 'Supplier account is required'
        });
        return null;
    }

    return supplierId;
};


const sendError = (res, error, fallback) => {

    return res.status(error.statusCode || 400).json({
        success: false,
        message: error.message || fallback
    });
};


const getMyWorkEnquiries = async (req, res) => {

    try {

        const supplierId = requireSupplier(req, res);
        if (!supplierId) return;

        const data = await service.getMyWorkEnquiries(supplierId);

        return res.status(200).json({
            success: true,
            message: 'Assigned work enquiries fetched successfully',
            data
        });

    } catch (error) {
        console.error('Get supplier work enquiries error:', error.message);
        return sendError(res, {
            ...error,
            message: error.message,
            statusCode: error.statusCode || 500
        }, 'Failed to fetch assigned work enquiries');
    }
};


const getWorkEnquiryDetails = async (req, res) => {

    try {

        const supplierId = requireSupplier(req, res);
        if (!supplierId) return;

        const data = await service.getWorkEnquiryForSupplier({
            workEnquiryId: req.params.workEnquiryId,
            supplierId
        });

        return res.status(200).json({
            success: true,
            message: 'Work enquiry details fetched successfully',
            data
        });

    } catch (error) {
        console.error('Get supplier work enquiry error:', error.message);
        return sendError(res, {
            ...error,
            message: error.message,
            statusCode: error.statusCode || 500
        }, 'Failed to fetch work enquiry details');
    }
};


const saveDraft = async (req, res) => {

    try {

        const supplierId = requireSupplier(req, res);
        if (!supplierId) return;

        const {
            totalAmount,
            rateValidUntil,
            remarks
        } = req.body || {};

        const data = await service.saveDraft({
            workEnquiryId: req.params.workEnquiryId,
            supplierId,
            totalAmount,
            rateValidUntil,
            remarks
        });

        return res.status(200).json({
            success: true,
            message: 'Work quotation draft saved successfully',
            data
        });

    } catch (error) {
        console.error('Save work quotation draft error:', error.message);
        return sendError(res, error, 'Failed to save work quotation draft');
    }
};


const submitResponse = async (req, res) => {

    try {

        const supplierId = requireSupplier(req, res);
        if (!supplierId) return;

        const {
            totalAmount,
            rateValidUntil,
            remarks,
            password
        } = req.body || {};

        // 401 is reserved for an expired login session; a missing
        // password is reported the same way as in the Purchase flow.
        if (!password || !String(password).trim()) {
            return res.status(401).json({
                success: false,
                message: 'Password is required'
            });
        }

        const data = await service.submitResponse({
            workEnquiryId: req.params.workEnquiryId,
            supplierId,
            totalAmount,
            rateValidUntil,
            remarks,
            password: String(password)
        });

        return res.status(200).json({
            success: true,
            message: 'Work quotation submitted successfully',
            data
        });

    } catch (error) {
        console.error('Submit work quotation error:', error.message);
        return sendError(res, error, 'Failed to submit work quotation');
    }
};


module.exports = {
    getMyWorkEnquiries,
    getWorkEnquiryDetails,
    saveDraft,
    submitResponse
};
