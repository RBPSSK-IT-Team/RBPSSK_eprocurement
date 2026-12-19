const chairmanSupplierTermsService =
    require('../services/chairmanSupplierTerms.service');


// =====================================================
// Create Supplier Terms & Conditions
// =====================================================

const createTerms = async (req, res) => {
    try {
        const {
            meetingId,
            enquiryId,
            supplierId,
            termsConditions
        } = req.body;

        const createdBy =
            req.user?.userId ||
            req.user?.user_id;

        const result =
            await chairmanSupplierTermsService.createTerms({
                meetingId,
                enquiryId,
                supplierId,
                termsConditions,
                createdBy
            });

        return res.status(201).json({
            success: true,
            message:
                'Terms & Conditions saved successfully.',
            data: result
        });

    } catch (error) {
        console.error(
            'Create Supplier Terms Error:',
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================================
// Update Supplier Terms & Conditions
// =====================================================

const updateTerms = async (req, res) => {
    try {
        const {
            termsConditions
        } = req.body;

        const {
            termsId
        } = req.params;

        const result =
            await chairmanSupplierTermsService.updateTerms(
                termsId,
                {
                    termsConditions
                }
            );

        return res.status(200).json({
            success: true,
            message:
                'Terms & Conditions updated successfully.',
            data: result
        });

    } catch (error) {
        console.error(
            'Update Supplier Terms Error:',
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================================
// Get Terms By ID
// =====================================================

const getTermsById = async (req, res) => {
    try {
        const {
            termsId
        } = req.params;

        const result =
            await chairmanSupplierTermsService
                .getTermsById(termsId);

        if (!result) {
            return res.status(404).json({
                success: false,
                message:
                    'Terms & Conditions not found.'
            });
        }

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error(
            'Get Supplier Terms Error:',
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================================
// Get All Supplier Terms
// For Meeting + Enquiry
// =====================================================

const getTermsByMeetingAndEnquiry = async (
    req,
    res
) => {
    try {
        const {
            meetingId,
            enquiryId
        } = req.params;

        const result =
            await chairmanSupplierTermsService
                .getTermsByMeetingAndEnquiry(
                    meetingId,
                    enquiryId
                );

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error(
            'Get Meeting Supplier Terms Error:',
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================================
// Get Terms For Specific Supplier
// =====================================================

const getTermsBySupplier = async (
    req,
    res
) => {
    try {
        const {
            meetingId,
            enquiryId,
            supplierId
        } = req.params;

        const result =
            await chairmanSupplierTermsService
                .getTermsBySupplier(
                    meetingId,
                    enquiryId,
                    supplierId
                );

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error(
            'Get Supplier Terms Error:',
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================================
// Delete Supplier Terms
// =====================================================

const deleteTerms = async (req, res) => {
    try {
        const {
            termsId
        } = req.params;

        await chairmanSupplierTermsService
            .deleteTerms(termsId);

        return res.status(200).json({
            success: true,
            message:
                'Terms & Conditions deleted successfully.'
        });

    } catch (error) {
        console.error(
            'Delete Supplier Terms Error:',
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================================
// Export Controller
// =====================================================

module.exports = {
    createTerms,
    updateTerms,
    getTermsById,
    getTermsByMeetingAndEnquiry,
    getTermsBySupplier,
    deleteTerms
};