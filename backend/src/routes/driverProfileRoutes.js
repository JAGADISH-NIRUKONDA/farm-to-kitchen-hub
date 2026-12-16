const express = require('express');
const driverProfileController = require('../controllers/driverProfileController');
const driverAvailabilityController = require('../controllers/driverAvailabilityController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

const router = express.Router();
router.get('/profile', authenticateJWT, requireRole('driver'), driverProfileController.getProfile);
router.put('/profile', authenticateJWT, requireRole('driver'), driverProfileController.updateProfile);
router.get('/availability', authenticateJWT, requireRole('driver'), driverAvailabilityController.getAvailability);
router.patch('/availability', authenticateJWT, requireRole('driver'), driverAvailabilityController.updateAvailability);

module.exports = router;
