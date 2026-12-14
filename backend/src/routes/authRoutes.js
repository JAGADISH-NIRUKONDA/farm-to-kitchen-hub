const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.post('/register', authController.register);
router.post('/register-kitchen', authController.registerKitchen);
router.post('/login', authController.login);
router.post('/login-kitchen', authController.loginKitchen);
router.post('/logout', authController.logout);
router.get('/me', authenticateJWT, authController.getMe);
router.get('/kitchen/profile', authenticateJWT, requireRole('kitchen'), authController.getKitchenProfile);
router.put('/kitchen/profile', authenticateJWT, requireRole('kitchen'), authController.updateKitchenProfile);
router.get('/kitchen/dashboard', authenticateJWT, requireRole('kitchen'), authController.getKitchenDashboard);
router.get('/kitchen/analytics', authenticateJWT, requireRole('kitchen'), authController.getKitchenAnalytics);

module.exports = router;
