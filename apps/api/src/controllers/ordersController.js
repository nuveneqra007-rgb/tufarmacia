const crypto = require('crypto')
const { query, withTransaction } = require('../config/db')
const { recordMovement } = require('./inventoryController')
const { isStaffRole, UUID_RE } = require('../middleware/auth')
const { isDemoUser, isDemoEmail, maskOrderForDemo } = require('../middleware/demoGuard')

const TAX_RATE = 0.18 // ITBIS República Dominicana
const ALLOWED_PAYMENT_METHODS = new Set(['card', 'cash', 'transfer'])

// Genera número de orden criptográficamente impredecible: TF-YYYYMMDD-XXXXXX
const generateOrderNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const hex = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `TF-${date}-${hex}`
}

const clampPagination = (pageRaw, limitRaw, maxLimit = 100) => {
  const page = Math.max(1, parseInt(pageRaw, 10) || 1)
  const limit = Math.min(maxLimit, Math.max(1, parseInt(limitRaw, 10) || 20))
  return { page, limit, offset: (page - 1) * limit }
}

// ── POST /api/orders ──────────────────────────────────────────────────────────
const createOrder = async (req, res, next) => {
  try {
    const {
      items,           // [{ productId | id, quantity | qty }]
      address,         // { name, phone, address, city, sector }
      paymentMethod,   // 'card' | 'cash' | 'transfer'
      notes,
      prescriptionRef,
    } = req.body

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'El carrito está vacío' })
    }

    const demoMode = isDemoUser(req.user)
    const maxItems = demoMode ? 5 : 25
    const maxQtyPerItem = demoMode ? 3 : 50

    if (items.length > maxItems) {
      return res.status(400).json({
        error: demoMode
          ? `Entorno demo controlado: máximo ${maxItems} líneas por pedido de prueba.`
          : `Máximo ${maxItems} líneas por pedido.`,
      })
    }

    if (!address?.address || !address?.city) {
      return res.status(400).json({ error: 'Dirección y ciudad de entrega requeridas' })
    }

    const safePaymentMethod = ALLOWED_PAYMENT_METHODS.has(paymentMethod) ? paymentMethod : 'card'

    // Normalizar, validar enteros positivos y fusionar productId duplicados
    const mergedMap = new Map()
    for (const raw of items) {
      const productId = String(raw?.productId || raw?.id || '').trim()
      const quantity = Number(raw?.quantity ?? raw?.qty)
      if (!UUID_RE.test(productId)) {
        return res.status(400).json({ error: 'Identificador de producto inválido en el carrito' })
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQtyPerItem) {
        return res.status(400).json({
          error: demoMode
            ? `Entorno demo controlado: cantidad permitida entre 1 y ${maxQtyPerItem} unidades por producto.`
            : `Cantidad inválida (debe ser un entero entre 1 y ${maxQtyPerItem}).`,
        })
      }
      const nextQty = (mergedMap.get(productId) || 0) + quantity
      if (nextQty > maxQtyPerItem) {
        return res.status(400).json({ error: `Cantidad acumulada supera el máximo de ${maxQtyPerItem} unidades.` })
      }
      mergedMap.set(productId, nextQty)
    }

    const normalizedItems = Array.from(mergedMap.entries()).map(([productId, quantity]) => ({ productId, quantity }))

    const safeName = String(address.name || req.user.name || 'Cliente').trim().slice(0, 100)
    const safePhone = String(address.phone || '').trim().slice(0, 25)
    const safeAddress = String(address.address || '').trim().slice(0, 300)
    const safeCity = String(address.city || '').trim().slice(0, 100)
    const safeSector = String(address.sector || '').trim().slice(0, 100)
    const rxSuffix = prescriptionRef ? `Rx: ${String(prescriptionRef).trim().slice(0, 60)}` : ''
    const safeNotes = [String(notes || '').trim().slice(0, 400), rxSuffix].filter(Boolean).join(' · ') || null

    const order = await withTransaction(async (client) => {
      // 1. Obtener productos y verificar stock + vigencia FEFO en servidor
      const productIds = normalizedItems.map(i => i.productId)
      const { rows: products } = await client.query(
        `SELECT id, name, sku, price, stock, requires_prescription, expiry_date
         FROM products WHERE id = ANY($1) AND is_active = TRUE`,
        [productIds]
      )

      if (products.length !== productIds.length) {
        throw Object.assign(new Error('Uno o más productos no están disponibles'), { status: 400 })
      }

      const productMap = Object.fromEntries(products.map(p => [p.id, p]))
      let subtotal = 0
      const lineItems = []
      const todayIso = new Date().toISOString().slice(0, 10)

      for (const item of normalizedItems) {
        const product = productMap[item.productId]
        if (!product) {
          throw Object.assign(new Error('Producto no encontrado'), { status: 400 })
        }
        if (product.expiry_date) {
          const expIso = new Date(product.expiry_date).toISOString().slice(0, 10)
          if (expIso < todayIso) {
            throw Object.assign(
              new Error(`Lote vencido bloqueado por control FEFO: "${product.name}".`),
              { status: 409 }
            )
          }
        }
        if (product.stock < item.quantity) {
          throw Object.assign(
            new Error(`Stock insuficiente para "${product.name}". Disponible: ${product.stock}`),
            { status: 409 }
          )
        }
        // En entorno demo nunca permitir agotar completamente un producto a 0
        if (demoMode && product.stock - item.quantity < 2) {
          throw Object.assign(
            new Error(`Entorno demo controlado: se reserva stock mínimo para "${product.name}".`),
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
          safeName, safePhone, safeAddress,
          safeCity, safeSector, safeNotes,
        ]
      )

      // 3. Insertar order_items y descontar stock vía inventoryController
      for (const li of lineItems) {
        await client.query(
          `INSERT INTO order_items
             (order_id, product_id, product_name, product_sku, price_at_sale, quantity, subtotal)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [newOrder.id, li.product.id, li.product.name, li.product.sku,
           li.product.price, li.quantity, li.subtotal.toFixed(2)]
        )
        await recordMovement(client, {
          productId:   li.product.id,
          type:        'sale',
          quantity:    -li.quantity,
          referenceId: newOrder.id,
          notes:       `${demoMode ? '[DEMO] ' : ''}Venta orden ${newOrder.order_number}`,
          createdBy:   req.user.id,
        })
      }

      // 4. Registrar pago
      await client.query(
        `INSERT INTO payments (order_id, method, status, amount)
         VALUES ($1, $2, 'pending', $3)`,
        [newOrder.id, safePaymentMethod, total.toFixed(2)]
      )

      return newOrder
    })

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
       ORDER BY o.created_at DESC
       LIMIT 50`,
      [req.user.id]
    )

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

    if (order.user_id !== req.user.id && !isStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Sin acceso a este pedido' })
    }

    const { rows: items } = await query(
      `SELECT oi.*, p.emoji FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1`,
      [req.params.id]
    )

    const maskedOrder = isDemoUser(req.user)
      ? maskOrderForDemo(order)
      : order

    res.json({ ...maskedOrder, items })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/admin/orders  (admin — todos los pedidos) ────────────────────────
const getAllOrders = async (req, res, next) => {
  try {
    const { status } = req.query
    const { page, limit, offset } = clampPagination(req.query.page, req.query.limit, 100)
    const params = []
    let where = ''

    if (status) {
      params.push(status)
      where = `WHERE o.status = $1`
    }

    params.push(limit, offset)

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

    const demoViewer = isDemoUser(req.user)
    const safeOrders = demoViewer
      ? orders.map(o => maskOrderForDemo(o))
      : orders

    res.json({ data: safeOrders, total: parseInt(count, 10), page })
  } catch (err) {
    next(err)
  }
}

// Máquina de estados estricta para evitar inflación de stock por cancelaciones repetidas
const ALLOWED_STATUS_TRANSITIONS = {
  Pendiente:  new Set(['Confirmado', 'Enviado', 'Entregado', 'Cancelado']),
  Confirmado: new Set(['Enviado', 'Entregado', 'Cancelado']),
  Enviado:    new Set(['Entregado']),
  Entregado:  new Set([]),
  Cancelado:  new Set([]),
}

// ── PATCH /api/admin/orders/:id/status  (admin) ───────────────────────────────
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body
    const validStatuses = ['Pendiente', 'Confirmado', 'Enviado', 'Entregado', 'Cancelado']

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Estado inválido. Opciones: ${validStatuses.join(', ')}` })
    }

    const updatedOrder = await withTransaction(async (client) => {
      // Bloquear fila de orden con FOR UPDATE para garantizar atomicidad e idempotencia
      const { rows: [current] } = await client.query(
        `SELECT o.*, u.email AS user_email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE o.id = $1
         FOR UPDATE OF o`,
        [req.params.id]
      )
      if (!current) {
        throw Object.assign(new Error('Pedido no encontrado'), { status: 404 })
      }

      // En modo demo admin, solo permitir cambiar estado de órdenes generadas por cuentas demo
      if (isDemoUser(req.user) && !isDemoEmail(current.user_email)) {
        throw Object.assign(
          new Error('Entorno demo controlado: solo puedes cambiar el estado de pedidos de prueba demo.'),
          { status: 403, code: 'DEMO_SANDBOX_PROTECTED' }
        )
      }

      // Idempotencia: si ya está en el estado solicitado, no re-ejecutar movimientos de stock
      if (current.status === status) {
        return current
      }

      const allowedNext = ALLOWED_STATUS_TRANSITIONS[current.status] || new Set()
      if (!allowedNext.has(status)) {
        throw Object.assign(
          new Error(`Transición de estado no permitida: ${current.status} → ${status}`),
          { status: 409, code: 'INVALID_STATUS_TRANSITION' }
        )
      }

      const { rows: [order] } = await client.query(
        `UPDATE orders SET status = $1 WHERE id = $2 RETURNING *`,
        [status, req.params.id]
      )

      // Devolver stock exactamente una vez dentro de la misma transacción atómica
      if (status === 'Cancelado') {
        const { rows: items } = await client.query(
          `SELECT product_id, quantity FROM order_items WHERE order_id = $1`,
          [order.id]
        )
        for (const item of items) {
          await recordMovement(client, {
            productId:   item.product_id,
            type:        'return',
            quantity:    item.quantity,
            referenceId: order.id,
            notes:       `Devolución por cancelación ${order.order_number}`,
            createdBy:   req.user.id,
          })
        }
      }

      return order
    })

    res.json(updatedOrder)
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
