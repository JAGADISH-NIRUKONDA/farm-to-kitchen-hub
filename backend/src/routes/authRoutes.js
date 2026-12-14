const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateJWT } = require('../middleware/auth');

router.post('/register', authController.register);
router.post('/register-kitchen', authController.registerKitchen);
router.post('/login', authController.login);
router.post('/login-kitchen', authController.loginKitchen);
router.post('/logout', authController.logout);
router.get('/me', authenticateJWT, authController.getMe);

module.exports = router;
