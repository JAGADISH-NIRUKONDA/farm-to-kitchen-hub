const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.get('/users', authenticateJWT, requireRole('admin'), adminController.listUsers);
router.patch('/users/:userId/verification', authenticateJWT, requireRole('admin'), adminController.updateUserVerification);
router.patch('/orders/:orderId/driver', authenticateJWT, requireRole('admin'), adminController.assignOrderDriver);
router.get('/drivers/available', authenticateJWT, requireRole('admin'), adminController.listAvailableDrivers);
router.get('/drivers/pending', authenticateJWT, requireRole('admin'), adminController.listPendingDrivers);
router.patch('/drivers/:driverId/verification', authenticateJWT, requireRole('admin'), adminController.updateDriverVerification);
router.get('/analytics', authenticateJWT, requireRole('admin'), adminController.getDashboardAnalytics);
router.post('/payouts/:orderId', authenticateJWT, requireRole('admin'), adminController.triggerOrderSplitPayout);
router.get('/farmer-payouts', authenticateJWT, requireRole('farmer', 'admin'), adminController.getFarmerPayouts);

module.exports = router;
