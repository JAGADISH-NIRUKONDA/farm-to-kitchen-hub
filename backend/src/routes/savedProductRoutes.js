const express = require('express');
const router = express.Router();
const savedProductController = require('../controllers/savedProductController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.use(authenticateJWT, requireRole('kitchen'));

router.get('/', savedProductController.listSavedProducts);
router.post('/', savedProductController.saveProduct);
router.delete('/:produceId', savedProductController.unsaveProduct);

module.exports = router;
