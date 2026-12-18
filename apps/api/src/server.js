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

// Ocultar firma de Express y confiar en el primer proxy inverso (Render / Railway / Cloudflare)
app.disable('x-powered-by')
app.set('trust proxy', 1)

if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('[FATAL] JWT_SECRET es obligatorio y debe tener al menos 32 caracteres en producción.')
    process.exit(1)
  }
}

const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(o => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const allowedOrigins = new Set([
  ...configuredOrigins,
  'https://tufarmacia.devs.surf',
  'https://tufarmacia-01.vercel.app',
  ...(process.env.NODE_ENV !== 'production'
    ? ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:5174']
    : []),
])

// ── Seguridad HTTP (Helmet estricto) ─────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
    },
  },
  hsts: {
    maxAge: 63072000,
    includeSubDomains: true,
    preload: true,
  },
  frameguard: { action: 'deny' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}))

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
  next()
})

app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (health checks de Render/Railway, curl, Postman)
    if (!origin) return callback(null, true)
    const normalized = origin.replace(/\/+$/, '')
    if (allowedOrigins.has(normalized)) return callback(null, true)
    const err = new Error('Origen no autorizado por política CORS')
    err.status = 403
    return callback(err)
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
}))

// ── Parsers con límite estricto anti-DoS ─────────────────────────────────────
app.use(express.json({ limit: '256kb' }))
app.use(express.urlencoded({ extended: true, limit: '256kb' }))

// ── Logging ───────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
}

// ── Health check (sin filtrar detalles internos de error SQL en producción) ──
app.get('/health', async (req, res) => {
  let dbStatus = 'ok'
  try {
    await query('SELECT 1')
  } catch (e) {
    dbStatus = process.env.NODE_ENV === 'production' ? 'degraded' : `error: ${e.message}`
  }

  const healthy = dbStatus === 'ok'
  if (process.env.NODE_ENV === 'production') {
    return res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded' })
  }
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    service: 'TuFarmacia API',
    version: '2.1.0',
    timestamp: new Date().toISOString(),
    database: dbStatus,
  })
})

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api', routes)

// ── 404 + Error handler ───────────────────────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

// ── Start ─────────────────────────────────────────────────────────────────────
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`[TuFarmacia API] v2.1.0 listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`)
  })
}

module.exports = app
