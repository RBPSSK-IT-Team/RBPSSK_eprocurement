const express = require('express');

const supplierAccountController =
    require('../controllers/supplierAccount.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// ==============================
// Create Supplier Login Account
// PURCHASE_ADMIN only
// ==============================

router.post(
    '/:id/account',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    supplierAccountController.createSupplierAccount
);

module.exports = router;