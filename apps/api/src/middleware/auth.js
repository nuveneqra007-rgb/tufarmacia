const jwt  = require('jsonwebtoken')
const { query } = require('../config/db')
const { isDemoUser } = require('./demoGuard')

const STAFF_ADMIN_ROLES = new Set(['super_admin', 'admin', 'farmaceutico', 'empleado'])
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const JWT_VERIFY_OPTIONS = {
  algorithms: ['HS256'],
  issuer: 'tufarmacia-api',
  audience: 'tufarmacia-web',
}

const isStaffRole = (role) => STAFF_ADMIN_ROLES.has(role)

// Verifica JWT en header Authorization: Bearer <token>
// Solo admite query ?token= en descargas directas de factura PDF (/invoice)
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization
  const allowQueryToken = req.path.includes('/invoice')
  const queryToken = allowQueryToken ? req.query.token : null

  if (!authHeader?.startsWith('Bearer ') && !queryToken) {
    return res.status(401).json({ error: 'Token requerido' })
  }

  const token = queryToken || authHeader.split(' ')[1]
  try {
    let payload
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, JWT_VERIFY_OPTIONS)
    } catch (verifyErr) {
      // Compatibilidad temporal con tokens legados firmados con HS256 antes de iss/aud
      if (verifyErr.name === 'JsonWebTokenError' && /issuer|audience/i.test(verifyErr.message)) {
        payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
      } else {
        throw verifyErr
      }
    }

    if (!payload?.sub || !UUID_RE.test(String(payload.sub))) {
      return res.status(401).json({ error: 'Token inválido' })
    }

    const { rows } = await query(
      'SELECT id, name, email, role FROM users WHERE id = $1 AND is_active = TRUE',
      [payload.sub]
    )
    if (!rows.length) return res.status(401).json({ error: 'Usuario no encontrado' })
    req.user = { ...rows[0], isDemo: isDemoUser(rows[0]) }
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') return res.status(401).json({ error: 'Token expirado' })
    return res.status(401).json({ error: 'Token inválido' })
  }
}

// Requiere rol de personal / administración
const requireAdmin = (req, res, next) => {
  if (!isStaffRole(req.user?.role)) {
    return res.status(403).json({ error: 'Acceso denegado: se requiere rol de personal autorizado' })
  }
  next()
}

// Valida parámetros UUID antes de tocar PostgreSQL (evita errores 22P02)
const validateUuidParam = (paramName = 'id') => (req, res, next) => {
  const value = req.params?.[paramName]
  if (!value || !UUID_RE.test(String(value))) {
    return res.status(400).json({ error: `Identificador inválido (${paramName})` })
  }
  next()
}

// Permite acceso opcional (no falla si no hay token)
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) return next()
  try {
    const token = authHeader.split(' ')[1]
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    if (payload?.sub && UUID_RE.test(String(payload.sub))) {
      const { rows } = await query(
        'SELECT id, name, email, role FROM users WHERE id = $1 AND is_active = TRUE',
        [payload.sub]
      )
      if (rows.length) req.user = { ...rows[0], isDemo: isDemoUser(rows[0]) }
    }
  } catch (_) { /* silently ignore */ }
  next()
}

module.exports = {
  authenticate,
  requireAdmin,
  optionalAuth,
  validateUuidParam,
  isStaffRole,
  UUID_RE,
}
