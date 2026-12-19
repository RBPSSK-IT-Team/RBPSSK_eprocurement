const express = require('express');

const dashboardController =
  require('../controllers/dashboard.controller');

const {
  authenticateToken,
  requirePasswordChanged
} = require('../middleware/auth.middleware');

const {
  authorizeRoles
} = require('../middleware/role.middleware');

const router = express.Router();

router.get(
  '/summary',
  authenticateToken,
  requirePasswordChanged,
  authorizeRoles('PURCHASE_ADMIN', 'PURCHASE_COMMITTEE_CHAIRMAN'),
  dashboardController.getDashboardSummary
);

module.exports = router;