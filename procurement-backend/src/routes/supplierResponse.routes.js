const express = require('express');

const supplierResponseController =
    require('../controllers/supplierResponse.controller');

const {
    authenticateToken,
    requirePasswordChanged,
    requireApprovedVendor
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();


// =========================================================
// GET MY ASSIGNED PURCHASE ENQUIRIES
// =========================================================

router.get(
    '/admin',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    supplierResponseController.getAllSupplierResponsesForAdmin
);




router.get(
    '/my-enquiries',
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('SUPPLIER'),
    requireApprovedVendor,
    supplierResponseController.getMyEnquiries
);


// =========================================================
// GET PURCHASE ENQUIRY DETAILS
// =========================================================

router.get(
    '/:enquiryId',
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('SUPPLIER'),
    requireApprovedVendor,
    supplierResponseController.getEnquiryDetails
);


// =========================================================
// SAVE RESPONSE DRAFT
// =========================================================

router.post(
    '/:enquiryId/draft',
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('SUPPLIER'),
    requireApprovedVendor,
    supplierResponseController.saveDraft
);


// =========================================================
// SUBMIT SUPPLIER RESPONSE
// =========================================================

router.post(
    '/:enquiryId/submit',
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('SUPPLIER'),
    requireApprovedVendor,
    supplierResponseController.submitResponse
);


// =========================================================
// EXPORT
// =========================================================

module.exports = router;