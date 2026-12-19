const enquiryService =
    require('../services/enquiry.service');

// ==============================
// Create Purchase Enquiry
// ==============================

const createEnquiry = async (req, res) => {
    try {
        const {
            enquiryNumber,
            division,
            enquiryDate,
            validUpTo,
            pdfFileName,
            pdfStoragePath,
            status,
            items
        } = req.body;

        const createdBy = req.user.userId;

        const enquiry =
            await enquiryService.createEnquiry(
                {
                    enquiryNumber,
                    division,
                    enquiryDate,
                    validUpTo,
                    pdfFileName,
                    pdfStoragePath,
                    status,
                    createdBy
                },
                items
            );

        res.status(201).json({
            success: true,
            message: 'Purchase enquiry created successfully',
            data: enquiry
        });

    } catch (error) {
        console.error(
            'Create enquiry error:',
            error.message
        );

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// ==============================
// Get All Enquiries
// ==============================

const getAllEnquiries = async (req, res) => {
    try {
        const enquiries =
            await enquiryService.getAllEnquiries();

        res.status(200).json({
            success: true,
            data: enquiries
        });

    } catch (error) {
        console.error(
            'Get enquiries error:',
            error.message
        );

        res.status(500).json({
            success: false,
            message: 'Failed to fetch purchase enquiries'
        });
    }
};

// ==============================
// Get Enquiry By ID
// ==============================

const getEnquiryById = async (req, res) => {
    try {
        const enquiry =
            await enquiryService.getEnquiryById(
                req.params.id
            );

        res.status(200).json({
            success: true,
            data: enquiry
        });

    } catch (error) {
        console.error(
            'Get enquiry error:',
            error.message
        );

        const statusCode =
            error.message === 'Purchase enquiry not found'
                ? 404
                : 400;

        res.status(statusCode).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    createEnquiry,
    getAllEnquiries,
    getEnquiryById
};