const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { requireVerifiedDriver } = require('../middleware/verifiedDriver');

router.get('/', authenticateJWT, requireVerifiedDriver, orderController.listOrders);
router.get('/history', authenticateJWT, requireRole('kitchen'), orderController.getKitchenOrderHistory);
router.get('/:id', authenticateJWT, requireRole('kitchen'), orderController.getKitchenOrderDetails);
router.get('/:id/invoice', authenticateJWT, requireRole('kitchen'), orderController.getOrderInvoice);
router.post('/:id/reorder', authenticateJWT, requireRole('kitchen'), orderController.reorderPreviousOrder);
router.post('/', authenticateJWT, requireRole('kitchen', 'admin'), orderController.createOrder);
router.post('/from-cart', authenticateJWT, requireRole('kitchen'), orderController.createOrderFromCart);
router.patch('/:id/status', authenticateJWT, requireRole('admin', 'driver'), requireVerifiedDriver, orderController.updateOrderStatus);
router.patch('/:id/farmer-ready', authenticateJWT, requireRole('farmer', 'admin'), orderController.markFarmerReady);

module.exports = router;
