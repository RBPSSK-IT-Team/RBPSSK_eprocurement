const express = require('express');

const supplierController = require('../controllers/supplier.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// ==============================
// Supplier Management
// PURCHASE_ADMIN only
// ==============================

// Create Supplier
router.post(
    '/',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    supplierController.createSupplier
);

// Get All Suppliers
router.get(
    '/',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    supplierController.getAllSuppliers
);

// Get Supplier By ID
router.get(
    '/:id',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    supplierController.getSupplierById
);

// Update Supplier
router.put(
    '/:id',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    supplierController.updateSupplier
);

module.exports = router;