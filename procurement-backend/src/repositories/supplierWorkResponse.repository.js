const db = require('../config/db');


// =========================================================
// SUPPLIER - WORK ENQUIRY RESPONSE REPOSITORY
//
// Tables : work_enquiries, work_enquiry_items,
//          work_enquiry_suppliers, work_supplier_responses
//
// A Work Enquiry has NO item-wise rate / quantity.
// The supplier submits ONE total amount (stored encrypted)
// and ONE "rate valid until" date for the whole work.
//
// NOTE: work_enquiries.valid_up_to is the RESPONSE DEADLINE.
//       work_supplier_responses.rate_valid_until is the
//       validity of the supplier's QUOTED RATE. Different.
// =========================================================

const ASSIGNMENT_COLUMNS = `
    wes.work_enquiry_supplier_id,
    wes.work_enquiry_id,
    wes.supplier_id,
    we.enquiry_number,
    we.division,
    we.enquiry_date,
    we.valid_up_to,
    DATE_FORMAT(we.valid_up_to, '%Y-%m-%d') AS valid_up_to_text,
    we.pdf_file_name,
    we.pdf_storage_path,
    we.status AS enquiry_status,
    CASE
        WHEN we.valid_up_to IS NULL THEN 1
        WHEN CURDATE() > DATE(we.valid_up_to) THEN 1
        ELSE 0
    END AS response_deadline_expired,
    CASE
        WHEN we.valid_up_to IS NULL THEN 0
        WHEN CURDATE() > DATE(we.valid_up_to) THEN 0
        ELSE DATEDIFF(DATE(we.valid_up_to), CURDATE())
    END AS response_days_remaining,
    wes.shared_at,
    wes.response_status,
    wes.submitted_at,
    wes.created_at AS assignment_created_at
`;


// Authoritative "today" (DB clock, same source as the deadline check)
const getToday = async (connection = db) => {

    const [rows] = await connection.execute(
        `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today`
    );

    return rows[0].today;
};


