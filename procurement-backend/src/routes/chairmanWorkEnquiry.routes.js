const express = require('express');

const controller =
    require('../controllers/chairmanWorkEnquiry.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

const chairmanOnly = [
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN')
];

// GET  /api/v1/chairman/work-enquiries
router.get('/', ...chairmanOnly, controller.listWorkEnquiries);

// GET  /api/v1/chairman/work-enquiries/:workEnquiryId/comparative
router.get(
    '/:workEnquiryId/comparative',
    ...chairmanOnly,
    controller.getComparative
);

// POST /api/v1/chairman/work-enquiries/:workEnquiryId/suppliers/:supplierId/discount
router.post(
    '/:workEnquiryId/suppliers/:supplierId/discount',
    ...chairmanOnly,
    controller.applyDiscount
);

module.exports = router;
