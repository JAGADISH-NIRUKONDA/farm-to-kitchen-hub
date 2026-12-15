const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.get('/users', authenticateJWT, requireRole('admin'), adminController.listUsers);
router.get('/analytics', authenticateJWT, requireRole('admin'), adminController.getDashboardAnalytics);
router.post('/payouts/:orderId', authenticateJWT, requireRole('admin'), adminController.triggerOrderSplitPayout);
router.get('/farmer-payouts', authenticateJWT, requireRole('farmer', 'admin'), adminController.getFarmerPayouts);

module.exports = router;
