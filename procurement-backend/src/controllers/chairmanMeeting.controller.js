const chairmanMeetingService =
    require('../services/chairmanMeeting.service');


// ======================================================
// GET AVAILABLE ENQUIRIES
// ======================================================

const getAvailableEnquiries = async (
    req,
    res
) => {

    try {

        const enquiries =
            await chairmanMeetingService
                .getAvailableEnquiries();


        res.status(200).json({

            success: true,

            data: enquiries

        });

    } catch (error) {

        console.error(
            'Get available enquiries error:',
            error.message
        );

        res.status(500).json({

            success: false,

            message:
                'Failed to fetch purchase enquiries'

        });
    }
};


// ======================================================
// CREATE MEETING
// ======================================================

const createMeeting = async (
    req,
    res
) => {

    try {

        const {
            meetingNumber,
            meetingName,
            meetingDate,
            enquiryIds,
            workEnquiryIds
        } = req.body;


        const createdBy =
            req.user.userId;


        const meeting =
            await chairmanMeetingService
                .createMeeting(

                    {
                        meetingNumber,
                        meetingName,
                        meetingDate,
                        createdBy
                    },

                    enquiryIds,

                    workEnquiryIds

                );


        res.status(201).json({

            success: true,

            message:
                'Purchase meeting created successfully',

            data: meeting

        });

    } catch (error) {

        console.error(
            'Create meeting error:',
            error.message
        );


        res.status(error.statusCode || 400).json({

            success: false,

            message: error.message

        });
    }
};


// ======================================================
// GET ALL MEETINGS
// ======================================================

const getAllMeetings = async (
    req,
    res
) => {

    try {

        const meetings =
            await chairmanMeetingService
                .getAllMeetings();


        res.status(200).json({

            success: true,

            data: meetings

        });

    } catch (error) {

        console.error(
            'Get meetings error:',
            error.message
        );


        res.status(500).json({

            success: false,

            message:
                'Failed to fetch purchase meetings'

        });
    }
};


// ======================================================
// GET MEETING BY ID
// ======================================================

const getMeetingById = async (
    req,
    res
) => {

    try {

        const meeting =
            await chairmanMeetingService
                .getMeetingById(
                    req.params.id
                );


        res.status(200).json({

            success: true,

            data: meeting

        });

    } catch (error) {

        console.error(
            'Get meeting error:',
            error.message
        );


        const statusCode =
            error.message ===
            'Purchase meeting not found'
                ? 404
                : 400;


        res.status(statusCode).json({

            success: false,

            message: error.message

        });
    }
};


// ======================================================
// GET MEETING BY ENQUIRY ID
// ======================================================

const getMeetingByEnquiryId = async (
    req,
    res
) => {

    try {

        const meeting =
            await chairmanMeetingService
                .getMeetingByEnquiryId(
                    req.params.enquiryId
                );


        res.status(200).json({

            success: true,

            data: meeting

        });

    } catch (error) {

        console.error(
            'Get meeting by enquiry error:',
            error.message
        );


        const statusCode =
            error.message ===
            'No committee meeting found for this enquiry'
                ? 404
                : 400;


        res.status(statusCode).json({

            success: false,

            message: error.message

        });

    }
};

// ======================================================
// GET AVAILABLE WORK ENQUIRIES
// ======================================================

const getAvailableWorkEnquiries = async (
    req,
    res
) => {

    try {

        const workEnquiries =
            await chairmanMeetingService
                .getAvailableWorkEnquiries();

        res.status(200).json({
            success: true,
            data: workEnquiries
        });

    } catch (error) {

        console.error(
            'Get available work enquiries error:',
            error.message
        );

        res.status(500).json({
            success: false,
            message:
                'Failed to fetch work enquiries'
        });
    }
};


// ======================================================
// GET MEETING BY WORK ENQUIRY ID
// ======================================================

const getMeetingByWorkEnquiryId = async (
    req,
    res
) => {

    try {

        const meeting =
            await chairmanMeetingService
                .getMeetingByWorkEnquiryId(
                    req.params.workEnquiryId
                );

        res.status(200).json({
            success: true,
            data: meeting
        });

    } catch (error) {

        console.error(
            'Get meeting by work enquiry error:',
            error.message
        );

        const statusCode =
            error.message.startsWith('No committee meeting')
                ? 404
                : 400;

        res.status(statusCode).json({
            success: false,
            message: error.message
        });
    }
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
