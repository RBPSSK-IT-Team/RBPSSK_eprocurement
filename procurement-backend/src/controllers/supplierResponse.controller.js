const supplierResponseService =
    require('../services/supplierResponse.service');


// =========================================================
// GET MY ASSIGNED ENQUIRIES
// =========================================================

const getMyEnquiries = async (
    req,
    res
) => {

    try {

        const supplierId =
            req.user?.supplierId;


        if (!supplierId) {
            return res.status(403).json({
                success: false,
                message:
                    'Supplier account is required'
            });
        }


        const enquiries =
            await supplierResponseService
                .getMyEnquiries(
                    supplierId
                );


        return res.status(200).json({

            success: true,

            message:
                'Assigned purchase enquiries fetched successfully',

            data:
                enquiries

        });

    } catch (error) {

        console.error(
            'Get supplier enquiries error:',
            error.message
        );


        return res.status(
            error.statusCode || 500
        ).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch assigned purchase enquiries'

        });
    }
};


// =========================================================
// GET ENQUIRY DETAILS
// =========================================================

const getEnquiryDetails = async (
    req,
    res
) => {

    try {

        const supplierId =
            req.user?.supplierId;

        const {
            enquiryId
        } = req.params;


        if (!supplierId) {
            return res.status(403).json({
                success: false,
                message:
                    'Supplier account is required'
            });
        }


        const result =
            await supplierResponseService
                .getEnquiryForSupplier({

                    enquiryId,

                    supplierId

                });


        return res.status(200).json({

            success: true,

            message:
                'Purchase enquiry details fetched successfully',

            data:
                result

        });

    } catch (error) {

        console.error(
            'Get supplier enquiry details error:',
            error.message
        );


        return res.status(
            error.statusCode || 500
        ).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch purchase enquiry details'

        });
    }
};


// =========================================================
// SAVE DRAFT
// =========================================================

const saveDraft = async (
    req,
    res
) => {

    try {

        const supplierId =
            req.user?.supplierId;

        const {
            enquiryId
        } = req.params;


        /*
         * Frontend sends:
         *
         * {
         *   items: [...]
         * }
         *
         * Password is NOT required for draft.
         */

        const {
            items
        } = req.body || {};


        if (!supplierId) {
            return res.status(403).json({
                success: false,
                message:
                    'Supplier account is required'
            });
        }


        if (
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message:
                    'At least one response item is required'
            });
        }


        const result =
            await supplierResponseService
                .saveDraft({

                    enquiryId,

                    supplierId,

                    responseItems:
                        items

                });


        return res.status(200).json({

            success: true,

            message:
                'Supplier response draft saved successfully',

            data:
                result

        });

    } catch (error) {

        console.error(
            'Save supplier response draft error:',
            error.message
        );


        return res.status(
            error.statusCode || 400
        ).json({

            success: false,

            message:
                error.message ||
                'Failed to save supplier response draft'

        });
    }
};


// =========================================================
// SUBMIT RESPONSE
// =========================================================

const submitResponse = async (
    req,
    res
) => {

    try {

        const supplierId =
            req.user?.supplierId;

        const {
            enquiryId
        } = req.params;


        /*
         * Final submit request:
         *
         * {
         *   items: [...],
         *   password: "supplier-password"
         * }
         *
         * Password is required ONLY for final submission.
         */

        const {
            items,
            password
        } = req.body || {};


        if (!supplierId) {
            return res.status(403).json({
                success: false,
                message:
                    'Supplier account is required'
            });
        }


        if (
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message:
                    'At least one response item is required'
            });
        }


        /*
         * Validate password at controller level
         * before calling the service.
         */

        if (
            !password ||
            !String(password).trim()
        ) {
            return res.status(401).json({
                success: false,
                message:
                    'Password is required'
            });
        }


        const result =
            await supplierResponseService
                .submitResponse({

                    enquiryId,

                    supplierId,

                    responseItems:
                        items,

                    password:
                        String(password)

                });


        return res.status(200).json({

            success: true,

            message:
                'Supplier response submitted successfully',

            data:
                result

        });

    } catch (error) {

        console.error(
            'Submit supplier response error:',
            error.message
        );


        return res.status(
            error.statusCode || 400
        ).json({

            success: false,

            message:
                error.message ||
                'Failed to submit supplier response'

        });
    }
};


// =========================================================
// GET ALL SUPPLIER RESPONSES FOR ADMIN
// =========================================================

const getAllSupplierResponsesForAdmin = async (
    req,
    res
) => {

    try {

        const responses =
            await supplierResponseService
                .getAllSupplierResponsesForAdmin();


        return res.status(200).json({

            success: true,

            message:
                'Supplier responses fetched successfully',

            data:
                responses

        });

    } catch (error) {

        console.error(
            'Get all supplier responses for admin error:',
            error.message
        );


        return res.status(
            error.statusCode || 500
        ).json({

            success: false,

            message:
                error.message ||
                'Failed to fetch supplier responses'

        });
    }
};


// =========================================================
// EXPORT
// =========================================================

module.exports = {

    getMyEnquiries,

    getEnquiryDetails,

    saveDraft,

    submitResponse,

    getAllSupplierResponsesForAdmin

};