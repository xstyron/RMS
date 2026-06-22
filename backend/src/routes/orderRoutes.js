const express = require('express');
const router = express.Router();
const { createOrder, payOrder, updateKotStatus, getOpenOrders, getOrderById, getRecentOrders, getDashboardStats, getOrdersByTable, getCombinedBill, checkOrderStatus } = require('../controllers/orderController');
const { authenticateToken } = require('../middlewares/authMiddleware');

router.use(authenticateToken);

router.post('/', createOrder);
router.get('/', getRecentOrders);
router.get('/open', getOpenOrders);
router.get('/dashboard-stats', getDashboardStats);
router.post('/combined-bill', getCombinedBill);
router.get('/by-table/:tableId', getOrdersByTable);
router.get('/:id/status', checkOrderStatus);
router.get('/:id', getOrderById);
router.put('/:id/pay', payOrder);
router.put('/items/:itemId/kot', updateKotStatus);

module.exports = router;
