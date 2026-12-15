const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.use(authenticateJWT, requireRole('kitchen'));

router.get('/', cartController.getCart);
router.post('/', cartController.addToCart);
router.patch('/:produceId', cartController.updateCartItem);
router.delete('/:produceId', cartController.removeCartItem);
router.delete('/', cartController.clearCart);

module.exports = router;
