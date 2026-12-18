const { query } = require('../config/db')
const { isDemoUser, isDemoEmail, maskEmail, maskPhone, maskName } = require('../middleware/demoGuard')

// ── GET /api/admin/users ──────────────────────────────────────────────────────
const getUsers = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').slice(0, 120)
    const safePage = Math.max(1, parseInt(req.query.page, 10) || 1)
    const safeLimit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20))
    const offset = (safePage - 1) * safeLimit

    const params = []
    let where = `WHERE u.role = 'user'`

    if (search) {
      params.push(`%${search}%`)
      where += ` AND (u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`
    }

    params.push(safeLimit, offset)

    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.role, u.is_active, u.phone, u.created_at,
              COUNT(o.id) AS total_orders,
              COALESCE(SUM(o.total) FILTER (WHERE o.status != 'Cancelado'), 0) AS total_spent
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       ${where}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    )

    const countParams = search ? [`%${search}%`] : []
    const { rows: [{ count }] } = await query(
      `SELECT COUNT(*) FROM users u ${where}`, countParams
    )

    // Protección PII automática cuando el observador usa la cuenta demo admin
    const demoViewer = isDemoUser(req.user)
    const safeRows = demoViewer
      ? rows.map(u => (isDemoEmail(u.email)
        ? u
        : { ...u, name: maskName(u.name), email: maskEmail(u.email), phone: maskPhone(u.phone) }))
      : rows

    res.json({ data: safeRows, total: parseInt(count, 10), page: safePage })
  } catch (err) {
    next(err)
  }
}

const ROLE_RANK = {
  user: 1,
  empleado: 2,
  farmaceutico: 3,
  admin: 4,
  super_admin: 5,
}

// ── PATCH /api/admin/users/:id/toggle ────────────────────────────────────────
const toggleUserStatus = async (req, res, next) => {
  try {
    const actorRank = ROLE_RANK[req.user?.role] || 0
    if (actorRank < ROLE_RANK.admin) {
      return res.status(403).json({
        error: 'Acceso denegado: solo administradores pueden suspender o reactivar cuentas',
      })
    }
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'No puedes suspender tu propia cuenta' })
    }

    const { rows: [target] } = await query(
      'SELECT id, role FROM users WHERE id = $1',
      [req.params.id]
    )
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado' })

    const targetRank = ROLE_RANK[target.role] || 0
    if (targetRank >= actorRank) {
      return res.status(403).json({
        error: 'No tienes privilegios para modificar una cuenta de rol igual o superior',
      })
    }

    const { rows: [user] } = await query(
      `UPDATE users SET is_active = NOT is_active WHERE id = $1
       RETURNING id, name, email, is_active`,
      [req.params.id]
    )
    res.json(user)
  } catch (err) {
    next(err)
  }
}

module.exports = { getUsers, toggleUserStatus }
