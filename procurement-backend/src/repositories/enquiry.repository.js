const db = require('../config/db');


// ==============================
// Create Purchase Enquiry
// ==============================

const createEnquiry = async (enquiryData) => {

    const {
        enquiryNumber,
        division,
        enquiryDate,
        pdfFileName,
        pdfStoragePath,
        status,
        createdBy
    } = enquiryData;


    /*
     * =====================================================
     * RESPONSE VALIDITY RULE
     * =====================================================
     *
     * Upload / Enquiry creation date = DAY 1
     *
     * Therefore:
     *
     * Day 1  = current date
     * Day 21 = current date + 20 days
     *
     * Example:
     *
     * 18-Sep-2026 = Day 1
     * 08-Oct-2026 = Day 21
     * 09-Oct-2026 = EXPIRED
     *
     * valid_up_to is calculated by DATABASE.
     *
     * We do NOT trust validUpTo coming from frontend/PDF.
     */


    const [result] = await db.execute(
        `
        INSERT INTO purchase_enquiries
        (
            enquiry_number,
            division,
            enquiry_date,
            valid_up_to,
            pdf_file_name,
            pdf_storage_path,
            status,
            created_by
        )
        VALUES
        (
            ?,
            ?,
            ?,
            DATE_ADD(CURDATE(), INTERVAL 20 DAY),
            ?,
            ?,
            ?,
            ?
        )
        `,
        [
            enquiryNumber,
            division,
            enquiryDate,
            pdfFileName,
            pdfStoragePath,
            status,
            createdBy
        ]
    );


    return result.insertId;
};


// ==============================
// Create Enquiry Item
// ==============================

const createEnquiryItem = async (itemData) => {

    const {
        enquiryId,
        serialNumber,
        itemCode,
        itemName,
        unit,
        enquiryQuantity
    } = itemData;


    const [result] = await db.execute(
        `
        INSERT INTO enquiry_items
        (
            enquiry_id,
            serial_number,
            item_code,
            item_name,
            unit,
            enquiry_quantity
        )
        VALUES
        (
            ?,
            ?,
            ?,
            ?,
            ?,
            ?
        )
        `,
        [
            enquiryId,
            serialNumber,
            itemCode || null,
            itemName,
            unit || null,
            enquiryQuantity || null
        ]
    );


    return result.insertId;
};


// ==============================
// Get Enquiry By ID
// ==============================

const findEnquiryById = async (
    enquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            enquiry_id,
            enquiry_number,
            division,
            enquiry_date,
            valid_up_to,
            pdf_file_name,
            pdf_storage_path,
            status,
            created_by,
            created_at,
            updated_at
        FROM purchase_enquiries
        WHERE enquiry_id = ?
        LIMIT 1
        `,
        [
            enquiryId
        ]
    );


    return rows[0] || null;
};


// ==============================
// Get Enquiry Items
// ==============================

const findEnquiryItems = async (
    enquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            enquiry_item_id,
            enquiry_id,
            serial_number,
            item_code,
            item_name,
            unit,
            enquiry_quantity,
            created_at
        FROM enquiry_items
        WHERE enquiry_id = ?
        ORDER BY serial_number ASC
        `,
        [
            enquiryId
        ]
    );


    return rows;
};


// ==============================
// Get All Enquiries
// ==============================

const findAllEnquiries = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            enquiry_id,
            enquiry_number,
            division,
            enquiry_date,
            valid_up_to,
            pdf_file_name,
            status,
            created_by,
            created_at,
            updated_at
        FROM purchase_enquiries
        ORDER BY created_at DESC
        `
    );


    return rows;
};


// ==============================
// Check Enquiry Number
// ==============================

const findByEnquiryNumber = async (
    enquiryNumber
) => {

    const [rows] = await db.execute(
        `
        SELECT
            enquiry_id,
            enquiry_number
        FROM purchase_enquiries
        WHERE enquiry_number = ?
        LIMIT 1
        `,
        [
            enquiryNumber
        ]
    );


    return rows[0] || null;
};


// ==============================
// EXPORT
// ==============================

module.exports = {

    createEnquiry,

    createEnquiryItem,

    findEnquiryById,

    findEnquiryItems,

    findAllEnquiries,

    findByEnquiryNumber

};