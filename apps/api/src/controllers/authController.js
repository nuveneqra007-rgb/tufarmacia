const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const { body, validationResult } = require('express-validator')
const { query } = require('../config/db')
const { isDemoEmail, isDemoUser } = require('../middleware/demoGuard')

// Hash ficticio precalculado para igualar tiempos de respuesta y evitar enumeración de usuarios
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEeO6q8x2r5Q5K5Z5x5Z5x5Z5x5Z5x5Z5x.'
const MAX_FAILED_ATTEMPTS = 5
const LOCK_MINUTES = 15

// ── Helpers ───────────────────────────────────────────────────────────────────
const signToken = (userId) =>
  jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: 'tufarmacia-api',
    audience: 'tufarmacia-web',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })

const userPublic = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  isDemo: isDemoUser(u),
  created_at: u.created_at,
})

const logAuthEvent = async (req, { userId = null, userName = null, userRole = null, action, description }) => {
  try {
    const ip = (req.ip || '').replace(/^::ffff:/, '') || null
    const ua = String(req.headers['user-agent'] || '').slice(0, 300)
    await query(
      `INSERT INTO audit_log (user_id, user_name, user_role, action, table_name, ip_address, user_agent, description)
       VALUES ($1, $2, $3, $4, 'users', $5::inet, $6, $7)`,
      [userId, userName, userRole, action, ip, ua, description]
    )
  } catch (_) {
    // Nunca interrumpir flujo auth por un fallo de logging de auditoría
  }
}

// ── Validaciones ──────────────────────────────────────────────────────────────
const registerValidations = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Nombre entre 2 y 100 caracteres'),
  body('email').isEmail().isLength({ max: 254 }).normalizeEmail().withMessage('Email inválido'),
  body('password')
    .isLength({ min: 8, max: 72 }).withMessage('Contraseña entre 8 y 72 caracteres')
    .matches(/[A-Za-z]/).withMessage('La contraseña debe incluir al menos una letra')
    .matches(/\d/).withMessage('La contraseña debe incluir al menos un número'),
]

const loginValidations = [
  body('email').isEmail().isLength({ max: 254 }).normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 72 }),
]

// ── Controladores ─────────────────────────────────────────────────────────────

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg })
    }

    const { name, email, password } = req.body
    const passwordHash = await bcrypt.hash(password, 12)

    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash]
    )
    const user  = rows[0]
    const token = signToken(user.id)

    await logAuthEvent(req, {
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      action: 'LOGIN',
      description: 'Registro y primer inicio de sesión',
    })

    res.status(201).json({ token, user: userPublic(user) })
  } catch (err) {
    next(err)
  }
}

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Datos inválidos' })
    }

    const { email, password } = req.body
    const { rows } = await query(
      `SELECT id, name, email, role, password_hash, is_active,
              failed_attempts, locked_until, created_at
       FROM users WHERE email = $1`,
      [email]
    )

    if (!rows.length) {
      // Protección contra enumeración por tiempo (timing attack)
      await bcrypt.compare(password, DUMMY_HASH)
      await logAuthEvent(req, { action: 'ACCESS_DENIED', description: 'Intento de acceso con email no registrado' })
      return res.status(401).json({ error: 'Credenciales incorrectas' })
    }
    const user = rows[0]
    const demoAccount = isDemoEmail(user.email)

    // Bloqueo temporal por fuerza bruta en cuentas reales (cuentas demo usan rate-limit por IP para evitar DoS a evaluadores)
    if (!demoAccount && user.locked_until && new Date(user.locked_until) > new Date()) {
      const minsLeft = Math.max(1, Math.ceil((new Date(user.locked_until) - Date.now()) / 60000))
      return res.status(423).json({
        error: `Cuenta bloqueada temporalmente por seguridad. Intenta nuevamente en ${minsLeft} min.`,
      })
    }

    // Verificar contraseña ANTES de revisar is_active para evitar enumeración de cuentas suspendidas
    const match = await bcrypt.compare(password, user.password_hash)
    if (!match) {
      if (!demoAccount) {
        const nextAttempts = Number(user.failed_attempts || 0) + 1
        const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS
        await query(
          `UPDATE users
           SET failed_attempts = $1,
               locked_until = CASE WHEN $2 THEN NOW() + ($3 || ' minutes')::INTERVAL ELSE locked_until END
           WHERE id = $4`,
          [nextAttempts, shouldLock, String(LOCK_MINUTES), user.id]
        )
      }
      await logAuthEvent(req, {
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        action: 'ACCESS_DENIED',
        description: 'Contraseña incorrecta',
      })
      return res.status(401).json({ error: 'Credenciales incorrectas' })
    }

    if (!user.is_active) {
      await logAuthEvent(req, {
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        action: 'ACCESS_DENIED',
        description: 'Intento de acceso a cuenta suspendida',
      })
      return res.status(403).json({ error: 'Cuenta suspendida. Contacte soporte.' })
    }

    await query(
      `UPDATE users
       SET failed_attempts = 0,
           locked_until = NULL,
           last_login_at = NOW(),
           login_count = COALESCE(login_count, 0) + 1
       WHERE id = $1`,
      [user.id]
    )

    await logAuthEvent(req, {
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      action: 'LOGIN',
      description: demoAccount ? 'Inicio de sesión en entorno demo controlado' : 'Inicio de sesión verificado',
    })

    const token = signToken(user.id)
    res.json({ token, user: userPublic(user) })
  } catch (err) {
    next(err)
  }
}

// GET /api/auth/me  (requiere token)
const me = async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, email, role, phone, address, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    )
    if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json({ ...rows[0], isDemo: isDemoUser(rows[0]) })
  } catch (err) {
    next(err)
  }
}

// PATCH /api/auth/me  — actualizar perfil
const updateMe = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim().slice(0, 100) : null
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim().slice(0, 25) : null
    const address = typeof req.body.address === 'string' ? req.body.address.trim().slice(0, 300) : null
    const { rows } = await query(
      `UPDATE users
       SET name    = COALESCE($1, name),
           phone   = COALESCE($2, phone),
           address = COALESCE($3, address)
       WHERE id = $4
       RETURNING id, name, email, role, phone, address, created_at`,
      [name || null, phone || null, address || null, req.user.id]
    )
    res.json({ ...rows[0], isDemo: isDemoUser(rows[0]) })
  } catch (err) {
    next(err)
  }
}

// PATCH /api/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8 ||
      newPassword.length > 72 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      return res.status(400).json({ error: 'Nueva contraseña debe tener entre 8 y 72 caracteres con letras y números' })
    }

    const { rows } = await query(
      'SELECT password_hash FROM users WHERE id = $1', [req.user.id]
    )
    const match = await bcrypt.compare(currentPassword, rows[0].password_hash)
    if (!match) return res.status(400).json({ error: 'Contraseña actual incorrecta' })

    const newHash = await bcrypt.hash(newPassword, 12)
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id])
    res.json({ message: 'Contraseña actualizada correctamente' })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  register, login, me, updateMe, changePassword,
  registerValidations, loginValidations,
}
