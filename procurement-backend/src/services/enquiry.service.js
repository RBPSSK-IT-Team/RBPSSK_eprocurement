const enquiryRepository =
    require('../repositories/enquiry.repository');

// ==============================
// Create Purchase Enquiry
// ==============================

const createEnquiry = async (
    enquiryData,
    items
) => {

    const {
        enquiryNumber,
        division,
        enquiryDate,
        validUpTo,
        pdfFileName,
        pdfStoragePath,
        status,
        createdBy
    } = enquiryData;

    // ==============================
    // Basic Validation
    // ==============================

    if (!enquiryNumber || !enquiryNumber.trim()) {
        throw new Error(
            'Enquiry number is required'
        );
    }

    if (!division || !division.trim()) {
        throw new Error(
            'Division is required'
        );
    }

    if (!enquiryDate) {
        throw new Error(
            'Enquiry date is required'
        );
    }

    if (!validUpTo) {
        throw new Error(
            'Valid up to date is required'
        );
    }

    if (!createdBy) {
        throw new Error(
            'Created by user is required'
        );
    }

    // ==============================
    // Validate Items
    // ==============================

    if (!Array.isArray(items) || items.length === 0) {
        throw new Error(
            'At least one enquiry item is required'
        );
    }

    // ==============================
    // Duplicate Enquiry Number
    // ==============================

    const existingEnquiry =
        await enquiryRepository.findByEnquiryNumber(
            enquiryNumber.trim()
        );

    if (existingEnquiry) {
        throw new Error(
            'Enquiry number already exists'
        );
    }

    // ==============================
    // Create Enquiry
    // ==============================

    const enquiryId =
        await enquiryRepository.createEnquiry({
            enquiryNumber:
                enquiryNumber.trim(),

            division:
                division.trim(),

            enquiryDate,

            validUpTo,

            pdfFileName:
                pdfFileName || null,

            pdfStoragePath:
                pdfStoragePath || null,

            status:
                status || 'PENDING_REVIEW',

            createdBy
        });

    // ==============================
    // Create Enquiry Items
    // ==============================

    for (let index = 0; index < items.length; index++) {

        const item = items[index];

        if (!item.itemName || !item.itemName.trim()) {
            throw new Error(
                `Item name is required for item ${index + 1}`
            );
        }

        await enquiryRepository.createEnquiryItem({
            enquiryId,

            serialNumber:
                item.serialNumber || index + 1,

            itemCode:
                item.itemCode || null,

            itemName:
                item.itemName.trim(),

            unit:
                item.unit || null,

            enquiryQuantity:
                item.enquiryQuantity ?? null
        });
    }

    // ==============================
    // Return Complete Enquiry
    // ==============================

    const enquiry =
        await enquiryRepository.findEnquiryById(
            enquiryId
        );

    const enquiryItems =
        await enquiryRepository.findEnquiryItems(
            enquiryId
        );

    return {
        ...enquiry,
        items: enquiryItems
    };
};

// ==============================
// Get All Enquiries
// ==============================

const getAllEnquiries = async () => {
    return enquiryRepository.findAllEnquiries();
};

// ==============================
// Get Enquiry By ID
// ==============================

const getEnquiryById = async (enquiryId) => {

    if (!enquiryId) {
        throw new Error(
            'Enquiry ID is required'
        );
    }

    const enquiry =
        await enquiryRepository.findEnquiryById(
            enquiryId
        );

    if (!enquiry) {
        throw new Error(
            'Purchase enquiry not found'
        );
    }

    const items =
        await enquiryRepository.findEnquiryItems(
            enquiryId
        );

    return {
        ...enquiry,
        items
    };
};

module.exports = {
    createEnquiry,
    getAllEnquiries,
    getEnquiryById
};