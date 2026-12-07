const { query, withTransaction } = require('../config/db')
const { recordMovement } = require('./inventoryController')

const TAX_RATE = 0.18 // ITBIS República Dominicana

// Genera número de orden legible: TF-20240315-XXXX
const generateOrderNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const rand = Math.floor(Math.random() * 9000) + 1000
  return `TF-${date}-${rand}`
}

// ── POST /api/orders ──────────────────────────────────────────────────────────
const createOrder = async (req, res, next) => {
  try {
    const {
      items,           // [{ productId, quantity }]
      address,         // { name, phone, address, city, sector }
      paymentMethod,   // 'card' | 'cash' | 'transfer'
      notes,
    } = req.body

    if (!items?.length) {
      return res.status(400).json({ error: 'El carrito está vacío' })
    }
    if (!address?.address || !address?.city) {
      return res.status(400).json({ error: 'Dirección de entrega requerida' })
    }

    const order = await withTransaction(async (client) => {
      // 1. Obtener productos y verificar stock
      const productIds = items.map(i => i.productId)
      const { rows: products } = await client.query(
        `SELECT id, name, sku, price, stock, requires_prescription
         FROM products WHERE id = ANY($1) AND is_active = TRUE`,
        [productIds]
      )

      if (products.length !== productIds.length) {
        throw Object.assign(new Error('Uno o más productos no disponibles'), { status: 400 })
      }

      const productMap = Object.fromEntries(products.map(p => [p.id, p]))
      let subtotal = 0
      const lineItems = []

      for (const item of items) {
        const product = productMap[item.productId]
        if (!product) {
          throw Object.assign(new Error(`Producto no encontrado`), { status: 400 })
        }
        if (product.stock < item.quantity) {
          throw Object.assign(
            new Error(`Stock insuficiente para "${product.name}". Disponible: ${product.stock}`),
            { status: 409 }
          )
        }
        const lineSubtotal = parseFloat(product.price) * item.quantity
        subtotal += lineSubtotal
        lineItems.push({ product, quantity: item.quantity, subtotal: lineSubtotal })
      }

      const taxAmount = subtotal * TAX_RATE
      const shippingAmount = subtotal >= 500 ? 0 : 150
      const total = subtotal + taxAmount + shippingAmount

      // 2. Crear la orden
      const { rows: [newOrder] } = await client.query(
        `INSERT INTO orders
           (order_number, user_id, status, subtotal, tax_amount, shipping_amount, total,
            delivery_name, delivery_phone, delivery_address, delivery_city, delivery_sector, notes)
         VALUES ($1,$2,'Pendiente',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          generateOrderNumber(), req.user.id,
          subtotal.toFixed(2), taxAmount.toFixed(2),
          shippingAmount.toFixed(2), total.toFixed(2),
          address.name, address.phone, address.address,
          address.city, address.sector || '', notes || null,
        ]
      )

      // 3. Insertar order_items y descontar stock vía inventoryController (registra movimientos + alertas)
      for (const li of lineItems) {
        await client.query(
          `INSERT INTO order_items
             (order_id, product_id, product_name, product_sku, price_at_sale, quantity, subtotal)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [newOrder.id, li.product.id, li.product.name, li.product.sku,
           li.product.price, li.quantity, li.subtotal.toFixed(2)]
        )
        // recordMovement descuenta stock, registra movimiento y genera alertas automáticamente
        await recordMovement(client, {
          productId:   li.product.id,
          type:        'sale',
          quantity:    -li.quantity,          // negativo = salida
          referenceId: newOrder.id,
          notes:       `Venta orden ${newOrder.order_number}`,
        })
      }

      // 4. Registrar pago
      await client.query(
        `INSERT INTO payments (order_id, method, status, amount)
         VALUES ($1, $2, 'pending', $3)`,
        [newOrder.id, paymentMethod || 'card', total.toFixed(2)]
      )

      return newOrder
    })

    // Responder con la orden + items
    const { rows: orderItems } = await query(
      `SELECT oi.*, p.emoji
       FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1`,
      [order.id]
    )

    res.status(201).json({ ...order, items: orderItems })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/orders  (mis pedidos) ────────────────────────────────────────────
const getMyOrders = async (req, res, next) => {
  try {
    const { rows: orders } = await query(
      `SELECT o.*, pay.method AS payment_method, pay.status AS payment_status
       FROM orders o
       LEFT JOIN payments pay ON pay.order_id = o.id
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC`,
      [req.user.id]
    )

    // Cargar items de cada orden
    const ordersWithItems = await Promise.all(
      orders.map(async (order) => {
        const { rows: items } = await query(
          `SELECT oi.*, p.emoji
           FROM order_items oi
           JOIN products p ON p.id = oi.product_id
           WHERE oi.order_id = $1`,
          [order.id]
        )
        return { ...order, items }
      })
    )

    res.json(ordersWithItems)
  } catch (err) {
    next(err)
  }
}

// ── GET /api/orders/:id ───────────────────────────────────────────────────────
const getOrder = async (req, res, next) => {
  try {
    const { rows: [order] } = await query(
      `SELECT o.*, pay.method AS payment_method, pay.status AS payment_status,
              u.name AS user_name, u.email AS user_email
       FROM orders o
       LEFT JOIN payments pay ON pay.order_id = o.id
       LEFT JOIN users u ON u.id = o.user_id
       WHERE o.id = $1`,
      [req.params.id]
    )
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' })

    // Solo el dueño o admin puede ver la orden
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Sin acceso a este pedido' })
    }

    const { rows: items } = await query(
      `SELECT oi.*, p.emoji FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1`,
      [req.params.id]
    )

    res.json({ ...order, items })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/admin/orders  (admin — todos los pedidos) ────────────────────────
const getAllOrders = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const params = []
    let where = ''

    if (status) {
      params.push(status)
      where = `WHERE o.status = $1`
    }

    params.push(parseInt(limit))
    params.push(offset)

    const { rows: orders } = await query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email,
              pay.method AS payment_method, pay.status AS payment_status
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN payments pay ON pay.order_id = o.id
       ${where}
       ORDER BY o.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    )

    const countParams = status ? [status] : []
    const { rows: [{ count }] } = await query(
      `SELECT COUNT(*) FROM orders o ${where}`,
      countParams
    )

    res.json({ data: orders, total: parseInt(count), page: parseInt(page) })
  } catch (err) {
    next(err)
  }
}

