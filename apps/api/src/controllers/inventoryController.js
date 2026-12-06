const { query, withTransaction } = require('../config/db')

// ── Helper: registrar movimiento + actualizar stock ───────────────────────────
// Llamado internamente desde ordersController y desde este controller
const recordMovement = async (client, {
  productId, type, quantity, notes = null, referenceId = null, createdBy = null
}) => {
  // Obtener stock actual
  const { rows: [prod] } = await client.query(
    'SELECT stock FROM products WHERE id = $1 FOR UPDATE', [productId]
  )
  if (!prod) throw Object.assign(new Error('Producto no encontrado'), { status: 404 })

  const stockBefore = prod.stock
  const stockAfter  = stockBefore + quantity  // quantity negativo para salidas

  if (stockAfter < 0) {
    throw Object.assign(
      new Error(`Stock insuficiente. Disponible: ${stockBefore}`), { status: 409 }
    )
  }

  // Actualizar stock
  await client.query(
    'UPDATE products SET stock = $1 WHERE id = $2',
    [stockAfter, productId]
  )

  // Registrar movimiento
  const { rows: [movement] } = await client.query(
    `INSERT INTO inventory_movements
       (product_id, type, quantity, stock_before, stock_after, reference_id, notes, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [productId, type, quantity, stockBefore, stockAfter, referenceId, notes, createdBy]
  )

  // Verificar alertas de stock
  await checkStockAlert(client, productId, stockAfter)

  return { movement, stockBefore, stockAfter }
}

// ── Helper: generar alerta si stock cae bajo umbral ───────────────────────────
const checkStockAlert = async (client, productId, currentStock) => {
  const { rows: [prod] } = await client.query(
    `SELECT id, name, low_stock_threshold FROM products WHERE id = $1`, [productId]
  )
  if (!prod) return

  let alertType = null
  if (currentStock === 0)                             alertType = 'out_of_stock'
  else if (currentStock <= prod.low_stock_threshold)  alertType = 'low_stock'

  if (!alertType) {
    // Resolver alertas anteriores si el stock subió
    await client.query(
      `UPDATE stock_alerts SET is_active = FALSE, resolved_at = NOW()
       WHERE product_id = $1 AND is_active = TRUE`,
      [productId]
    )
    return
  }

  // Verificar si ya existe alerta activa del mismo tipo
  const { rows: existing } = await client.query(
    `SELECT id FROM stock_alerts
     WHERE product_id = $1 AND alert_type = $2 AND is_active = TRUE`,
    [productId, alertType]
  )
  if (existing.length) return  // ya notificado

  // Crear alerta
  await client.query(
    `INSERT INTO stock_alerts (product_id, alert_type, stock_level)
     VALUES ($1, $2, $3)`,
    [productId, alertType, currentStock]
  )

  // Crear notificación para admins
  await client.query(
    `INSERT INTO notifications (type, title, message, data)
     VALUES ($1, $2, $3, $4)`,
    [
      alertType,
      alertType === 'out_of_stock'
        ? `⛔ Producto agotado: ${prod.name}`
        : `⚠️ Stock bajo: ${prod.name}`,
      alertType === 'out_of_stock'
        ? `"${prod.name}" se ha quedado sin stock.`
        : `"${prod.name}" tiene solo ${currentStock} unidades (umbral: ${prod.low_stock_threshold}).`,
      JSON.stringify({ productId, productName: prod.name, stock: currentStock }),
    ]
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Endpoints
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/admin/inventory/movements — historial de movimientos
const getMovements = async (req, res, next) => {
  try {
    const { productId, type, page = 1, limit = 50 } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const params = []
    const conds  = []

    if (productId) { params.push(productId); conds.push(`m.product_id = $${params.length}`) }
    if (type)      { params.push(type);      conds.push(`m.type = $${params.length}`) }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : ''
    params.push(parseInt(limit), offset)

    const { rows } = await query(
      `SELECT m.*, p.name AS product_name, p.sku, p.emoji,
              u.name AS created_by_name
       FROM inventory_movements m
       JOIN products p ON p.id = m.product_id
       LEFT JOIN users u ON u.id = m.created_by
       ${where}
       ORDER BY m.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    )

    const countParams = params.slice(0, params.length - 2)
    const { rows: [{ count }] } = await query(
      `SELECT COUNT(*) FROM inventory_movements m ${where}`, countParams
    )

    res.json({ data: rows, total: parseInt(count), page: parseInt(page) })
  } catch (err) { next(err) }
}

