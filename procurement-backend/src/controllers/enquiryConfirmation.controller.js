const {
    confirmPurchaseEnquiry
} = require('../services/enquiryConfirmation.service');


// ======================================================
// Confirm Purchase Enquiry
// ======================================================

const confirmEnquiry = async (req, res) => {

    try {

        const {
            enquiryNumber,
            division,
            enquiryDate,
            validUpTo,
            pdfFileName,
            pdfStoragePath,
            items
        } = req.body;


        // Logged-in Purchase Admin
        const createdBy =
            req.user.userId;


        const enquiry =
            await confirmPurchaseEnquiry({

                enquiryNumber,

                division,

                enquiryDate,

                validUpTo,

                pdfFileName,

                pdfStoragePath,

                createdBy,

                items

            });


        res.status(201).json({

            success: true,

            message:
                'Purchase enquiry confirmed successfully',

            data: enquiry

        });

    } catch (error) {

        console.error(
            'Confirm enquiry error:',
            error.message
        );


        res.status(400).json({

            success: false,

            message: error.message

        });
    }
};


module.exports = {
    confirmEnquiry
};