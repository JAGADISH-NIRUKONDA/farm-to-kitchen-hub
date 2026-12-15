const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const db = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const getApiTimestamp = require('./utils/apiTimestamp');
const sendApiError = require('./middleware/apiErrorResponse');

const authRoutes = require('./routes/authRoutes');
const produceRoutes = require('./routes/produceRoutes');
const orderRoutes = require('./routes/orderRoutes');
const recurringOrderRoutes = require('./routes/recurringOrderRoutes');
const savedProductRoutes = require('./routes/savedProductRoutes');
const recentlyViewedRoutes = require('./routes/recentlyViewedRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const addressRoutes = require('./routes/addressRoutes');
const deliveryRoutes = require('./routes/deliveryRoutes');
const adminRoutes = require('./routes/adminRoutes');
const cartRoutes = require('./routes/cartRoutes');
const driverProfileRoutes = require('./routes/driverProfileRoutes');
const driverRoutes = require('./routes/driverRoutes');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

app.get('/api/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', timestamp: getApiTimestamp() });
  } catch (err) {
    console.error('[Health Check Error]', err);
    return sendApiError(res, 503, 'Database is unavailable.', { code: 'DATABASE_UNAVAILABLE' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/produce', produceRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/recurring-orders', recurringOrderRoutes);
app.use('/api/saved-products', savedProductRoutes);
app.use('/api/recently-viewed', recentlyViewedRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/drivers', driverProfileRoutes);
app.use('/api/drivers', driverRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`Farm-to-Kitchen API running on http://localhost:${env.port}`);
  });
}

module.exports = app;
