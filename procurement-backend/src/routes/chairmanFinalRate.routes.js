const express = require('express');

const router = express.Router();

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const {
    createFinalRate,
    updateFinalRate,
    getFinalRateById,
    getFinalRatesByMeeting,
    getFinalRatesByMeetingAndEnquiry,
    getFinalRatesBySupplier,
    deleteFinalRate
} = require('../controllers/chairmanFinalRate.controller');


// =====================================================
// Chairman Only Middleware
// =====================================================

const chairmanOnly = [
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN')
];


// =====================================================
// Create Final Rate
//
// POST
// /api/v1/chairman/final-rates
// =====================================================

router.post(
    '/',
    ...chairmanOnly,
    createFinalRate
);


// =====================================================
// Get All Final Rates For Meeting
//
// GET
// /api/v1/chairman/final-rates/meeting/:meetingId
// =====================================================

router.get(
    '/meeting/:meetingId',
    ...chairmanOnly,
    getFinalRatesByMeeting
);


// =====================================================
// Get Final Rates For Meeting + Enquiry
//
// GET
// /api/v1/chairman/final-rates/meeting/:meetingId/enquiry/:enquiryId
// =====================================================

router.get(
    '/meeting/:meetingId/enquiry/:enquiryId',
    ...chairmanOnly,
    getFinalRatesByMeetingAndEnquiry
);


// =====================================================
// Get Final Rates For Supplier
//
// GET
// /api/v1/chairman/final-rates/meeting/:meetingId/enquiry/:enquiryId/supplier/:supplierId
// =====================================================

router.get(
    '/meeting/:meetingId/enquiry/:enquiryId/supplier/:supplierId',
    ...chairmanOnly,
    getFinalRatesBySupplier
);


// =====================================================
// Get Final Rate By ID
//
// GET
// /api/v1/chairman/final-rates/:finalRateId
// =====================================================

router.get(
    '/:finalRateId',
    ...chairmanOnly,
    getFinalRateById
);


// =====================================================
// Update Final Rate
//
// PUT
// /api/v1/chairman/final-rates/:finalRateId
// =====================================================

router.put(
    '/:finalRateId',
    ...chairmanOnly,
    updateFinalRate
);


// =====================================================
// Delete Final Rate
//
// DELETE
// /api/v1/chairman/final-rates/:finalRateId
// =====================================================

router.delete(
    '/:finalRateId',
    ...chairmanOnly,
    deleteFinalRate
);


// =====================================================
// Export Router
// =====================================================

module.exports = router;