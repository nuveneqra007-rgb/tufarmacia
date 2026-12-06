const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const { body, validationResult } = require('express-validator')
const { query } = require('../config/db')

// ── Helpers ───────────────────────────────────────────────────────────────────
const signToken = (userId) =>
  jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })

const userPublic = (u) => ({
  id: u.id, name: u.name, email: u.email,
  role: u.role, created_at: u.created_at,
})

// ── Validaciones ──────────────────────────────────────────────────────────────
const registerValidations = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Nombre entre 2 y 100 caracteres'),
  body('email').isEmail().normalizeEmail().withMessage('Email inválido'),
  body('password').isLength({ min: 6 }).withMessage('Contraseña mínimo 6 caracteres'),
]

const loginValidations = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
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
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash]
    )
    const user  = rows[0]
    const token = signToken(user.id)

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
      `SELECT id, name, email, role, password_hash, is_active, created_at
       FROM users WHERE email = $1`,
      [email]
    )

    if (!rows.length) {
      return res.status(401).json({ error: 'Credenciales incorrectas' })
    }
    const user = rows[0]

    if (!user.is_active) {
      return res.status(403).json({ error: 'Cuenta suspendida. Contacte soporte.' })
    }

    const match = await bcrypt.compare(password, user.password_hash)
    if (!match) {
      return res.status(401).json({ error: 'Credenciales incorrectas' })
    }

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
    res.json(rows[0])
  } catch (err) {
    next(err)
  }
}

// PATCH /api/auth/me  — actualizar perfil
const updateMe = async (req, res, next) => {
  try {
    const { name, phone, address } = req.body
    const { rows } = await query(
      `UPDATE users
       SET name    = COALESCE($1, name),
           phone   = COALESCE($2, phone),
           address = COALESCE($3, address)
       WHERE id = $4
       RETURNING id, name, email, role, phone, address, created_at`,
      [name || null, phone || null, address || null, req.user.id]
    )
    res.json(rows[0])
  } catch (err) {
    next(err)
  }
}

// PATCH /api/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Nueva contraseña mínimo 6 caracteres' })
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