const findAssignedWorkEnquiriesBySupplierId = async (
    supplierId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            ${ASSIGNMENT_COLUMNS},
            DATE_FORMAT(wsr.rate_valid_until, '%Y-%m-%d')
                AS rate_valid_until
        FROM work_enquiry_suppliers wes
        INNER JOIN work_enquiries we
            ON we.work_enquiry_id = wes.work_enquiry_id
        LEFT JOIN work_supplier_responses wsr
            ON wsr.work_enquiry_supplier_id =
               wes.work_enquiry_supplier_id
        WHERE wes.supplier_id = ?
        ORDER BY we.created_at DESC
        `,
        [supplierId]
    );

    return rows;
};


const findAssignedWorkEnquiry = async (
    workEnquiryId,
    supplierId,
    connection = db
) => {

    const [rows] = await connection.execute(
        `
        SELECT
            ${ASSIGNMENT_COLUMNS}
        FROM work_enquiry_suppliers wes
        INNER JOIN work_enquiries we
            ON we.work_enquiry_id = wes.work_enquiry_id
        WHERE wes.work_enquiry_id = ?
          AND wes.supplier_id = ?
        LIMIT 1
        `,
        [workEnquiryId, supplierId]
    );

    return rows[0] || null;
};


// Row-lock the assignment so two concurrent submits serialize.
const lockAssignment = async (
    connection,
    workEnquirySupplierId
) => {

    const [rows] = await connection.execute(
        `
        SELECT work_enquiry_supplier_id, response_status
        FROM work_enquiry_suppliers
        WHERE work_enquiry_supplier_id = ?
        FOR UPDATE
        `,
        [workEnquirySupplierId]
    );

    return rows[0] || null;
};


const findWorkItems = async (workEnquiryId) => {

    const [rows] = await db.execute(
        `
        SELECT
            work_item_id,
            work_enquiry_id,
            serial_number,
            work_description,
            unit,
            quantity
        FROM work_enquiry_items
        WHERE work_enquiry_id = ?
        ORDER BY serial_number ASC
        `,
        [workEnquiryId]
    );

    return rows;
};


const findResponseByAssignmentId = async (
    workEnquirySupplierId,
    connection = db
) => {

    const [rows] = await connection.execute(
        `
        SELECT
            work_response_id,
            work_enquiry_supplier_id,
            encrypted_total_amount,
            DATE_FORMAT(rate_valid_until, '%Y-%m-%d')
                AS rate_valid_until,
            CASE
                WHEN rate_valid_until IS NULL THEN NULL
                WHEN CURDATE() > rate_valid_until THEN 'EXPIRED'
                ELSE 'VALID'
            END AS rate_validity_status,
            remarks,
            status,
            submitted_at,
            locked_at,
            created_at,
            updated_at
        FROM work_supplier_responses
        WHERE work_enquiry_supplier_id = ?
        LIMIT 1
        `,
        [workEnquirySupplierId]
    );

    return rows[0] || null;
};


const createResponse = async (
    connection,
    workEnquirySupplierId
) => {

    // No amount / no date here on purpose: both stay NULL until
    // the supplier supplies them (no silent default amounts).
    const [result] = await connection.execute(
        `
        INSERT INTO work_supplier_responses
        (
            work_enquiry_supplier_id,
            status
        )
        VALUES (?, 'DRAFT')
        `,
        [workEnquirySupplierId]
    );

    return result.insertId;
};


// Draft save: overwrites ONLY the fields that were supplied.
// Amount/date that were already stored are preserved when the
// supplier does not send them (validity date survives edits).
const updateDraftFields = async (
    connection,
    workResponseId,
    {
        encryptedTotalAmount,
        rateValidUntil,
        remarks
    }
) => {

    const sets = [];
    const params = [];

    if (encryptedTotalAmount !== undefined) {
        sets.push('encrypted_total_amount = ?');
        params.push(encryptedTotalAmount);
    }

    if (rateValidUntil !== undefined) {
        sets.push('rate_valid_until = ?');
        params.push(rateValidUntil);
    }

    if (remarks !== undefined) {
        sets.push('remarks = ?');
        params.push(remarks);
    }

    sets.push(`status = 'DRAFT'`);
    sets.push('updated_at = CURRENT_TIMESTAMP');

    params.push(workResponseId);

    const [result] = await connection.execute(
        `
        UPDATE work_supplier_responses
        SET ${sets.join(', ')}
        WHERE work_response_id = ?
          AND status = 'DRAFT'
        `,
        params
    );

    return result.affectedRows;
};


// Final submit: amount + date + status are written in ONE
// statement so the DB CHECK (complete when not DRAFT) holds.
const finalizeResponse = async (
    connection,
    workResponseId,
    {
        encryptedTotalAmount,
        rateValidUntil,
        remarks
    }
) => {

    const [result] = await connection.execute(
        `
        UPDATE work_supplier_responses
        SET encrypted_total_amount = ?,
            rate_valid_until = ?,
            remarks = ?,
            status = 'LOCKED',
            submitted_at = CURRENT_TIMESTAMP,
            locked_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE work_response_id = ?
          AND status = 'DRAFT'
        `,
        [
            encryptedTotalAmount,
            rateValidUntil,
            remarks,
            workResponseId
        ]
    );

    return result.affectedRows;
};


const updateAssignmentResponseStatus = async (
    connection,
    workEnquirySupplierId,
    responseStatus
) => {

    const [result] = await connection.execute(
        `
        UPDATE work_enquiry_suppliers
        SET response_status = ?,
            submitted_at =
                CASE
                    WHEN ? IN ('SUBMITTED', 'LOCKED')
                    THEN CURRENT_TIMESTAMP
                    ELSE submitted_at
                END
        WHERE work_enquiry_supplier_id = ?
        `,
        [
            responseStatus,
            responseStatus,
            workEnquirySupplierId
        ]
    );

    return result.affectedRows;
};


module.exports = {
    getToday,
    findAssignedWorkEnquiriesBySupplierId,
    findAssignedWorkEnquiry,
    lockAssignment,
    findWorkItems,
    findResponseByAssignmentId,
    createResponse,
    updateDraftFields,
    finalizeResponse,
    updateAssignmentResponseStatus
};
