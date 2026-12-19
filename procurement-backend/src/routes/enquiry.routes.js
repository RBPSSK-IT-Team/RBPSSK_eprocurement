const express = require('express');

const enquiryController =
    require('../controllers/enquiry.controller');

const {
    confirmEnquiry
} = require('../controllers/enquiryConfirmation.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const {
    upload
} = require('../middleware/upload.middleware');

const {
    extractPdfText
} = require('../services/pdfExtraction.service');

const {
    parsePurchaseEnquiry
} = require('../services/purchaseEnquiryParser.service');

const router = express.Router();


// ======================================================
// PURCHASE ENQUIRY MANAGEMENT
// PURCHASE_ADMIN ONLY
// ======================================================


// ======================================================
// Upload Purchase Enquiry PDF
// + Extract Text
// + Parse Purchase Enquiry
//
// POST /api/v1/enquiries/upload-pdf
// ======================================================

router.post(
    '/upload-pdf',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    upload.single('pdf'),

    async (req, res) => {

        try {

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'PDF file is required'
                });
            }


            // Extract raw PDF text
            const extractedData =
                await extractPdfText(
                    req.file.path
                );


            // Parse Purchase Enquiry
            const parsedData =
                parsePurchaseEnquiry(
                    extractedData.text
                );


            res.status(200).json({

                success: true,

                message:
                    'PDF uploaded and purchase enquiry parsed successfully',

                data: {

                    originalFileName:
                        req.file.originalname,

                    storedFileName:
                        req.file.filename,

                    filePath:
                        req.file.path,

                    fileSize:
                        req.file.size,

                    pages:
                        extractedData.pages,

                    purchaseEnquiry:
                        parsedData
                }

            });

        } catch (error) {

            console.error(
                'PDF upload/parsing error:',
                error.message
            );

            res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }
);


// ======================================================
// Confirm Purchase Enquiry
//
// POST /api/v1/enquiries/confirm
// ======================================================

router.post(
    '/confirm',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    confirmEnquiry
);


// ======================================================
// Create Purchase Enquiry
//
// POST /api/v1/enquiries
// ======================================================

router.post(
    '/',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    enquiryController.createEnquiry
);


// ======================================================
// Get All Purchase Enquiries
//
// GET /api/v1/enquiries
// ======================================================

router.get(
    '/',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    enquiryController.getAllEnquiries
);


// ======================================================
// Get Purchase Enquiry By ID
//
// GET /api/v1/enquiries/:id
// ======================================================

router.get(
    '/:id',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    enquiryController.getEnquiryById
);


module.exports = router;