const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth',    require('./routes/authRoutes'));
app.use('/api/tenants', require('./routes/tenantRoutes'));
app.use('/api/menu',    require('./routes/menuRoutes'));
app.use('/api/tables',  require('./routes/tableRoutes'));
app.use('/api/waiters', require('./routes/waiterRoutes'));
app.use('/api/orders',  require('./routes/orderRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));

// Basic health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'POS Backend is running' });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
