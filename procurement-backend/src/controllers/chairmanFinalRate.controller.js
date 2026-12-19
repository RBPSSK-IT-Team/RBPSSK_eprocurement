const chairmanFinalRateService =
    require('../services/chairmanFinalRate.service');


/**
 * Create Final Rate
 *
 * POST
 * /api/v1/chairman/final-rates
 */
const createFinalRate = async (req, res) => {

    try {

        const {
            meetingId,
            enquiryId,
            supplierId,
            enquiryItemId,
            finalRate,
            finalQuantity,
            discountLevel,
            itemDiscountType,
            itemDiscountValue
        } = req.body;


        const createdBy =
            req.user.userId ||
            req.user.user_id;


        const result =
            await chairmanFinalRateService
                .createFinalRate({

                    meetingId,

                    enquiryId,

                    supplierId,

                    enquiryItemId,

                    finalRate,

                    finalQuantity,
                    discountLevel,
                    itemDiscountType,
                    itemDiscountValue,

                    createdBy

                });


        return res.status(201).json({

            success: true,

            message:
                'Final rate saved successfully',

            data: result

        });

    } catch (error) {

        console.error(
            'Create final rate error:',
            error
        );


        if (
            error.message ===
            'Final rate already exists for this item'
        ) {

            return res.status(409).json({

                success: false,

                message: error.message

            });

        }


        return res.status(400).json({

            success: false,

            message:
                error.message ||
                'Failed to save final rate'

        });

    }

};


/**
 * Update Final Rate
 *
 * PUT
 * /api/v1/chairman/final-rates/:finalRateId
 */
const updateFinalRate = async (req, res) => {

    try {

        const {
            finalRateId
        } = req.params;


        const {
            finalRate,
            finalQuantity
        } = req.body;


        const result =
            await chairmanFinalRateService
                .updateFinalRate(

                    finalRateId,

                    {
                        finalRate,

                        finalQuantity
                    }

                );


        return res.status(200).json({

            success: true,

            message:
                'Final rate updated successfully',

            data: result

        });

    } catch (error) {

        console.error(
            'Update final rate error:',
            error
        );


        if (
            error.message ===
            'Final rate record not found'
        ) {

            return res.status(404).json({

                success: false,

                message: error.message

            });

        }


        return res.status(400).json({

            success: false,

            message:
                error.message ||
                'Failed to update final rate'

        });

    }

};


/**
 * Get Final Rate By ID
 *
 * GET
 * /api/v1/chairman/final-rates/:finalRateId
 */
const getFinalRateById = async (req, res) => {

    try {

        const {
            finalRateId
        } = req.params;


        const result =
            await chairmanFinalRateService
                .getFinalRateById(
                    finalRateId
                );


        return res.status(200).json({

            success: true,

            data: result

        });

    } catch (error) {

        console.error(
            'Get final rate error:',
            error
        );


        if (
            error.message ===
            'Final rate record not found'
        ) {

            return res.status(404).json({

                success: false,

                message: error.message

            });

        }


        return res.status(500).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch final rate'

        });

    }

};


/**
 * Get all final rates for meeting
 *
 * GET
 * /api/v1/chairman/final-rates/meeting/:meetingId
 */
const getFinalRatesByMeeting = async (
    req,
    res
) => {

    try {

        const {
            meetingId
        } = req.params;


        const result =
            await chairmanFinalRateService
                .getFinalRatesByMeeting(
                    meetingId
                );


        return res.status(200).json({

            success: true,

            data: result

        });

    } catch (error) {

        console.error(
            'Get meeting final rates error:',
            error
        );


        return res.status(400).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch meeting final rates'

        });

    }

};


/**
 * Get final rates for meeting + enquiry
 *
 * GET
 * /api/v1/chairman/final-rates/meeting/:meetingId/enquiry/:enquiryId
 */
const getFinalRatesByMeetingAndEnquiry = async (
    req,
    res
) => {

    try {

        const {
            meetingId,
            enquiryId
        } = req.params;


        const result =
            await chairmanFinalRateService
                .getFinalRatesByMeetingAndEnquiry(
                    meetingId,
                    enquiryId
                );


        return res.status(200).json({

            success: true,

            data: result

        });

    } catch (error) {

        console.error(
            'Get enquiry final rates error:',
            error
        );


        return res.status(400).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch enquiry final rates'

        });

    }

};


/**
 * Get final rates for supplier
 *
 * GET
 * /api/v1/chairman/final-rates/meeting/:meetingId/enquiry/:enquiryId/supplier/:supplierId
 */
const getFinalRatesBySupplier = async (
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
            await chairmanFinalRateService
                .getFinalRatesBySupplier(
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
            'Get supplier final rates error:',
            
            error
        );


        return res.status(400).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch supplier final rates'

        });

    }

};


/**
 * Delete Final Rate
 *
 * DELETE
 * /api/v1/chairman/final-rates/:finalRateId
 */
const deleteFinalRate = async (req, res) => {

    try {

        const {
            finalRateId
        } = req.params;


        const result =
            await chairmanFinalRateService
                .deleteFinalRate(
                    finalRateId
                );


        return res.status(200).json({

            success: true,

            message:
                result.message

        });

    } catch (error) {

        console.error(
            'Delete final rate error:',
            error
        );


        if (
            error.message ===
            'Final rate record not found'
        ) {

            return res.status(404).json({

                success: false,

                message: error.message

            });

        }


        return res.status(400).json({

            success: false,

            message:
                error.message ||
                'Failed to delete final rate'

        });

    }

};


module.exports = {

    createFinalRate,

    updateFinalRate,

    getFinalRateById,

    getFinalRatesByMeeting,

    getFinalRatesByMeetingAndEnquiry,

    getFinalRatesBySupplier,

    deleteFinalRate

};