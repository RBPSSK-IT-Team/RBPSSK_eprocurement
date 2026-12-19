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
// ADMIN - COMMITTEE MEETING CREATION
// PURCHASE_ADMIN ONLY
//
// The Admin creates the meeting and groups Purchase and
// Work Enquiries into it. The Chairman only VIEWS meetings
// (GET /api/v1/chairman/meetings...). Same controller,
// service, repositories and tables are reused.
// ======================================================

const adminOnly = [
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN')
];

// GET  /api/v1/admin/meetings/available-enquiries
router.get(
    '/available-enquiries',
    ...adminOnly,
    chairmanMeetingController.getAvailableEnquiries
);

// GET  /api/v1/admin/meetings/available-work-enquiries
router.get(
    '/available-work-enquiries',
    ...adminOnly,
    chairmanMeetingController.getAvailableWorkEnquiries
);

// GET  /api/v1/admin/meetings
router.get(
    '/',
    ...adminOnly,
    chairmanMeetingController.getAllMeetings
);

// POST /api/v1/admin/meetings
router.post(
    '/',
    ...adminOnly,
    chairmanMeetingController.createMeeting
);

// GET  /api/v1/admin/meetings/:id
router.get(
    '/:id',
    ...adminOnly,
    chairmanMeetingController.getMeetingById
);

module.exports = router;
