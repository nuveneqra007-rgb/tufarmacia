const { query } = require('../config/db')
const { generateInvoicePDF } = require('../services/pdfService')
const { isStaffRole } = require('../middleware/auth')
const { isDemoUser, isDemoEmail } = require('../middleware/demoGuard')

// GET /api/orders/:id/invoice — descarga la factura PDF de un pedido
const downloadInvoice = async (req, res, next) => {
  try {
    const { id } = req.params

    // Obtener pedido completo con usuario
    const { rows: [order] } = await query(
      `SELECT o.*,
              u.name  AS user_name,
              u.email AS user_email,
              u.phone AS user_phone,
              pay.method AS payment_method,
              pay.status AS payment_status
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN payments pay ON pay.order_id = o.id
       WHERE o.id = $1`,
      [id]
    )

    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' })

    // Solo el dueño o personal autorizado puede descargar la factura
    if (order.user_id !== req.user.id && !isStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Sin acceso a este pedido' })
    }

    // Protección PII: demo-admin no puede descargar facturas PDF de clientes reales
    if (isDemoUser(req.user) && !isDemoEmail(order.user_email)) {
      return res.status(403).json({
        code: 'DEMO_SANDBOX_PROTECTED',
        error: 'Entorno demo controlado: las facturas de usuarios reales están protegidas.',
      })
    }

    // Obtener items del pedido
    const { rows: items } = await query(
      `SELECT oi.*, p.emoji FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1
       ORDER BY oi.created_at ASC`,
      [id]
    )

    const orderData = { ...order, items }

    // Generar PDF
    const pdfBuffer = await generateInvoicePDF(orderData)

    const orderNum = order.order_number || id.slice(0, 8).toUpperCase()
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="Factura_TuFarmacia_${orderNum}.pdf"`)
    res.setHeader('Content-Length', pdfBuffer.length)
    res.send(pdfBuffer)
  } catch (err) {
    next(err)
  }
}

// GET /api/orders/:id/invoice/preview — vista previa inline (para abrir en tab)
const previewInvoice = async (req, res, next) => {
  try {
    const { id } = req.params

    const { rows: [order] } = await query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
              pay.method AS payment_method
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN payments pay ON pay.order_id = o.id
       WHERE o.id = $1`,
      [id]
    )
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' })
    if (order.user_id !== req.user.id && !isStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Sin acceso' })
    }
    if (isDemoUser(req.user) && !isDemoEmail(order.user_email)) {
      return res.status(403).json({
        code: 'DEMO_SANDBOX_PROTECTED',
        error: 'Entorno demo controlado: las facturas de usuarios reales están protegidas.',
      })
    }

    const { rows: items } = await query(
      `SELECT oi.*, p.emoji FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1`,
      [id]
    )

    const pdfBuffer = await generateInvoicePDF({ ...order, items })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', 'inline')
    res.send(pdfBuffer)
  } catch (err) {
    next(err)
  }
}

module.exports = { downloadInvoice, previewInvoice }
