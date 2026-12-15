const express = require('express');
const router = express.Router();
const deliveryController = require('../controllers/deliveryController');
const assignmentController = require('../controllers/deliveryAssignmentController');
const pickupStatusController = require('../controllers/pickupStatusController');
const deliveryStatusController = require('../controllers/deliveryStatusController');
const deliveryTrackingController = require('../controllers/deliveryTrackingController');
const deliveryProofController = require('../controllers/deliveryProofController');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { requireVerifiedDriver } = require('../middleware/verifiedDriver');

router.get('/available', authenticateJWT, requireRole('admin'), assignmentController.listAvailable);
router.post('/assign', authenticateJWT, requireRole('admin'), assignmentController.assignDelivery);
router.get('/assigned', authenticateJWT, requireRole('driver'), requireVerifiedDriver, assignmentController.listAssigned);
router.get('/:deliveryId/pickup', authenticateJWT, requireRole('driver', 'admin'), requireVerifiedDriver, pickupStatusController.getPickupStatus);
router.get('/:deliveryId/status', authenticateJWT, requireRole('driver', 'admin'), requireVerifiedDriver, deliveryStatusController.getDeliveryStatus);
router.get('/:deliveryId/tracking', authenticateJWT, requireRole('kitchen', 'driver', 'admin'), requireVerifiedDriver, deliveryTrackingController.getTracking);
router.post('/:deliveryId/proof-of-delivery', authenticateJWT, requireRole('driver'), requireVerifiedDriver, deliveryProofController.submitProof);
router.get('/:deliveryId/proof-of-delivery', authenticateJWT, requireRole('kitchen', 'driver', 'admin'), requireVerifiedDriver, deliveryProofController.getProof);
router.patch('/:deliveryId/status', authenticateJWT, requireRole('driver'), requireVerifiedDriver, deliveryStatusController.updateDeliveryStatus);
router.get('/', authenticateJWT, requireRole('driver', 'admin'), requireVerifiedDriver, deliveryController.listDriverDeliveries);
router.patch('/:deliveryId/pickup', authenticateJWT, requireRole('driver'), requireVerifiedDriver, (req, res, next) => {
  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'status')) {
    return pickupStatusController.updatePickupStatus(req, res, next);
  }
  // Preserve the existing weighed-pickup request when it has no status field.
  req.params.orderId = req.params.deliveryId;
  return deliveryController.verifyPickup(req, res, next);
});
router.patch('/:orderId/dropoff', authenticateJWT, requireRole('driver'), requireVerifiedDriver, deliveryController.verifyDropoff);

router.get('/:deliveryId/locations', authenticateJWT, requireRole('driver'), requireVerifiedDriver, deliveryController.getLocations);
module.exports = router;
