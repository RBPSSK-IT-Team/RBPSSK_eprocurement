const db = require('../config/db');
const chairmanMeetingRepository =
    require('../repositories/chairmanMeeting.repository');

const chairmanWorkMeetingRepository =
    require('../repositories/chairmanWorkMeeting.repository');


// ======================================================
// Validate + de-duplicate Work Enquiry IDs
// (used by create meeting)
// ======================================================

const validateWorkEnquiryIds = async (
    workEnquiryIds
) => {

    const uniqueIds = [
        ...new Set(
            workEnquiryIds.map(
                id => Number(id)
            )
        )
    ];

    for (const workEnquiryId of uniqueIds) {

        if (
            !Number.isInteger(workEnquiryId) ||
            workEnquiryId <= 0
        ) {
            throw new Error(
                'Invalid work enquiry ID'
            );
        }

        const workEnquiry =
            await chairmanWorkMeetingRepository
                .findWorkEnquiryById(workEnquiryId);

        if (!workEnquiry) {
            throw new Error(
                `Work enquiry ${workEnquiryId} not found`
            );
        }
    }

    return uniqueIds;
};


// ======================================================
// GET AVAILABLE PURCHASE ENQUIRIES
// ======================================================

const getAvailableEnquiries = async () => {

    return chairmanMeetingRepository
        .findAvailableEnquiries();
};


// ======================================================
// CREATE MEETING
// ======================================================

const createMeeting = async (
    meetingData,
    enquiryIds,
    workEnquiryIds = []
) => {

    const {
        meetingNumber,
        meetingName,
        meetingDate,
        createdBy
    } = meetingData;


    // ==============================
    // Basic Validation
    // ==============================

    if (!meetingNumber || !meetingNumber.trim()) {
        throw new Error(
            'Meeting number is required'
        );
    }

    if (!meetingName || !meetingName.trim()) {
        throw new Error(
            'Meeting name is required'
        );
    }

    if (!meetingDate) {
        throw new Error(
            'Meeting date is required'
        );
    }

    if (!createdBy) {
        throw new Error(
            'Created by user is required'
        );
    }


    // ==============================
    // Validate Enquiries
    // ==============================

    // A meeting can discuss Purchase Enquiries (PE),
    // Work Enquiries (WE) or both - at least one needed.
    const peIds =
        Array.isArray(enquiryIds)
            ? enquiryIds
            : [];

    const weIds =
        Array.isArray(workEnquiryIds)
            ? workEnquiryIds
            : [];

    if (
        peIds.length === 0 &&
        weIds.length === 0
    ) {
        throw new Error(
            'At least one purchase enquiry or work enquiry must be selected'
        );
    }


    // ==============================
    // Remove Duplicate IDs
    // ==============================

    const uniqueEnquiryIds = [
        ...new Set(
            peIds.map(
                id => Number(id)
            )
        )
    ];


    // ==============================
    // Validate Each Enquiry
    // ==============================

    for (
        const enquiryId
        of uniqueEnquiryIds
    ) {

        if (
            !Number.isInteger(enquiryId) ||
            enquiryId <= 0
        ) {
            throw new Error(
                'Invalid enquiry ID'
            );
        }


        const enquiry =
            await chairmanMeetingRepository
                .findEnquiryById(enquiryId);


        if (!enquiry) {
            throw new Error(
                `Purchase enquiry ${enquiryId} not found`
            );
        }
    }


    // ==============================
    // Validate Work Enquiries
    // ==============================

    const uniqueWorkEnquiryIds =
        await validateWorkEnquiryIds(weIds);


    // ==============================
    // Create Meeting
    // ==============================

    // All writes (meeting + PE links + WE links) happen in ONE
    // transaction: either the whole meeting is created or nothing.
    let connection;
    let meetingId;

    try {

        connection = await db.getConnection();
        await connection.beginTransaction();

        meetingId =
            await chairmanMeetingRepository
                .createMeeting(
                    {
                        meetingNumber:
                            meetingNumber.trim(),
                        meetingName:
                            meetingName.trim(),
                        meetingDate,
                        createdBy
                    },
                    connection
                );

        for (
            const enquiryId
            of uniqueEnquiryIds
        ) {
            await chairmanMeetingRepository
                .addMeetingEnquiry(
                    meetingId,
                    enquiryId,
                    connection
                );
        }

        for (
            const workEnquiryId
            of uniqueWorkEnquiryIds
        ) {
            await chairmanWorkMeetingRepository
                .addMeetingWorkEnquiry(
                    meetingId,
                    workEnquiryId,
                    connection
                );
        }

        await connection.commit();

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        if (error.code === 'ER_DUP_ENTRY') {
            const duplicate = new Error(
                `Meeting number ${meetingNumber.trim()} already exists`
            );
            duplicate.statusCode = 409;
            throw duplicate;
        }

        throw error;

    } finally {

        if (connection) {
            connection.release();
        }
    }

    // ==============================
    // Return Complete Meeting
    // ==============================

    const meeting =
        await chairmanMeetingRepository
            .findMeetingById(meetingId);

    const enquiries =
        await chairmanMeetingRepository
            .findMeetingEnquiries(meetingId);

    const workEnquiries =
        await chairmanWorkMeetingRepository
            .findMeetingWorkEnquiries(meetingId);


    return {
        ...meeting,
        enquiries,
        workEnquiries
    };
};


