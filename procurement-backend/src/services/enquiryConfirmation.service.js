const db = require('../config/db');


// ======================================================
// Confirm Purchase Enquiry
// ======================================================

const confirmPurchaseEnquiry = async ({
    enquiryNumber,
    division,
    enquiryDate,
    pdfFileName,
    pdfStoragePath,
    createdBy,
    items
}) => {

    let connection;

    try {

        // ----------------------------------------------
        // Validation
        // ----------------------------------------------

        if (!enquiryNumber) {                                                    
            throw new Error(
                'Enquiry number is required'
            );
        }


        if (!division) {
            throw new Error(
                'Division is required'
            );
        }


        if (!enquiryDate) {
            throw new Error(
                'Enquiry date is required'
            );
        }


        if (!pdfFileName) {
            throw new Error(
                'PDF file name is required'
            );
        }


        if (!pdfStoragePath) {
            throw new Error(
                'PDF storage path is required'
            );
        }


        if (!createdBy) {
            throw new Error(
                'Created by user is required'
            );
        }


        if (
            !Array.isArray(items) ||
            items.length === 0
        ) {
            throw new Error(
                'At least one enquiry item is required'
            );
        }


        // ----------------------------------------------
        // Get DB connection
        // ----------------------------------------------

        connection =
            await db.getConnection();


        // ----------------------------------------------
        // Start Transaction
        // ----------------------------------------------

        await connection.beginTransaction();


        // ----------------------------------------------
        // Check duplicate enquiry number
        // ----------------------------------------------

        const [existingEnquiries] =
            await connection.execute(
                `
                SELECT
                    enquiry_id
                FROM purchase_enquiries
                WHERE enquiry_number = ?
                LIMIT 1
                `,
                [
                    enquiryNumber
                ]
            );


        if (existingEnquiries.length > 0) {

            throw new Error(
                'Enquiry number already exists'
            );
        }


        // ----------------------------------------------
        // Insert Purchase Enquiry
        // ----------------------------------------------
        //
        // RESPONSE VALIDITY RULE:
        //
        // Upload / Confirm Date = DAY 1
        //
        // Day 1  = 26-Sep
        // Day 21 = 16-Oct
        // Day 22 = 17-Oct -> EXPIRED
        //
        // Therefore:
        //
        // valid_up_to =
        // CURRENT DATE + 20 DAYS
        //
        // We intentionally DO NOT use validUpTo
        // received from frontend/PDF.
        const [enquiryResult] =
            await connection.execute(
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
                    'READY_TO_SHARE',
                    createdBy
                ]
            );


        const enquiryId =
            enquiryResult.insertId;


        // ----------------------------------------------
        // Get Actual Saved Deadline
        // ----------------------------------------------

        const [deadlineRows] =
            await connection.execute(
                `
                SELECT
                    valid_up_to
                FROM purchase_enquiries
                WHERE enquiry_id = ?
                LIMIT 1
                `,
                [
                    enquiryId
                ]
            );


        const validUpTo =
            deadlineRows[0]?.valid_up_to || null;


        // ----------------------------------------------
        // Insert Enquiry Items
        // ----------------------------------------------

        for (const item of items) {

            if (!item.itemName) {

                throw new Error(
                    'Item name is required for every item'
                );
            }


            await connection.execute(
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
                    item.serialNumber,
                    item.itemCode || null,
                    item.itemName,
                    item.unit || null,
                    item.enquiryQuantity || null
                ]
            );
        }


        // ----------------------------------------------
        // Commit Transaction
        // ----------------------------------------------

        await connection.commit();


        // ----------------------------------------------
        // Return Created Enquiry
        // ----------------------------------------------

        return {

            enquiryId,

            enquiryNumber,

            division,

            enquiryDate,

            /*
             * This is the ACTUAL deadline calculated
             * and saved by database.
             */
            validUpTo,

            pdfFileName,

            pdfStoragePath,

            status:
                'READY_TO_SHARE',

            itemCount:
                items.length

        };

    } catch (error) {

        // ----------------------------------------------
        // Rollback
        // ----------------------------------------------

        if (connection) {

            await connection.rollback();
        }


        throw error;

    } finally {

        if (connection) {

            connection.release();
        }
    }
};


module.exports = {
    confirmPurchaseEnquiry
};