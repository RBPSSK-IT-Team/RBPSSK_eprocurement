const express = require('express');
const router = express.Router();

const committeeMeetingPdfController =
    require('../controllers/committeeMeetingPdf.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

// ======================================================
// DOWNLOAD COMMITTEE MEETING AGENDA PDF
// GET /api/v1/chairman/committee-meeting-pdf/:meetingId/pdf
// ======================================================

router.get(
    '/:meetingId/pdf',
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN'),
    committeeMeetingPdfController.downloadCommitteeMeetingPdf
);

module.exports = router;