const { query } = require('../config/db')
const { isStaffRole } = require('../middleware/auth')

// GET /api/notifications — notificaciones del usuario o de admins
const getNotifications = async (req, res, next) => {
  try {
    const isAdmin = isStaffRole(req.user.role)
    const { unread_only } = req.query
    const safePage = Math.max(1, parseInt(req.query.page, 10) || 1)
    const safeLimit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20))
    const offset = (safePage - 1) * safeLimit

    const whereClause = isAdmin
      ? `WHERE (n.user_id IS NULL OR n.user_id = $1)`
      : `WHERE n.user_id = $1`

    const params = [req.user.id]
    let extra = ''
    if (unread_only === 'true') { extra = ' AND n.is_read = FALSE' }

    params.push(safeLimit, offset)

    const { rows } = await query(
      `SELECT n.* FROM notifications n
       ${whereClause}${extra}
       ORDER BY n.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    )

    const countParams = [req.user.id]
    const { rows: [{ count }] } = await query(
      `SELECT COUNT(*) FROM notifications n ${whereClause}${extra}`,
      countParams
    )

    const { rows: [{ unread }] } = await query(
      `SELECT COUNT(*) AS unread FROM notifications n
       ${whereClause} AND n.is_read = FALSE`,
      [req.user.id]
    )

    res.json({
      data: rows,
      total: parseInt(count, 10),
      unread: parseInt(unread, 10),
      page: safePage,
    })
  } catch (err) { next(err) }
}

// PATCH /api/notifications/:id/read
const markRead = async (req, res, next) => {
  try {
    const isAdmin = isStaffRole(req.user.role)
    const where = isAdmin
      ? 'WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)'
      : 'WHERE id = $1 AND user_id = $2'

    const { rows: [notif] } = await query(
      `UPDATE notifications SET is_read = TRUE
       ${where}
       RETURNING id`,
      [req.params.id, req.user.id]
    )
    if (!notif) return res.status(404).json({ error: 'Notificación no encontrada' })
    res.json({ success: true })
  } catch (err) { next(err) }
}

// PATCH /api/notifications/read-all
const markAllRead = async (req, res, next) => {
  try {
    const isAdmin = isStaffRole(req.user.role)
    const where = isAdmin
      ? `WHERE (user_id = $1 OR user_id IS NULL) AND is_read = FALSE`
      : `WHERE user_id = $1 AND is_read = FALSE`

    const { rowCount } = await query(
      `UPDATE notifications SET is_read = TRUE ${where}`,
      [req.user.id]
    )
    res.json({ updated: rowCount })
  } catch (err) { next(err) }
}

// GET /api/notifications/unread-count — para el badge en Navbar
const getUnreadCount = async (req, res, next) => {
  try {
    const isAdmin = isStaffRole(req.user.role)
    const where = isAdmin
      ? `WHERE (user_id = $1 OR user_id IS NULL) AND is_read = FALSE`
      : `WHERE user_id = $1 AND is_read = FALSE`

    const { rows: [{ count }] } = await query(
      `SELECT COUNT(*) FROM notifications ${where}`,
      [req.user.id]
    )
    res.json({ count: parseInt(count) })
  } catch (err) { next(err) }
}

module.exports = { getNotifications, markRead, markAllRead, getUnreadCount }
