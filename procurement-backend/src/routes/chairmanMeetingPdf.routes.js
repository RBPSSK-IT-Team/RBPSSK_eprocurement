const express = require('express');
const router = express.Router();

const chairmanMeetingPdfController =
    require('../controllers/chairmanMeetingPdf.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

router.get(
    '/:meetingId/pdf',
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN'),
    chairmanMeetingPdfController.generateComparativePdf
);

module.exports = router;
