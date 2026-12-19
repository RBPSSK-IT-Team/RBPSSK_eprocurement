const express = require('express');

const chairmanMeetingController =
    require('../controllers/chairmanMeeting.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// ======================================================
// CHAIRMAN - COMMITTEE MEETINGS  (VIEW ONLY)
// PURCHASE_COMMITTEE_CHAIRMAN ONLY
//
// Meetings are CREATED by the Admin
// (POST /api/v1/admin/meetings). The Chairman can only
// open the meetings the Admin created.
// ======================================================

const chairmanOnly = [
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN')
];

// GET /api/v1/chairman/meetings/work-enquiry/:workEnquiryId
// IMPORTANT: must be BEFORE /:id
router.get(
    '/work-enquiry/:workEnquiryId',
    ...chairmanOnly,
    chairmanMeetingController.getMeetingByWorkEnquiryId
);

// GET /api/v1/chairman/meetings
router.get(
    '/',
    ...chairmanOnly,
    chairmanMeetingController.getAllMeetings
);

// GET /api/v1/chairman/meetings/enquiry/:enquiryId
// IMPORTANT: must be BEFORE /:id
router.get(
    '/enquiry/:enquiryId',
    ...chairmanOnly,
    chairmanMeetingController.getMeetingByEnquiryId
);

// GET /api/v1/chairman/meetings/:id
router.get(
    '/:id',
    ...chairmanOnly,
    chairmanMeetingController.getMeetingById
);

module.exports = router;
