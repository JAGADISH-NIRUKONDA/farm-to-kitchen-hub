const express = require('express');
const router = express.Router();
const recentlyViewedController = require('../controllers/recentlyViewedController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.use(authenticateJWT, requireRole('kitchen'));

router.get('/', recentlyViewedController.listRecentlyViewed);
router.post('/', recentlyViewedController.trackRecentlyViewed);
router.delete('/', recentlyViewedController.clearRecentlyViewed);

module.exports = router;
