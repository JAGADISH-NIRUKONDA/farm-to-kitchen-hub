const express = require('express');
const router = express.Router();
const produceController = require('../controllers/produceController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.get('/', produceController.listProduce);
router.get('/farmers/:id', produceController.getPublicFarmerDetails);
router.get('/mine', authenticateJWT, requireRole('farmer', 'admin'), produceController.getFarmerProduce);
router.get('/:id', produceController.getProduceDetails);
router.post('/', authenticateJWT, requireRole('farmer', 'admin'), produceController.createProduce);
router.patch('/:id', authenticateJWT, requireRole('farmer', 'admin'), produceController.updateProduce);

module.exports = router;
