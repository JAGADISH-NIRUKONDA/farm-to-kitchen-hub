const express = require('express');
const router = express.Router();
const addressController = require('../controllers/addressController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.use(authenticateJWT, requireRole('kitchen'));

router.get('/', addressController.listAddresses);
router.post('/', addressController.createAddress);
router.put('/:id', addressController.updateAddress);
router.delete('/:id', addressController.deleteAddress);

module.exports = router;
