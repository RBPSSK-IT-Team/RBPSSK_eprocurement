const db = require('../config/db');


// ======================================================
// GET AVAILABLE PURCHASE ENQUIRIES
// ======================================================

const findAvailableEnquiries = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            pe.enquiry_id,
            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.status,
            pe.created_at,
            pe.updated_at
        FROM purchase_enquiries pe
        ORDER BY pe.created_at DESC
        `
    );

    return rows;
};


// ======================================================
// CREATE MEETING
// ======================================================

const createMeeting = async (meetingData, connection = db) => {

    const {
        meetingNumber,
        meetingName,
        meetingDate,
        createdBy
    } = meetingData;

    const [result] = await connection.execute(
        `
        INSERT INTO purchase_meetings
        (
            meeting_number,
            meeting_name,
            meeting_date,
            created_by
        )
        VALUES
        (
            ?,
            ?,
            ?,
            ?
        )
        `,
        [
            meetingNumber,
            meetingName,
            meetingDate,
            createdBy
        ]
    );

    return result.insertId;
};


// ======================================================
// ADD ENQUIRY TO MEETING
// ======================================================

const addMeetingEnquiry = async (
    meetingId,
    enquiryId,
    connection = db
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO meeting_enquiries
        (
            meeting_id,
            enquiry_id
        )
        VALUES
        (
            ?,
            ?
        )
        `,
        [
            meetingId,
            enquiryId
        ]
    );

    return result.insertId;
};


// ======================================================
// FIND ALL MEETINGS
// ======================================================

const findAllMeetings = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            pm.meeting_id,
            pm.meeting_number,
            pm.meeting_name,
            pm.meeting_date,
            pm.created_by,
            pm.created_at,

            COUNT(me.meeting_enquiry_id)
                AS enquiry_count,

            (
                SELECT COUNT(*)
                FROM meeting_work_enquiries mwe
                WHERE mwe.meeting_id = pm.meeting_id
            ) AS work_enquiry_count

        FROM purchase_meetings pm

        LEFT JOIN meeting_enquiries me
            ON me.meeting_id = pm.meeting_id

        GROUP BY
            pm.meeting_id,
            pm.meeting_number,
            pm.meeting_name,
            pm.meeting_date,
            pm.created_by,
            pm.created_at

        ORDER BY
            pm.meeting_date DESC,
            pm.created_at DESC
        `
    );

    return rows;
};


// ======================================================
// FIND MEETING BY ID
// ======================================================

const findMeetingById = async (
    meetingId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            meeting_id,
            meeting_number,
            meeting_name,
            meeting_date,
            created_by,
            created_at
        FROM purchase_meetings
        WHERE meeting_id = ?
        LIMIT 1
        `,
        [
            meetingId
        ]
    );

    return rows[0] || null;
};


// ======================================================
// FIND MEETING ENQUIRIES
// ======================================================

const findMeetingEnquiries = async (
    meetingId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            me.meeting_enquiry_id,

            pe.enquiry_id,
            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.status,
            pe.created_at,
            'PE' AS enquiry_type,
            (
                SELECT COUNT(*)
                FROM enquiry_suppliers es
                WHERE es.enquiry_id = pe.enquiry_id
            ) AS supplier_count,
            (
                SELECT COUNT(*)
                FROM enquiry_suppliers es
                WHERE es.enquiry_id = pe.enquiry_id
                  AND es.response_status IN ('SUBMITTED', 'LOCKED')
            ) AS submitted_count

        FROM meeting_enquiries me

        INNER JOIN purchase_enquiries pe
            ON pe.enquiry_id = me.enquiry_id

        WHERE me.meeting_id = ?

        ORDER BY
            pe.enquiry_date ASC,
            pe.enquiry_id ASC
        `,
        [
            meetingId
        ]
    );

    return rows;
};


// ======================================================
// CHECK ENQUIRY EXISTS
// ======================================================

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
            status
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


// ======================================================
// CHECK DUPLICATE ENQUIRY IN MEETING
// ======================================================

const findMeetingEnquiry = async (
    meetingId,
    enquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            meeting_enquiry_id
        FROM meeting_enquiries
        WHERE meeting_id = ?
          AND enquiry_id = ?
        LIMIT 1
        `,
        [
            meetingId,
            enquiryId
        ]
    );

    return rows[0] || null;
};




// ======================================================
// FIND MEETING BY ENQUIRY ID
// ======================================================

const findMeetingByEnquiryId = async (
    enquiryId
) => {

    const [rows] = await db.execute(
        `
        SELECT
            pm.meeting_id,
            pm.meeting_number,
            pm.meeting_name,
            pm.meeting_date

        FROM meeting_enquiries me

        INNER JOIN purchase_meetings pm
            ON pm.meeting_id = me.meeting_id

        WHERE me.enquiry_id = ?

        ORDER BY
            pm.meeting_date DESC,
            pm.created_at DESC

        LIMIT 1
        `,
        [
            enquiryId
        ]
    );

    return rows[0] || null;
};


// ======================================================
// EXPORT
// ======================================================

module.exports = {

    findAvailableEnquiries,

    createMeeting,

    addMeetingEnquiry,

    findAllMeetings,

    findMeetingById,

    findMeetingEnquiries,

    findEnquiryById,

    findMeetingEnquiry,

    findMeetingByEnquiryId

};
