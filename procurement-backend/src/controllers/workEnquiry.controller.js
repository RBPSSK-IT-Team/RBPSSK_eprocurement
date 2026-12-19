const workEnquiryService =
    require('../services/workEnquiry.service');

const {
    extractPdfText
} = require('../services/pdfExtraction.service');

const {
    parseWorkEnquiry,
    isWorkEnquiryText
} = require('../services/workEnquiryParser.service');


// POST /api/v1/work-enquiries/upload-pdf
const uploadPdf = async (req, res) => {

    try {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'PDF file is required'
            });
        }

        const extracted =
            await extractPdfText(req.file.path);

        if (!isWorkEnquiryText(extracted.text)) {
            return res.status(400).json({
                success: false,
                message:
                    'This is not a Work Enquiry PDF. Please upload it from Purchase Enquiries.'
            });
        }

        const parsed =
            parseWorkEnquiry(extracted.text);

        res.status(200).json({
            success: true,
            message:
                'PDF uploaded and work enquiry parsed successfully',
            data: {
                originalFileName: req.file.originalname,
                storedFileName: req.file.filename,
                filePath: req.file.path,
                fileSize: req.file.size,
                pages: extracted.pages,

                // same key as PE so the UI preview is reusable
                purchaseEnquiry: parsed
            }
        });

    } catch (error) {

        console.error(
            'Work enquiry PDF error:',
            error.message
        );

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// POST /api/v1/work-enquiries/confirm
const confirmEnquiry = async (req, res) => {

    try {

        const {
            enquiryNumber,
            division,
            enquiryDate,
            pdfFileName,
            pdfStoragePath,
            items
        } = req.body;

        const data =
            await workEnquiryService.confirmWorkEnquiry({
                enquiryNumber,
                division,
                enquiryDate,
                pdfFileName,
                pdfStoragePath,
                createdBy: req.user.userId,
                items
            });

        res.status(201).json({
            success: true,
            message: 'Work enquiry confirmed successfully',
            data
        });

    } catch (error) {

        console.error(
            'Confirm work enquiry error:',
            error.message
        );

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// GET /api/v1/work-enquiries
const getAll = async (req, res) => {

    try {

        const data =
            await workEnquiryService.getAllWorkEnquiries();

        res.status(200).json({
            success: true,
            data
        });

    } catch (error) {

        console.error(
            'Get work enquiries error:',
            error.message
        );

        res.status(500).json({
            success: false,
            message: 'Failed to fetch work enquiries'
        });
    }
};


// GET /api/v1/work-enquiries/:id
const getById = async (req, res) => {

    try {

        const data =
            await workEnquiryService.getWorkEnquiryById(
                req.params.id
            );

        res.status(200).json({
            success: true,
            data
        });

    } catch (error) {

        const status =
            error.message === 'Work enquiry not found'
                ? 404
                : 400;

        res.status(status).json({
            success: false,
            message: error.message
        });
    }
};


// GET /api/v1/work-enquiries/:id/suppliers
const getSuppliers = async (req, res) => {

    try {

        const data =
            await workEnquiryService.getAssignedSuppliers(
                req.params.id
            );

        res.status(200).json({
            success: true,
            data
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// POST /api/v1/work-enquiries/:id/suppliers
const assignSuppliers = async (req, res) => {

    try {

        const data =
            await workEnquiryService.assignSuppliers({
                workEnquiryId: Number(req.params.id),
                supplierIds: req.body.supplierIds
            });

        res.status(200).json({
            success: true,
            message: 'Suppliers assigned successfully',
            data
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


// DELETE /api/v1/work-enquiries/suppliers/:assignmentId
const removeAssignment = async (req, res) => {

    try {

        const data =
            await workEnquiryService.removeAssignment(
                req.params.assignmentId
            );

        res.status(200).json({
            success: true,
            data
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};


module.exports = {
    uploadPdf,
    confirmEnquiry,
    getAll,
    getById,
    getSuppliers,
    assignSuppliers,
    removeAssignment
};
