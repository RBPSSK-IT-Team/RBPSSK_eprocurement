const db = require('../config/db');


// =========================================================
// GET ASSIGNED ENQUIRIES FOR SUPPLIER
// =========================================================

const findAssignedEnquiriesBySupplierId = async (
    supplierId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,

            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.pdf_storage_path,
            pe.status AS enquiry_status,

            /*
             * -------------------------------------------------
             * RESPONSE DEADLINE INFORMATION
             * -------------------------------------------------
             *
             * valid_up_to is the LAST day supplier can respond.
             *
             * Example:
             * 18-Sep = Day 1
             * 08-Oct = Day 21
             * 09-Oct = Expired
             */

            CASE
                WHEN pe.valid_up_to IS NULL
                    THEN 1

                WHEN CURDATE() > DATE(pe.valid_up_to)
                    THEN 1

                ELSE 0
            END AS response_deadline_expired,

            CASE
                WHEN pe.valid_up_to IS NULL
                    THEN 0

                WHEN CURDATE() > DATE(pe.valid_up_to)
                    THEN 0

                ELSE DATEDIFF(
                    DATE(pe.valid_up_to),
                    CURDATE()
                )
            END AS response_days_remaining,

            es.shared_at,
            es.response_status,
            es.submitted_at,
            es.created_at AS assignment_created_at

        FROM enquiry_suppliers es

        INNER JOIN purchase_enquiries pe
            ON pe.enquiry_id = es.enquiry_id

        WHERE es.supplier_id = ?

        ORDER BY
            pe.created_at DESC
        `,
        [
            supplierId
        ]
    );


    return rows;
};


// =========================================================
// GET ASSIGNED ENQUIRY
// =========================================================

const findAssignedEnquiry = async (
    enquiryId,
    supplierId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,

            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.pdf_storage_path,
            pe.status AS enquiry_status,

            /*
             * -------------------------------------------------
             * RESPONSE DEADLINE INFORMATION
             * -------------------------------------------------
             */

            CASE
                WHEN pe.valid_up_to IS NULL
                    THEN 1

                WHEN CURDATE() > DATE(pe.valid_up_to)
                    THEN 1

                ELSE 0
            END AS response_deadline_expired,

            CASE
                WHEN pe.valid_up_to IS NULL
                    THEN 0

                WHEN CURDATE() > DATE(pe.valid_up_to)
                    THEN 0

                ELSE DATEDIFF(
                    DATE(pe.valid_up_to),
                    CURDATE()
                )
            END AS response_days_remaining,

            es.shared_at,
            es.response_status,
            es.submitted_at,
            es.created_at AS assignment_created_at

        FROM enquiry_suppliers es

        INNER JOIN purchase_enquiries pe
            ON pe.enquiry_id = es.enquiry_id

        WHERE es.enquiry_id = ?
          AND es.supplier_id = ?

        LIMIT 1
        `,
        [
            enquiryId,
            supplierId
        ]
    );


    return rows[0] || null;
};


// =========================================================
// GET ENQUIRY ITEMS
// =========================================================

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

        ORDER BY
            serial_number ASC
        `,
        [
            enquiryId
        ]
    );


    return rows;
};


// =========================================================
// FIND EXISTING SUPPLIER RESPONSE
// =========================================================

const findResponseByAssignmentId = async (
    enquirySupplierId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            response_id,
            enquiry_supplier_id,
            status,
            submitted_at,
            locked_at,
            created_at,
            updated_at

        FROM supplier_responses

        WHERE enquiry_supplier_id = ?

        LIMIT 1
        `,
        [
            enquirySupplierId
        ]
    );


    return rows[0] || null;
};


// =========================================================
// GET SUPPLIER RESPONSE ITEMS
// =========================================================

const findResponseItems = async (
    responseId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            response_item_id,
            response_id,
            enquiry_item_id,
            encrypted_response_quantity,
            encrypted_rate,
            remarks,
            created_at,
            updated_at

        FROM supplier_response_items

        WHERE response_id = ?

        ORDER BY
            response_item_id ASC
        `,
        [
            responseId
        ]
    );


    return rows;
};


// =========================================================
// CREATE SUPPLIER RESPONSE
// =========================================================

const createResponse = async (
    connection,
    enquirySupplierId
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO supplier_responses
        (
            enquiry_supplier_id,
            status
        )
        VALUES
        (
            ?,
            'DRAFT'
        )
        `,
        [
            enquirySupplierId
        ]
    );


    return result.insertId;
};


// =========================================================
// UPDATE SUPPLIER RESPONSE STATUS
// =========================================================

const updateResponseStatus = async (
    connection,
    responseId,
    status
) => {

    let query = `
        UPDATE supplier_responses

        SET
            status = ?,
            updated_at = CURRENT_TIMESTAMP
    `;


    const params = [
        status
    ];


    // -----------------------------------------------------
    // SUBMITTED
    // -----------------------------------------------------

    if (status === 'SUBMITTED') {

        query += `,
            submitted_at = CURRENT_TIMESTAMP
        `;
    }


    // -----------------------------------------------------
    // LOCKED
    // -----------------------------------------------------

    if (status === 'LOCKED') {

        query += `,
            locked_at = CURRENT_TIMESTAMP
        `;
    }


    query += `
        WHERE response_id = ?
    `;


    params.push(
        responseId
    );


    const [result] =
        await connection.execute(
            query,
            params
        );


    return result.affectedRows;
};


