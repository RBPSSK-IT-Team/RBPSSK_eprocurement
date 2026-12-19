const express = require('express');

const router = express.Router();

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const {
    createTerms,
    updateTerms,
    getTermsById,
    getTermsByMeetingAndEnquiry,
    getTermsBySupplier,
    deleteTerms
} = require('../controllers/chairmanSupplierTerms.controller');


// =====================================================
// Chairman Only Middleware
// =====================================================

const chairmanOnly = [
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN')
];


// =====================================================
// Create Supplier Terms & Conditions
//
// POST
// /api/v1/chairman/supplier-terms
// =====================================================

router.post(
    '/',
    ...chairmanOnly,
    createTerms
);


// =====================================================
// Get All Supplier Terms For Meeting + Enquiry
//
// GET
// /api/v1/chairman/supplier-terms/meeting/:meetingId/enquiry/:enquiryId
// =====================================================

router.get(
    '/meeting/:meetingId/enquiry/:enquiryId',
    ...chairmanOnly,
    getTermsByMeetingAndEnquiry
);


// =====================================================
// Get Supplier Terms
//
// GET
// /api/v1/chairman/supplier-terms/meeting/:meetingId/enquiry/:enquiryId/supplier/:supplierId
// =====================================================

router.get(
    '/meeting/:meetingId/enquiry/:enquiryId/supplier/:supplierId',
    ...chairmanOnly,
    getTermsBySupplier
);


// =====================================================
// Get Terms By ID
//
// GET
// /api/v1/chairman/supplier-terms/:termsId
// =====================================================

router.get(
    '/:termsId',
    ...chairmanOnly,
    getTermsById
);


// =====================================================
// Update Supplier Terms & Conditions
//
// PUT
// /api/v1/chairman/supplier-terms/:termsId
// =====================================================

router.put(
    '/:termsId',
    ...chairmanOnly,
    updateTerms
);


// =====================================================
// Delete Supplier Terms & Conditions
//
// DELETE
// /api/v1/chairman/supplier-terms/:termsId
// =====================================================

router.delete(
    '/:termsId',
    ...chairmanOnly,
    deleteTerms
);


// =====================================================
// Export Router
// =====================================================

module.exports = router;