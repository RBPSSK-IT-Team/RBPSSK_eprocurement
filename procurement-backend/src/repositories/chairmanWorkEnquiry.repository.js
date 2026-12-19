const db = require('../config/db');


// =========================================================
// CHAIRMAN - WORK ENQUIRY (comparative + discount)
//
// Tables : work_enquiries, work_enquiry_items,
//          work_enquiry_suppliers, suppliers,
//          work_supplier_responses, work_supplier_discounts,
//          meeting_work_enquiries, purchase_meetings,
//          work_decryption_audit_logs
// =========================================================

const findWorkEnquiry = async (workEnquiryId) => {

    const [rows] = await db.execute(
        `
        SELECT
            work_enquiry_id,
            enquiry_number,
            division,
            enquiry_date,
            DATE_FORMAT(valid_up_to, '%Y-%m-%d') AS valid_up_to,
            status
        FROM work_enquiries
        WHERE work_enquiry_id = ?
        LIMIT 1
        `,
        [workEnquiryId]
    );

    return rows[0] || null;
};


const findMeetingWorkEnquiryLink = async (
    meetingId,
    workEnquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT meeting_work_enquiry_id
        FROM meeting_work_enquiries
        WHERE meeting_id = ?
          AND work_enquiry_id = ?
        LIMIT 1
        `,
        [meetingId, workEnquiryId]
    );

    return rows[0] || null;
};


// Every invited supplier with the response (if any).
const findInvitedSuppliersWithQuotes = async (
    workEnquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            wes.work_enquiry_supplier_id,
            wes.supplier_id,
            s.supplier_code,
            s.supplier_name,
            s.contact_person,
            s.phone,
            s.email,
            wes.response_status,
            wes.submitted_at,
            wsr.work_response_id,
            wsr.encrypted_total_amount,
            DATE_FORMAT(wsr.rate_valid_until, '%Y-%m-%d')
                AS rate_valid_until,
            wsr.remarks,
            wsr.status AS response_row_status
        FROM work_enquiry_suppliers wes
        INNER JOIN suppliers s
            ON s.supplier_id = wes.supplier_id
        LEFT JOIN work_supplier_responses wsr
            ON wsr.work_enquiry_supplier_id =
               wes.work_enquiry_supplier_id
        WHERE wes.work_enquiry_id = ?
        ORDER BY s.supplier_name ASC
        `,
        [workEnquiryId]
    );

    return rows;
};


const findDiscountsForEnquiry = async (
    meetingId,
    workEnquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            discount_id,
            supplier_id,
            discount_level,
            discount_type,
            discount_value,
            gross_total,
            discount_amount,
            net_total,
            created_at
        FROM work_supplier_discounts
        WHERE meeting_id = ?
          AND work_enquiry_id = ?
        `,
        [meetingId, workEnquiryId]
    );

    return rows;
};


const findDiscount = async (
    meetingId,
    workEnquiryId,
    supplierId,
    connection = db
) => {

    const [rows] = await connection.execute(
        `
        SELECT discount_id
        FROM work_supplier_discounts
        WHERE meeting_id = ?
          AND work_enquiry_id = ?
          AND supplier_id = ?
        LIMIT 1
        `,
        [meetingId, workEnquiryId, supplierId]
    );

    return rows[0] || null;
};


// discount_level is ALWAYS TOTAL_AMOUNT_WISE for Work Enquiries.
const insertDiscount = async (
    connection,
    {
        meetingId,
        workEnquiryId,
        supplierId,
        discountType,
        discountValue,
        grossTotal,
        discountAmount,
        netTotal,
        createdBy
    }
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO work_supplier_discounts
        (
            meeting_id,
            work_enquiry_id,
            supplier_id,
            discount_level,
            discount_type,
            discount_value,
            gross_total,
            discount_amount,
            net_total,
            created_by
        )
        VALUES (?, ?, ?, 'TOTAL_AMOUNT_WISE', ?, ?, ?, ?, ?, ?)
        `,
        [
            meetingId,
            workEnquiryId,
            supplierId,
            discountType,
            discountValue,
            grossTotal,
            discountAmount,
            netTotal,
            createdBy
        ]
    );

    return result.insertId;
};


// Work enquiries that the Admin placed in a meeting
// (what the Chairman is allowed to see).
const findMeetingWorkEnquiriesForChairman = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            pm.meeting_id,
            pm.meeting_number,
            pm.meeting_name,
            pm.meeting_date,
            we.work_enquiry_id,
            we.enquiry_number,
            we.division,
            we.enquiry_date,
            DATE_FORMAT(we.valid_up_to, '%Y-%m-%d') AS valid_up_to,
            we.pdf_file_name,
            we.status,
            (
                SELECT COUNT(*)
                FROM work_enquiry_suppliers x
                WHERE x.work_enquiry_id = we.work_enquiry_id
            ) AS total_suppliers,
            (
                SELECT COUNT(*)
                FROM work_enquiry_suppliers x
                WHERE x.work_enquiry_id = we.work_enquiry_id
                  AND x.response_status IN ('SUBMITTED', 'LOCKED')
            ) AS submitted_suppliers
        FROM meeting_work_enquiries mwe
        INNER JOIN purchase_meetings pm
            ON pm.meeting_id = mwe.meeting_id
        INNER JOIN work_enquiries we
            ON we.work_enquiry_id = mwe.work_enquiry_id
        ORDER BY pm.meeting_date DESC, pm.meeting_id DESC,
                 we.enquiry_number ASC
        `
    );

    return rows;
};


// Best-effort audit trail of who looked at decrypted quotes.
const insertDecryptionAudit = async ({
    userId,
    workResponseId,
    ipAddress,
    userAgent
}) => {

    await db.execute(
        `
        INSERT INTO work_decryption_audit_logs
        (user_id, work_response_id, action, ip_address, user_agent)
        VALUES (?, ?, 'DECRYPT', ?, ?)
        `,
        [
            userId,
            workResponseId,
            ipAddress || null,
            userAgent || null
        ]
    );
};


module.exports = {
    findWorkEnquiry,
    findMeetingWorkEnquiryLink,
    findInvitedSuppliersWithQuotes,
    findDiscountsForEnquiry,
    findDiscount,
    insertDiscount,
    findMeetingWorkEnquiriesForChairman,
    insertDecryptionAudit
};
