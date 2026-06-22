const express = require('express');
const router = express.Router();
const { getTenants, createTenant, resetAdminPassword } = require('../controllers/tenantController');
const { authenticateToken, authorizeRole } = require('../middlewares/authMiddleware');

router.use(authenticateToken);
router.use(authorizeRole(['superadmin']));

router.get('/', getTenants);
router.post('/', createTenant);
router.patch('/:tenantId/reset-password', resetAdminPassword);


module.exports = router;
