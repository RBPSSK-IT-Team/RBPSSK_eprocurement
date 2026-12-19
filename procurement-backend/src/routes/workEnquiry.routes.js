const express = require('express');

const controller =
    require('../controllers/workEnquiry.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const {
    upload
} = require('../middleware/upload.middleware');

const router = express.Router();

const adminOnly = [
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN')
];


// Upload WE PDF + parse (preview)
router.post(
    '/upload-pdf',
    ...adminOnly,
    upload.single('pdf'),
    controller.uploadPdf
);

// Confirm / save
router.post(
    '/confirm',
    ...adminOnly,
    controller.confirmEnquiry
);

// Supplier assignment
// (declared BEFORE '/:id' routes)
router.delete(
    '/suppliers/:assignmentId',
    ...adminOnly,
    controller.removeAssignment
);

router.get(
    '/:id/suppliers',
    ...adminOnly,
    controller.getSuppliers
);

router.post(
    '/:id/suppliers',
    ...adminOnly,
    controller.assignSuppliers
);

// List + details
router.get(
    '/',
    ...adminOnly,
    controller.getAll
);

router.get(
    '/:id',
    ...adminOnly,
    controller.getById
);

module.exports = router;
