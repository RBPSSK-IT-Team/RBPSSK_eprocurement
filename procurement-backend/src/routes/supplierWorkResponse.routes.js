const express = require('express');

const controller =
    require('../controllers/supplierWorkResponse.controller');

const {
    authenticateToken,
    requirePasswordChanged,
    requireApprovedVendor
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

const supplierOnly = [
    authenticateToken,
    requirePasswordChanged,
    authorizeRoles('SUPPLIER'),
    requireApprovedVendor
];

// GET  /api/v1/supplier-work-responses/my-enquiries
// (declared BEFORE '/:workEnquiryId')
router.get(
    '/my-enquiries',
    ...supplierOnly,
    controller.getMyWorkEnquiries
);

// GET  /api/v1/supplier-work-responses/:workEnquiryId
router.get(
    '/:workEnquiryId',
    ...supplierOnly,
    controller.getWorkEnquiryDetails
);

// POST /api/v1/supplier-work-responses/:workEnquiryId/draft
router.post(
    '/:workEnquiryId/draft',
    ...supplierOnly,
    controller.saveDraft
);

// POST /api/v1/supplier-work-responses/:workEnquiryId/submit
router.post(
    '/:workEnquiryId/submit',
    ...supplierOnly,
    controller.submitResponse
);

module.exports = router;
