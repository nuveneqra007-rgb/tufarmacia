const { Pool } = require('pg')
require('dotenv').config()

const dbUrl = process.env.DATABASE_URL || ''
const needsSsl =
  process.env.NODE_ENV === 'production' ||
  process.env.DB_SSL === 'true' ||
  /supabase\.co|supabase\.com|neon\.tech|render\.com|railway\.app|sslmode=require/i.test(dbUrl)

const pool = new Pool({
  connectionString: dbUrl,
  ssl: needsSsl ? { rejectUnauthorized: false } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
})

pool.on('error', (err) => {
  console.error('[DB] Unexpected error on idle client', err)
  process.exit(-1)
})

// Helper: query con logging en dev
const query = async (text, params) => {
  const start = Date.now()
  const res = await pool.query(text, params)
  const duration = Date.now() - start
  if (process.env.NODE_ENV === 'development') {
    console.log('[DB]', { query: text.slice(0, 80), duration: `${duration}ms`, rows: res.rowCount })
  }
  return res
}

// Helper: transacción segura
const withTransaction = async (callback) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await callback(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

module.exports = { pool, query, withTransaction }
