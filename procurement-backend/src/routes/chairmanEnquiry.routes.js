const express = require('express');

const router = express.Router();

const {

    authenticateToken

} = require('../middleware/auth.middleware');

const {

    authorizeRoles

} = require('../middleware/role.middleware');

const {

    getAllChairmanEnquiries,

    getChairmanEnquiryDetails,

    getEnquirySuppliers,

    getSupplierResponseForChairman,

    decryptSupplierResponseForChairman

} = require('../controllers/chairmanEnquiry.controller');


// =====================================================
// Chairman Only Middleware
// =====================================================

const chairmanOnly = [

    authenticateToken,

    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN')

];


// =====================================================
// Get All Chairman Enquiries
//
// GET
// /api/v1/chairman/enquiries
// =====================================================

router.get(

    '/',

    ...chairmanOnly,

    getAllChairmanEnquiries

);


// =====================================================
// Get Single Enquiry Details
//
// GET
// /api/v1/chairman/enquiries/:enquiryId
// =====================================================

router.get(

    '/:enquiryId',

    ...chairmanOnly,

    getChairmanEnquiryDetails

);


// =====================================================
// Get Suppliers Assigned To Enquiry
//
// GET
// /api/v1/chairman/enquiries/:enquiryId/suppliers
// =====================================================

router.get(

    '/:enquiryId/suppliers',

    ...chairmanOnly,

    getEnquirySuppliers

);


// =====================================================
// Get Specific Supplier Response
//
// GET
// /api/v1/chairman/enquiries/:enquiryId/suppliers/:enquirySupplierId/response
//
// IMPORTANT:
// - Does NOT decrypt quantity
// - Does NOT decrypt rate
// - Returns encrypted/locked state
// - Actual decryption happens only after
//   Chairman clicks Decrypt
// =====================================================

router.get(

    '/:enquiryId/suppliers/:enquirySupplierId/response',

    ...chairmanOnly,

    getSupplierResponseForChairman

);


// =====================================================
// Decrypt Specific Supplier Response
//
// POST
// /api/v1/chairman/enquiries/:enquiryId/suppliers/:enquirySupplierId/decrypt
//
// IMPORTANT:
// - Chairman authentication required
// - Chairman role required
// - Uses existing backend decrypt() logic
// - Returns decrypted quantity + rate
// - Encryption key never goes to frontend
// =====================================================

router.post(

    '/:enquiryId/suppliers/:enquirySupplierId/decrypt',

    ...chairmanOnly,

    decryptSupplierResponseForChairman

);


// =====================================================
// Export Router
// =====================================================

module.exports = router;