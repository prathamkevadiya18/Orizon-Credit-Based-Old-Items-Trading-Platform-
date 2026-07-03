const fs = require('fs');
const path = require('path');
const { pool } = require('./db');
const { seedAdmin } = require('./seed-admin');

async function initDatabase() {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');
    await pool.query(schema);
    console.log('📦 Database tables initialized');
    
    // Seed admin user
    await seedAdmin();
  } catch (error) {
    console.error('❌ Database initialization error:', error.message);
    throw error;
  }
}

module.exports = { initDatabase };
