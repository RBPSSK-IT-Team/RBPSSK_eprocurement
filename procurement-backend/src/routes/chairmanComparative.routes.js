const express =
    require('express');

const router =
    express.Router();


const chairmanComparativeController =
    require('../controllers/chairmanComparative.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');


/*
 * =========================================================
 * GET PURCHASE ENQUIRY COMPARATIVE
 * =========================================================
 *
 * GET
 * /api/v1/chairman/comparative/:enquiryId
 *
 */

router.get(

    '/:enquiryId',

    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN'),

    chairmanComparativeController
        .getComparative

);


module.exports = router;