// ── PATCH /api/admin/orders/:id/status  (admin) ───────────────────────────────
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body
    const validStatuses = ['Pendiente', 'Confirmado', 'Enviado', 'Entregado', 'Cancelado']

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Estado inválido. Opciones: ${validStatuses.join(', ')}` })
    }

    const { rows: [order] } = await query(
      `UPDATE orders SET status = $1 WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    )
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' })

    // Si se cancela, devolver stock vía recordMovement (registra movimiento de devolución)
    if (status === 'Cancelado') {
      const { rows: items } = await query(
        `SELECT product_id, quantity FROM order_items WHERE order_id = $1`,
        [order.id]
      )
      await withTransaction(async (client) => {
        for (const item of items) {
          await recordMovement(client, {
            productId:   item.product_id,
            type:        'return',
            quantity:    item.quantity,
            referenceId: order.id,
            notes:       `Devolución por cancelación ${order.order_number}`,
          })
        }
      })
    }

    // Si se confirma, marcar pago como pagado (para efectivo/transferencia)
    if (status === 'Confirmado') {
      await query(
        `UPDATE payments SET status = 'paid', processed_at = NOW()
         WHERE order_id = $1 AND method != 'card'`,
        [order.id]
      )
    }

    res.json(order)
  } catch (err) {
    next(err)
  }
}

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
const getAdminStats = async (req, res, next) => {
  try {
    const [orders, revenue, users, topProducts] = await Promise.all([
      query(`
        SELECT
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'Pendiente')  AS pending,
          COUNT(*) FILTER (WHERE status = 'Enviado')    AS shipped,
          COUNT(*) FILTER (WHERE status = 'Entregado')  AS delivered,
          COUNT(*) FILTER (WHERE status = 'Cancelado')  AS cancelled,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') AS this_month
        FROM orders
      `),
      query(`
        SELECT
          COALESCE(SUM(total) FILTER (WHERE status != 'Cancelado'), 0) AS total_revenue,
          COALESCE(SUM(total) FILTER (WHERE status != 'Cancelado'
                              AND created_at >= NOW() - INTERVAL '30 days'), 0) AS monthly_revenue,
          COALESCE(AVG(total) FILTER (WHERE status != 'Cancelado'), 0) AS avg_order
        FROM orders
      `),
      query(`
        SELECT COUNT(*) AS total,
               COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') AS new_this_month
        FROM users WHERE role = 'user'
      `),
      query(`
        SELECT p.name, p.sku, p.emoji, p.category,
               SUM(oi.quantity) AS units_sold,
               SUM(oi.subtotal) AS revenue
        FROM order_items oi
        JOIN products p ON p.id = oi.product_id
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status != 'Cancelado'
        GROUP BY p.id, p.name, p.sku, p.emoji, p.category
        ORDER BY units_sold DESC
        LIMIT 5
      `),
    ])

    res.json({
      orders: orders.rows[0],
      revenue: revenue.rows[0],
      users: users.rows[0],
      top_products: topProducts.rows,
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  createOrder, getMyOrders, getOrder,
  getAllOrders, updateOrderStatus, getAdminStats,
}
