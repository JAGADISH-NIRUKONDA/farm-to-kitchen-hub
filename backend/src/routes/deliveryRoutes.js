const express = require('express');
const router = express.Router();
const deliveryController = require('../controllers/deliveryController');
const assignmentController = require('../controllers/deliveryAssignmentController');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { requireVerifiedDriver } = require('../middleware/verifiedDriver');

router.get('/available', authenticateJWT, requireRole('admin'), assignmentController.listAvailable);
router.post('/assign', authenticateJWT, requireRole('admin'), assignmentController.assignDelivery);
router.get('/assigned', authenticateJWT, requireRole('driver'), requireVerifiedDriver, assignmentController.listAssigned);
router.get('/', authenticateJWT, requireRole('driver', 'admin'), requireVerifiedDriver, deliveryController.listDriverDeliveries);
router.patch('/:orderId/pickup', authenticateJWT, requireRole('driver', 'admin'), requireVerifiedDriver, deliveryController.verifyPickup);
router.patch('/:orderId/dropoff', authenticateJWT, requireRole('driver', 'admin'), requireVerifiedDriver, deliveryController.verifyDropoff);

module.exports = router;
