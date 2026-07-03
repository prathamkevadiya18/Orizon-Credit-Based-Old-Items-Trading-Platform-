const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Test connection on startup
pool.query('SELECT NOW()')
  .then(() => console.log('🐘 PostgreSQL Connected'))
  .catch(err => {
    console.error('❌ PostgreSQL Connection Error:', err.message);
    process.exit(1);
  });

module.exports = { pool };
