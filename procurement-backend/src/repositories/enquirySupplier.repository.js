const db = require('../config/db');


// =========================================================
// GET ASSIGNED SUPPLIERS FOR ENQUIRY
// =========================================================

const findByEnquiryId = async (enquiryId) => {

    const [rows] = await db.execute(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,

            s.supplier_code,
            s.supplier_name,
            s.address,
            s.city,
            s.state,
            s.pincode,
            s.contact_person,
            s.phone,
            s.email,
            s.gst_number,

            es.shared_at,
            es.response_status,
            es.submitted_at,
            es.created_at

        FROM enquiry_suppliers es

        INNER JOIN suppliers s
            ON s.supplier_id = es.supplier_id

        WHERE es.enquiry_id = ?

        ORDER BY s.supplier_name ASC
        `,
        [enquiryId]
    );

    return rows;
};


// =========================================================
// FIND EXISTING ASSIGNMENT
// =========================================================

const findAssignment = async (
    enquiryId,
    supplierId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            enquiry_supplier_id,
            enquiry_id,
            supplier_id,
            shared_at,
            response_status,
            submitted_at,
            created_at

        FROM enquiry_suppliers

        WHERE enquiry_id = ?
          AND supplier_id = ?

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
// CREATE ASSIGNMENT
// =========================================================

const createAssignment = async (
    connection,
    enquiryId,
    supplierId
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO enquiry_suppliers
        (
            enquiry_id,
            supplier_id,
            shared_at,
            response_status
        )
        VALUES
        (
            ?,
            ?,
            CURRENT_TIMESTAMP,
            'PENDING'
        )
        `,
        [
            enquiryId,
            supplierId
        ]
    );

    return result.insertId;
};


// =========================================================
// UPDATE ENQUIRY STATUS
// =========================================================

const updateEnquiryStatus = async (
    connection,
    enquiryId,
    status
) => {

    const [result] = await connection.execute(
        `
        UPDATE purchase_enquiries

        SET
            status = ?,
            updated_at = CURRENT_TIMESTAMP

        WHERE enquiry_id = ?
        `,
        [
            status,
            enquiryId
        ]
    );

    return result.affectedRows;
};


// =========================================================
// REMOVE ASSIGNMENT
// =========================================================

const deleteAssignment = async (
    assignmentId
) => {

    const [result] = await db.execute(
        `
        DELETE FROM enquiry_suppliers

        WHERE enquiry_supplier_id = ?
        `,
        [assignmentId]
    );

    return result.affectedRows;
};


// =========================================================
// EXPORT
// =========================================================

module.exports = {

    findByEnquiryId,

    findAssignment,

    createAssignment,

    updateEnquiryStatus,

    deleteAssignment

};