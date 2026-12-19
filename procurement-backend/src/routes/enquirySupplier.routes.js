const express = require('express');

const enquirySupplierController =
    require('../controllers/enquirySupplier.controller');


const {
    authenticateToken
} = require('../middleware/auth.middleware');


const {
    authorizeRoles
} = require('../middleware/role.middleware');


const router = express.Router();


// =========================================================
// GET ASSIGNED SUPPLIERS
// =========================================================

router.get(

    '/:enquiryId',

    authenticateToken,

    authorizeRoles(
        'PURCHASE_ADMIN'
    ),

    enquirySupplierController
        .getAssignedSuppliers

);


// =========================================================
// ASSIGN SUPPLIERS
// =========================================================

router.post(

    '/:enquiryId',

    authenticateToken,

    authorizeRoles(
        'PURCHASE_ADMIN'
    ),

    enquirySupplierController
        .assignSuppliers

);


// =========================================================
// REMOVE SUPPLIER ASSIGNMENT
// =========================================================

router.delete(

    '/:assignmentId',

    authenticateToken,

    authorizeRoles(
        'PURCHASE_ADMIN'
    ),

    enquirySupplierController
        .removeAssignment

);


module.exports = router;