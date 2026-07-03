const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Initialize PostgreSQL
require('./config/db');
const { initDatabase } = require('./config/init-db');

const app = express();

// Middleware
app.use(cors({
  origin: 'http://localhost:4200',
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/trades', require('./routes/trades'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/contact', require('./routes/contact'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'Orizon API is running (PostgreSQL)', timestamp: new Date() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Something went wrong!' });
});

const PORT = process.env.PORT || 5000;

// Initialize database tables, then start server
initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`\n  Orizon Server running on port ${PORT} (PostgreSQL)`);
      console.log(`  API: http://localhost:${PORT}/api\n`);
    });
  })
  .catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
