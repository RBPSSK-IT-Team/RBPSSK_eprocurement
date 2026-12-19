const chairmanEnquiryService =
    require('../services/chairmanEnquiry.service');


/**
 * Get all enquiries for Chairman.
 *
 * GET
 * /api/v1/chairman/enquiries
 */
const getAllChairmanEnquiries = async (req, res) => {

    try {

        const enquiries =
            await chairmanEnquiryService
                .getAllChairmanEnquiries();

        return res.status(200).json({

            success: true,

            data: enquiries

        });

    } catch (error) {

        console.error(
            'Chairman get enquiries error:',
            error
        );

        return res.status(500).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch enquiries'

        });

    }

};


/**
 * Get single enquiry details.
 *
 * GET
 * /api/v1/chairman/enquiries/:enquiryId
 */
const getChairmanEnquiryDetails = async (req, res) => {

    try {

        const { enquiryId } = req.params;


        if (!enquiryId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry ID is required'

            });

        }


        const enquiry =
            await chairmanEnquiryService
                .getChairmanEnquiryDetails(
                    enquiryId
                );


        return res.status(200).json({

            success: true,

            data: enquiry

        });

    } catch (error) {

        console.error(
            'Chairman enquiry details error:',
            error
        );


        if (
            error.message ===
            'Enquiry not found'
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
                'Failed to fetch enquiry details'

        });

    }

};


/**
 * Get suppliers assigned to enquiry.
 *
 * GET
 * /api/v1/chairman/enquiries/:enquiryId/suppliers
 */
const getEnquirySuppliers = async (req, res) => {

    try {

        const { enquiryId } = req.params;


        if (!enquiryId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry ID is required'

            });

        }


        const suppliers =
            await chairmanEnquiryService
                .getEnquirySuppliers(
                    enquiryId
                );


        return res.status(200).json({

            success: true,

            data: suppliers

        });

    } catch (error) {

        console.error(
            'Chairman enquiry suppliers error:',
            error
        );


        if (
            error.message ===
            'Enquiry not found'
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
                'Failed to fetch enquiry suppliers'

        });

    }

};


/**
 * Get supplier response for Chairman.
 *
 * IMPORTANT:
 * This endpoint DOES NOT decrypt
 * supplier quantity/rate.
 *
 * It only returns the response in
 * locked/encrypted state.
 *
 * GET
 * /api/v1/chairman/enquiries/:enquiryId/suppliers/:enquirySupplierId/response
 */
const getSupplierResponseForChairman = async (
    req,
    res
) => {

    try {

        const {
            enquiryId,
            enquirySupplierId
        } = req.params;


        if (!enquiryId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry ID is required'

            });

        }


        if (!enquirySupplierId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry Supplier ID is required'

            });

        }


        const response =
            await chairmanEnquiryService
                .getSupplierResponseForChairman(
                    enquiryId,
                    enquirySupplierId
                );


        return res.status(200).json({

            success: true,

            data: response

        });

    } catch (error) {

        console.error(
            'Chairman supplier response error:',
            error
        );


        if (
            error.message ===
            'Enquiry not found'
        ) {

            return res.status(404).json({

                success: false,

                message: error.message

            });

        }


        if (
            error.message ===
            'Supplier is not assigned to this enquiry'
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
                'Failed to fetch supplier response'

        });

    }

};


/**
 * Decrypt supplier response for Chairman.
 *
 * IMPORTANT:
 *
 * This method is called ONLY when
 * Chairman clicks the "Decrypt" button.
 *
 * POST
 * /api/v1/chairman/enquiries/:enquiryId/suppliers/:enquirySupplierId/decrypt
 *
 * The actual decrypt() logic remains
 * inside chairmanEnquiry.service.js.
 */
const decryptSupplierResponseForChairman = async (
    req,
    res
) => {

    try {

        const {
            enquiryId,
            enquirySupplierId
        } = req.params;


        if (!enquiryId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry ID is required'

            });

        }


        if (!enquirySupplierId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry Supplier ID is required'

            });

        }


        const response =
            await chairmanEnquiryService
                .decryptSupplierResponseForChairman(
                    enquiryId,
                    enquirySupplierId
                );


        return res.status(200).json({

            success: true,

            message:
                'Supplier response decrypted successfully',

            data: response

        });

    } catch (error) {

        console.error(
            'Chairman supplier response decrypt error:',
            error
        );


        if (
            error.message ===
            'Enquiry not found'
        ) {

            return res.status(404).json({

                success: false,

                message: error.message

            });

        }


        if (
            error.message ===
            'Supplier is not assigned to this enquiry'
        ) {

            return res.status(404).json({

                success: false,

                message: error.message

            });

        }


        if (
            error.message ===
            'Supplier response not found'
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
                'Failed to decrypt supplier response'

        });

    }

};


/**
 * Export Controller
 */
module.exports = {

    getAllChairmanEnquiries,

    getChairmanEnquiryDetails,

    getEnquirySuppliers,

    getSupplierResponseForChairman,

    decryptSupplierResponseForChairman

};