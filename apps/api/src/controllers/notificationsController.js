const { query } = require('../config/db')

// GET /api/notifications — notificaciones del usuario o de admins
const getNotifications = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin'
    const { page = 1, limit = 20, unread_only } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)

    // Admins ven notificaciones globales (user_id IS NULL) + las suyas
    // Usuarios ven solo las suyas
    const whereClause = isAdmin
      ? `WHERE (n.user_id IS NULL OR n.user_id = $1)`
      : `WHERE n.user_id = $1`

    const params = [req.user.id]
    let extra = ''
    if (unread_only === 'true') { extra = ' AND n.is_read = FALSE' }

    params.push(parseInt(limit), offset)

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
      total: parseInt(count),
      unread: parseInt(unread),
      page: parseInt(page),
    })
  } catch (err) { next(err) }
}

// PATCH /api/notifications/:id/read
const markRead = async (req, res, next) => {
  try {
    const { rows: [notif] } = await query(
      `UPDATE notifications SET is_read = TRUE
       WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)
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
    const isAdmin = req.user.role === 'admin'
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
    const isAdmin = req.user.role === 'admin'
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
