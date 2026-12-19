const jwt = require('jsonwebtoken');
const db = require('../config/db');

const authenticateToken = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: 'Authorization token is required'
            });
        }

        const parts = authHeader.split(' ');

        if (parts.length !== 2 || parts[0] !== 'Bearer') {
            return res.status(401).json({
                success: false,
                message: 'Invalid authorization format'
            });
        }

        const token = parts[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;

        next();

    } catch (error) {
        console.error(
            'Authentication error:',
            error.message
        );

        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
};

/**
 * Ensures users flagged with must_change_password rotate their password
 * before accessing protected APIs.
 */
const requirePasswordChanged = async (req, res, next) => {
    try {
        if (!req.user?.userId) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
        }

        const [rows] = await db.execute(
            `SELECT must_change_password, is_active FROM users WHERE user_id = ? LIMIT 1`,
            [req.user.userId]
        );

        const user = rows[0];

        if (!user || !user.is_active) {
            return res.status(401).json({
                success: false,
                message: 'User account is inactive or not found'
            });
        }

        if (Number(user.must_change_password) === 1) {
            return res.status(403).json({
                success: false,
                code: 'PASSWORD_CHANGE_REQUIRED',
                message: 'You must change your temporary password before continuing'
            });
        }

        next();
    } catch (error) {
        console.error('Password check middleware error:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Failed to verify password status'
        });
    }
};

/**
 * Ensures SUPPLIER users are active & APPROVED before accessing any quotation/enquiry APIs.
 */
const requireApprovedVendor = async (req, res, next) => {
    try {
        if (!req.user || req.user.role !== 'SUPPLIER') {
            return next();
        }

        const supplierId = Number(req.user.supplierId || 0);
        if (!supplierId) {
            return res.status(403).json({
                success: false,
                code: 'VENDOR_NOT_APPROVED',
                message: 'Vendor profile approval is required before accessing quotations'
            });
        }

        const [rows] = await db.execute(
            `SELECT s.is_active AS supplier_is_active, vp.approval_status
             FROM suppliers s
             LEFT JOIN vendor_profiles vp ON vp.supplier_id = s.supplier_id
             WHERE s.supplier_id = ?
             LIMIT 1`,
            [supplierId]
        );

        const state = rows[0];
        if (!state || !state.supplier_is_active || state.approval_status !== 'APPROVED') {
            return res.status(403).json({
                success: false,
                code: 'VENDOR_NOT_APPROVED',
                message: `Vendor profile approval is required before accessing quotations (current status: ${state?.approval_status || 'PENDING'})`
            });
        }

        return next();
    } catch (error) {
        console.error('Vendor approval middleware error:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Failed to verify vendor approval status'
        });
    }
};

module.exports = {
    authenticateToken,
    requirePasswordChanged,
    requireApprovedVendor
};