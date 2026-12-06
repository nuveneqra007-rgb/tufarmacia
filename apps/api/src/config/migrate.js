const fs   = require('fs')
const path = require('path')
const { pool } = require('./db')
require('dotenv').config()

async function migrate() {
  console.log('[MIGRATE] Connecting to database...')
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8')
  try {
    await pool.query(sql)
    console.log('[MIGRATE] ✅ Schema applied successfully')
  } catch (err) {
    console.error('[MIGRATE] ❌ Error:', err.message)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

migrate()
