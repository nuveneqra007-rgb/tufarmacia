require('dotenv').config()
const express = require('express')
const helmet  = require('helmet')
const cors    = require('cors')
const morgan  = require('morgan')

const routes = require('./routes/index')
const { errorHandler, notFound } = require('./middleware/errorHandler')
const { query } = require('./config/db')

const app  = express()
const PORT = process.env.PORT || 4000

// Confianza en proxy inverso (Render, Railway, Vercel) para rate limiting e IP real
app.set('trust proxy', 1)

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET es obligatorio en producción.')
  process.exit(1)
}

const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(o => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const allowedOrigins = new Set([
  ...configuredOrigins,
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:5174',
])

// ── Seguridad ─────────────────────────────────────────────────────────────────
app.use(helmet())
app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (curl, Postman, Render/Railway health checks)
    if (!origin) return callback(null, true)
    const normalized = origin.replace(/\/+$/, '')
    if (allowedOrigins.has(normalized)) return callback(null, true)
    callback(new Error(`CORS bloqueado: ${origin}`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))

// ── Parsers ───────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// ── Logging ───────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
}

// ── Health check (con ping a la DB) ──────────────────────────────────────────
app.get('/health', async (req, res) => {
  let dbStatus = 'ok'
  try { await query('SELECT 1') }
  catch (e) { dbStatus = 'error: ' + e.message }

  res.json({
    status: dbStatus === 'ok' ? 'ok' : 'degraded',
    service: 'TuFarmacia API',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV,
    database: dbStatus,
  })
})

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api', routes)

// ── 404 + Error handler ───────────────────────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════╗
║   🏥  TuFarmacia Pro v2.0 API                ║
║   http://localhost:${PORT}                       ║
║   Env: ${(process.env.NODE_ENV || 'development').padEnd(36)}║
║                                              ║
║   Endpoints:                                 ║
║   POST /api/auth/login                       ║
║   GET  /api/products                         ║
║   POST /api/orders                           ║
║   GET  /api/orders/:id/invoice   (PDF)       ║
║   GET  /api/admin/inventory/alerts           ║
║   GET  /health                               ║
╚══════════════════════════════════════════════╝
  `)
})

module.exports = app