// =========================================================
// UPDATE ENQUIRY SUPPLIER RESPONSE STATUS
// =========================================================

const updateAssignmentResponseStatus = async (
    connection,
    enquirySupplierId,
    responseStatus
) => {

    const [result] = await connection.execute(
        `
        UPDATE enquiry_suppliers

        SET
            response_status = ?,

            submitted_at =
                CASE
                    WHEN ? = 'SUBMITTED'
                    THEN CURRENT_TIMESTAMP
                    ELSE submitted_at
                END

        WHERE enquiry_supplier_id = ?
        `,
        [
            responseStatus,
            responseStatus,
            enquirySupplierId
        ]
    );


    return result.affectedRows;
};


// =========================================================
// CREATE RESPONSE ITEM
// =========================================================

const createResponseItem = async (
    connection,
    responseId,
    enquiryItemId,
    encryptedResponseQuantity,
    encryptedRate,
    remarks = null
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO supplier_response_items
        (
            response_id,
            enquiry_item_id,
            encrypted_response_quantity,
            encrypted_rate,
            remarks
        )
        VALUES
        (
            ?,
            ?,
            ?,
            ?,
            ?
        )
        `,
        [
            responseId,
            enquiryItemId,
            encryptedResponseQuantity,
            encryptedRate,
            remarks
        ]
    );


    return result.insertId;
};


// =========================================================
// UPDATE RESPONSE ITEM
// =========================================================

const updateResponseItem = async (
    connection,
    responseItemId,
    encryptedResponseQuantity,
    encryptedRate,
    remarks = null
) => {

    const [result] = await connection.execute(
        `
        UPDATE supplier_response_items

        SET
            encrypted_response_quantity = ?,
            encrypted_rate = ?,
            remarks = ?,
            updated_at = CURRENT_TIMESTAMP

        WHERE response_item_id = ?
        `,
        [
            encryptedResponseQuantity,
            encryptedRate,
            remarks,
            responseItemId
        ]
    );


    return result.affectedRows;
};


// =========================================================
// FIND RESPONSE ITEM
// =========================================================

const findResponseItem = async (
    responseId,
    enquiryItemId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            response_item_id,
            response_id,
            enquiry_item_id,
            encrypted_response_quantity,
            encrypted_rate,
            remarks,
            created_at,
            updated_at

        FROM supplier_response_items

        WHERE response_id = ?
          AND enquiry_item_id = ?

        LIMIT 1
        `,
        [
            responseId,
            enquiryItemId
        ]
    );


    return rows[0] || null;
};


// =========================================================
// GET ALL SUPPLIER RESPONSES FOR ADMIN
// =========================================================

const findAllSupplierResponsesForAdmin = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,

            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.status AS enquiry_status,

            /*
             * -------------------------------------------------
             * RESPONSE DEADLINE INFORMATION
             * -------------------------------------------------
             */

            CASE
                WHEN pe.valid_up_to IS NULL
                    THEN 1

                WHEN CURDATE() > DATE(pe.valid_up_to)
                    THEN 1

                ELSE 0
            END AS response_deadline_expired,

            CASE
                WHEN pe.valid_up_to IS NULL
                    THEN 0

                WHEN CURDATE() > DATE(pe.valid_up_to)
                    THEN 0

                ELSE DATEDIFF(
                    DATE(pe.valid_up_to),
                    CURDATE()
                )
            END AS response_days_remaining,

            s.supplier_code,
            s.supplier_name,
            s.contact_person,
            s.phone,
            s.email,

            es.shared_at,
            es.response_status,
            es.submitted_at,
            es.created_at AS assignment_created_at,

            sr.response_id,
            sr.status AS response_status_detail,
            sr.submitted_at AS response_submitted_at,
            sr.locked_at,
            sr.created_at AS response_created_at

        FROM enquiry_suppliers es

        INNER JOIN purchase_enquiries pe
            ON pe.enquiry_id = es.enquiry_id

        INNER JOIN suppliers s
            ON s.supplier_id = es.supplier_id

        LEFT JOIN supplier_responses sr
            ON sr.enquiry_supplier_id =
               es.enquiry_supplier_id

        ORDER BY
            pe.created_at DESC,
            s.supplier_name ASC
        `
    );


    return rows;
};


// =========================================================
// EXPORT
// =========================================================

module.exports = {

    findAssignedEnquiriesBySupplierId,

    findAssignedEnquiry,

    findEnquiryItems,

    findResponseByAssignmentId,

    findResponseItems,

    createResponse,

    updateResponseStatus,

    updateAssignmentResponseStatus,

    createResponseItem,

    updateResponseItem,

    findResponseItem,

    findAllSupplierResponsesForAdmin

};