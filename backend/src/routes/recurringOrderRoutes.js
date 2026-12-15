const express = require('express');
const router = express.Router();
const recurringOrderController = require('../controllers/recurringOrderController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.use(authenticateJWT, requireRole('kitchen'));

router.get('/', recurringOrderController.listRecurringOrders);
router.post('/', recurringOrderController.createRecurringOrder);
router.patch('/:id/status', recurringOrderController.updateRecurringStatus);

module.exports = router;
