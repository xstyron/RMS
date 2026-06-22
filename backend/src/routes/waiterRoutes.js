const express = require('express');
const router = express.Router();
const { getWaiters, createWaiter, updateWaiter, deleteWaiter } = require('../controllers/waiterController');
const { authenticateToken } = require('../middlewares/authMiddleware');

router.use(authenticateToken);

router.get('/', getWaiters);
router.post('/', createWaiter);
router.put('/:id', updateWaiter);
router.delete('/:id', deleteWaiter);

module.exports = router;