// ======================================================
// GET ALL MEETINGS
// ======================================================

const getAllMeetings = async () => {

    return chairmanMeetingRepository
        .findAllMeetings();
};


// ======================================================
// GET MEETING BY ID
// ======================================================

const getMeetingById = async (
    meetingId
) => {

    if (!meetingId) {
        throw new Error(
            'Meeting ID is required'
        );
    }


    const meeting =
        await chairmanMeetingRepository
            .findMeetingById(meetingId);


    if (!meeting) {
        throw new Error(
            'Purchase meeting not found'
        );
    }


    const enquiries =
        await chairmanMeetingRepository
            .findMeetingEnquiries(
                meetingId
            );

    const workEnquiries =
        await chairmanWorkMeetingRepository
            .findMeetingWorkEnquiries(
                meetingId
            );


    return {
        ...meeting,
        enquiries,
        workEnquiries
    };
};



// ======================================================
// GET MEETING BY ENQUIRY ID
// ======================================================

const getMeetingByEnquiryId = async (
    enquiryId
) => {

    if (!enquiryId) {
        throw new Error(
            'Enquiry ID is required'
        );
    }

    const meeting =
        await chairmanMeetingRepository
            .findMeetingByEnquiryId(
                enquiryId
            );

    if (!meeting) {
        throw new Error(
            'No committee meeting found for this enquiry'
        );
    }

    return meeting;
};

// ======================================================
// GET AVAILABLE WORK ENQUIRIES
// ======================================================

const getAvailableWorkEnquiries = async () => {

    return chairmanWorkMeetingRepository
        .findAvailableWorkEnquiries();
};


// ======================================================
// GET MEETING BY WORK ENQUIRY ID
// ======================================================

const getMeetingByWorkEnquiryId = async (
    workEnquiryId
) => {

    if (!workEnquiryId) {
        throw new Error(
            'Work enquiry ID is required'
        );
    }

    const meeting =
        await chairmanWorkMeetingRepository
            .findMeetingByWorkEnquiryId(
                workEnquiryId
            );

    if (!meeting) {
        throw new Error(
            'No committee meeting found for this work enquiry'
        );
    }

    return meeting;
};


// ======================================================
// EXPORT
// ======================================================
module.exports = {

    getAvailableEnquiries,

    getAvailableWorkEnquiries,

    createMeeting,

    getAllMeetings,

    getMeetingById,

    getMeetingByEnquiryId,

    getMeetingByWorkEnquiryId

};
