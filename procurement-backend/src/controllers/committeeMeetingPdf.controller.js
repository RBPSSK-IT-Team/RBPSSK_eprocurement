const committeeMeetingPdfService =
    require('../services/committeeMeetingPdf.service');

// ======================================================
// DOWNLOAD COMMITTEE MEETING AGENDA PDF
// ======================================================

const downloadCommitteeMeetingPdf = async (req, res) => {
    try {
        const meetingId = Number(req.params.meetingId);

        if (!Number.isInteger(meetingId) || meetingId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid meeting ID'
            });
        }

        await committeeMeetingPdfService.generateCommitteeMeetingPdf(
            meetingId,
            res
        );
    } catch (error) {
        console.error('Committee Meeting PDF Error:', error);

        if (res.headersSent) {
            return;
        }

        return res.status(error.statusCode || 500).json({
            success: false,
            message:
                error.message ||
                'Unable to generate committee meeting PDF'
        });
    }
};

module.exports = {
    downloadCommitteeMeetingPdf
};
