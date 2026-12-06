const jwt  = require('jsonwebtoken')
const { query } = require('../config/db')

// Verifica JWT en header Authorization: Bearer <token>
const authenticate = async (req, res, next) => {
  // Soportar token via header (API) o query param (descarga directa de PDF en browser)
  const authHeader = req.headers.authorization
  const queryToken = req.query.token

  if (!authHeader?.startsWith('Bearer ') && !queryToken) {
    return res.status(401).json({ error: 'Token requerido' })
  }

  const token = queryToken || authHeader.split(' ')[1]
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    // Verificar que el usuario sigue activo en la DB
    const { rows } = await query(
      'SELECT id, name, email, role FROM users WHERE id = $1 AND is_active = TRUE',
      [payload.sub]
    )
    if (!rows.length) return res.status(401).json({ error: 'Usuario no encontrado' })
    req.user = rows[0]
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') return res.status(401).json({ error: 'Token expirado' })
    return res.status(401).json({ error: 'Token inválido' })
  }
}

// Requiere rol admin
const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado: se requiere rol administrador' })
  }
  next()
}

// Permite acceso opcional (no falla si no hay token)
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) return next()
  try {
    const token = authHeader.split(' ')[1]
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const { rows } = await query(
      'SELECT id, name, email, role FROM users WHERE id = $1 AND is_active = TRUE',
      [payload.sub]
    )
    if (rows.length) req.user = rows[0]
  } catch (_) { /* silently ignore */ }
  next()
}

module.exports = { authenticate, requireAdmin, optionalAuth }
