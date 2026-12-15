const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { requireVerifiedDriver } = require('../middleware/verifiedDriver');

router.get('/', authenticateJWT, requireVerifiedDriver, orderController.listOrders);
router.post('/', authenticateJWT, requireRole('kitchen', 'admin'), orderController.createOrder);
router.patch('/:id/status', authenticateJWT, requireRole('admin', 'driver'), requireVerifiedDriver, orderController.updateOrderStatus);
router.patch('/:id/farmer-ready', authenticateJWT, requireRole('farmer', 'admin'), orderController.markFarmerReady);

module.exports = router;
