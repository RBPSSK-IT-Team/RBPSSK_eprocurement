const db = require('../config/db');


// ======================================================
// WORK ENQUIRIES IN A COMMITTEE MEETING
//
// The meeting itself (purchase_meetings) is SHARED with PE.
// Only the link table is separate:
//     PE -> meeting_enquiries
//     WE -> meeting_work_enquiries
// ======================================================


// ======================================================
// GET AVAILABLE WORK ENQUIRIES
// (same rule as PE: all enquiries, newest first)
// ======================================================

const findAvailableWorkEnquiries = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            we.work_enquiry_id,
            we.enquiry_number,
            we.division,
            we.enquiry_date,
            we.valid_up_to,
            we.pdf_file_name,
            we.status,
            we.created_at,
            we.updated_at,
            'WE' AS enquiry_type
        FROM work_enquiries we
        ORDER BY we.created_at DESC
        `
    );

    return rows;
};


// ======================================================
// CHECK WORK ENQUIRY EXISTS
// ======================================================

const findWorkEnquiryById = async (
    workEnquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            work_enquiry_id,
            enquiry_number,
            division,
            enquiry_date,
            valid_up_to,
            pdf_file_name,
            status
        FROM work_enquiries
        WHERE work_enquiry_id = ?
        LIMIT 1
        `,
        [
            workEnquiryId
        ]
    );

    return rows[0] || null;
};


// ======================================================
// ADD WORK ENQUIRY TO MEETING
// ======================================================

const addMeetingWorkEnquiry = async (
    meetingId,
    workEnquiryId,
    connection = db
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO meeting_work_enquiries
        (
            meeting_id,
            work_enquiry_id
        )
        VALUES
        (
            ?,
            ?
        )
        `,
        [
            meetingId,
            workEnquiryId
        ]
    );

    return result.insertId;
};


// ======================================================
// FIND WORK ENQUIRIES OF A MEETING
// ======================================================

const findMeetingWorkEnquiries = async (
    meetingId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            mwe.meeting_work_enquiry_id,
            we.work_enquiry_id,
            we.enquiry_number,
            we.division,
            we.enquiry_date,
            we.valid_up_to,
            we.pdf_file_name,
            we.status,
            we.created_at,
            'WE' AS enquiry_type,
            (
                SELECT COUNT(*)
                FROM work_enquiry_suppliers wes
                WHERE wes.work_enquiry_id = we.work_enquiry_id
            ) AS total_suppliers,
            (
                SELECT COUNT(*)
                FROM work_enquiry_suppliers wes
                WHERE wes.work_enquiry_id = we.work_enquiry_id
                  AND wes.response_status IN ('SUBMITTED', 'LOCKED')
            ) AS submitted_suppliers
        FROM meeting_work_enquiries mwe
        INNER JOIN work_enquiries we
            ON we.work_enquiry_id = mwe.work_enquiry_id
        WHERE mwe.meeting_id = ?
        ORDER BY
            we.enquiry_date ASC,
            we.work_enquiry_id ASC
        `,
        [
            meetingId
        ]
    );

    return rows;
};


// ======================================================
// FIND MEETING BY WORK ENQUIRY ID
// ======================================================

const findMeetingByWorkEnquiryId = async (
    workEnquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            pm.meeting_id,
            pm.meeting_number,
            pm.meeting_name,
            pm.meeting_date
        FROM meeting_work_enquiries mwe
        INNER JOIN purchase_meetings pm
            ON pm.meeting_id = mwe.meeting_id
        WHERE mwe.work_enquiry_id = ?
        ORDER BY
            pm.meeting_date DESC,
            pm.created_at DESC
        LIMIT 1
        `,
        [
            workEnquiryId
        ]
    );

    return rows[0] || null;
};


module.exports = {
    findAvailableWorkEnquiries,
    findWorkEnquiryById,
    addMeetingWorkEnquiry,
    findMeetingWorkEnquiries,
    findMeetingByWorkEnquiryId
};
