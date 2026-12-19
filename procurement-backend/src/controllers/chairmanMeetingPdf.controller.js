const chairmanMeetingPdfService = require('../services/chairmanMeetingPdf.service');

const generateComparativePdf = async (req, res) => {
    try {
        const meetingId = Number(req.params.meetingId);

        if (!Number.isInteger(meetingId) || meetingId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid meeting ID'
            });
        }

        await chairmanMeetingPdfService.generateMeetingComparativePdf(
            meetingId,
            res
        );
    } catch (error) {
        console.error('Meeting Comparative PDF Error:', error);

        if (res.headersSent) {
            return;
        }

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Unable to generate comparative PDF'
        });
    }
};

module.exports = {
    generateComparativePdf
};
