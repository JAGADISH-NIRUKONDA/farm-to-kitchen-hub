const express = require('express');
const driverProfileController = require('../controllers/driverProfileController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

const router = express.Router();
router.get('/profile', authenticateJWT, requireRole('driver'), driverProfileController.getProfile);
router.put('/profile', authenticateJWT, requireRole('driver'), driverProfileController.updateProfile);

module.exports = router;
