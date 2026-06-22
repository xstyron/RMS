const express = require('express');
const router = express.Router();
const { login, getMe, seedDatabase } = require('../controllers/authController');
const { authenticateToken } = require('../middlewares/authMiddleware');

router.post('/login', login);
router.get('/me', authenticateToken, getMe);
router.post('/seed', seedDatabase);

module.exports = router;
