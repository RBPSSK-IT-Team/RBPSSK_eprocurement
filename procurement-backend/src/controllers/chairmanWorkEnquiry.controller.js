const service =
    require('../services/chairmanWorkComparative.service');


// =========================================================
// CHAIRMAN - WORK ENQUIRY CONTROLLER
// =========================================================

const sendError = (res, error, fallbackMessage) => {

    const statusCode = error.statusCode || 500;

    if (statusCode >= 500) {
        console.error(fallbackMessage, error.message);
    }

    return res.status(statusCode).json({
        success: false,
        message:
            statusCode >= 500 && !error.statusCode
                ? fallbackMessage
                : error.message
    });
};


// GET /api/v1/chairman/work-enquiries
const listWorkEnquiries = async (req, res) => {

    try {

        const data = await service.listMeetingWorkEnquiries();

        return res.status(200).json({
            success: true,
            message: 'Work enquiries fetched successfully',
            data
        });

    } catch (error) {
        return sendError(res, error, 'Failed to fetch work enquiries');
    }
};


// GET /api/v1/chairman/work-enquiries/:workEnquiryId/comparative?meetingId=
const getComparative = async (req, res) => {

    try {

        const data = await service.getWorkComparative({
            meetingId: req.query.meetingId,
            workEnquiryId: req.params.workEnquiryId,
            audit: {
                userId: req.user.userId,
                ipAddress: req.ip,
                userAgent: req.headers['user-agent']
            }
        });

        return res.status(200).json({
            success: true,
            message: 'Work comparative fetched successfully',
            data
        });

    } catch (error) {
        return sendError(res, error, 'Failed to fetch work comparative');
    }
};


// POST /api/v1/chairman/work-enquiries/:workEnquiryId/suppliers/:supplierId/discount
// body: { meetingId, discountType: FIXED|PERCENTAGE, discountValue }
// Gross / discount / net are calculated by the backend ONLY.
const applyDiscount = async (req, res) => {

    try {

        const {
            meetingId,
            discountType,
            discountValue
        } = req.body || {};

        const data = await service.applyWorkDiscount({
            meetingId,
            workEnquiryId: req.params.workEnquiryId,
            supplierId: req.params.supplierId,
            discountType,
            discountValue,
            createdBy: req.user.userId
        });

        return res.status(201).json({
            success: true,
            message: 'Discount saved successfully',
            data
        });

    } catch (error) {
        return sendError(res, error, 'Failed to save discount');
    }
};


module.exports = {
    listWorkEnquiries,
    getComparative,
    applyDiscount
};
