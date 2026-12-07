const express = require('express');
const router = express.Router();
const deliveryController = require('../controllers/deliveryController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.get('/', authenticateJWT, requireRole('driver', 'admin'), deliveryController.listDriverDeliveries);
router.patch('/:orderId/pickup', authenticateJWT, requireRole('driver', 'admin'), deliveryController.verifyPickup);
router.patch('/:orderId/dropoff', authenticateJWT, requireRole('driver', 'admin'), deliveryController.verifyDropoff);

module.exports = router;
