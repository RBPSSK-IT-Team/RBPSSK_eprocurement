const express = require('express');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// ==============================
// Authenticated User Test
// ==============================

router.get(
    '/me',
    authenticateToken,
    (req, res) => {
        res.status(200).json({
            success: true,
            message: 'JWT authentication successful',
            user: req.user
        });
    }
);

// ==============================
// Purchase Admin Test
// ==============================

router.get(
    '/admin',
    authenticateToken,
    authorizeRoles('PURCHASE_ADMIN'),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: 'Purchase Admin access granted',
            user: req.user
        });
    }
);

// ==============================
// Chairman Test
// ==============================

router.get(
    '/chairman',
    authenticateToken,
    authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN'),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: 'Purchase Committee Chairman access granted',
            user: req.user
        });
    }
);

module.exports = router;