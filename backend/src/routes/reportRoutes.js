const express = require('express');
const router  = express.Router();
const { getCollectionReport } = require('../controllers/reportController');
const { authenticateToken } = require('../middlewares/authMiddleware');

router.use(authenticateToken);

// GET /api/reports/collection?date_type=today|specific|range&date_from=&date_to=&date_on=&tenant_id=
router.get('/collection', getCollectionReport);

module.exports = router;