// POST /api/admin/inventory/restock — reponer stock manualmente
const restockProduct = async (req, res, next) => {
  try {
    const { productId, quantity, notes } = req.body
    if (!productId || !quantity || quantity <= 0) {
      return res.status(400).json({ error: 'productId y quantity > 0 son requeridos' })
    }

    const result = await withTransaction(async (client) => {
      return recordMovement(client, {
        productId,
        type: 'restock',
        quantity: parseInt(quantity),
        notes: notes || 'Reposición manual',
        createdBy: req.user.id,
      })
    })

    // Obtener producto actualizado
    const { rows: [product] } = await query(
      'SELECT id, name, sku, stock, emoji FROM products WHERE id = $1', [productId]
    )

    res.json({
      message: `Stock de "${product.name}" actualizado`,
      stockBefore: result.stockBefore,
      stockAfter: result.stockAfter,
      product,
    })
  } catch (err) { next(err) }
}

// POST /api/admin/inventory/adjust — ajuste de inventario
const adjustInventory = async (req, res, next) => {
  try {
    const { productId, newStock, notes } = req.body
    if (!productId || newStock == null || newStock < 0) {
      return res.status(400).json({ error: 'productId y newStock >= 0 son requeridos' })
    }

    const result = await withTransaction(async (client) => {
      const { rows: [prod] } = await client.query(
        'SELECT stock FROM products WHERE id = $1 FOR UPDATE', [productId]
      )
      const delta = parseInt(newStock) - prod.stock

      return recordMovement(client, {
        productId,
        type: 'adjustment',
        quantity: delta,
        notes: notes || 'Ajuste de inventario',
        createdBy: req.user.id,
      })
    })

    const { rows: [product] } = await query(
      'SELECT id, name, sku, stock, emoji FROM products WHERE id = $1', [productId]
    )
    res.json({ message: 'Inventario ajustado', ...result, product })
  } catch (err) { next(err) }
}

// GET /api/admin/inventory/alerts — alertas de stock activas
const getStockAlerts = async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT sa.*, p.name, p.sku, p.emoji, p.stock, p.low_stock_threshold
       FROM stock_alerts sa
       JOIN products p ON p.id = sa.product_id
       WHERE sa.is_active = TRUE
       ORDER BY sa.sent_at DESC`
    )
    res.json(rows)
  } catch (err) { next(err) }
}

// GET /api/admin/inventory/summary — resumen de inventario
const getInventorySummary = async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT
        COUNT(*) FILTER (WHERE is_active)                                AS total_products,
        COUNT(*) FILTER (WHERE is_active AND stock = 0)                 AS out_of_stock,
        COUNT(*) FILTER (WHERE is_active AND stock > 0
                               AND stock <= low_stock_threshold)        AS low_stock,
        COUNT(*) FILTER (WHERE is_active AND stock > low_stock_threshold) AS healthy_stock,
        COALESCE(SUM(price * stock) FILTER (WHERE is_active), 0)        AS inventory_value,
        COALESCE(AVG(stock)         FILTER (WHERE is_active), 0)        AS avg_stock,
        COUNT(DISTINCT category)    FILTER (WHERE is_active)            AS categories
      FROM products
    `)

    // Top 5 más movidos (últimos 30 días)
    const { rows: topMoved } = await query(`
      SELECT p.name, p.sku, p.emoji,
             ABS(SUM(m.quantity)) AS total_moved,
             COUNT(*) AS movement_count
      FROM inventory_movements m
      JOIN products p ON p.id = m.product_id
      WHERE m.created_at >= NOW() - INTERVAL '30 days'
        AND m.type IN ('sale', 'restock')
      GROUP BY p.id, p.name, p.sku, p.emoji
      ORDER BY total_moved DESC
      LIMIT 5
    `)

    res.json({ summary: rows[0], top_moved: topMoved })
  } catch (err) { next(err) }
}

module.exports = {
  getMovements, restockProduct, adjustInventory,
  getStockAlerts, getInventorySummary,
  recordMovement, checkStockAlert,
}
