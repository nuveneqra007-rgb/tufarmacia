const { body, validationResult } = require('express-validator')
const { query } = require('../config/db')
const { isStaffRole } = require('../middleware/auth')

const MAX_PUBLIC_ORDER_QTY = 10

const projectProduct = (p, isStaff = false) => {
  if (!p || isStaff) return p
  const stockNum = Math.max(0, Number(p.stock) || 0)
  const threshold = Number(p.low_stock_threshold ?? 15)
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    description: p.description,
    category: p.category,
    price: p.price,
    emoji: p.emoji,
    requires_prescription: p.requires_prescription,
    is_active: p.is_active,
    image_url: p.image_url,
    active_ingredient: p.active_ingredient,
    presentation: p.presentation,
    indications: p.indications,
    dosage_form: p.dosage_form,
    strength: p.strength,
    dci_id: p.dci_id,
    in_stock: stockNum > 0,
    low_stock: stockNum > 0 && stockNum <= threshold,
    max_order_qty: Math.min(stockNum, MAX_PUBLIC_ORDER_QTY),
  }
}

// ── Validaciones ──────────────────────────────────────────────────────────────
const productValidations = [
  body('name').trim().isLength({ min: 2, max: 200 }).withMessage('Nombre requerido'),
  body('sku').trim().notEmpty().withMessage('SKU requerido'),
  body('category').trim().notEmpty().withMessage('Categoría requerida'),
  body('price').isFloat({ min: 0 }).withMessage('Precio inválido'),
  body('stock').isInt({ min: 0 }).withMessage('Stock inválido'),
  body('supplier').trim().notEmpty().withMessage('Proveedor requerido'),
]

// ── GET /api/products ─────────────────────────────────────────────────────────
const getProducts = async (req, res, next) => {
  try {
    const {
      search = '', category = '', sort = 'name',
      order = 'asc', page = 1, limit = 50,
      in_stock, active = 'true'
    } = req.query

    const safePage = Math.max(1, parseInt(page, 10) || 1)
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 50))
    const offset = (safePage - 1) * safeLimit
    const params = []
    const conditions = []

    const staffViewer = isStaffRole(req.user?.role)
    if (!staffViewer || active === 'true') {
      conditions.push(`is_active = TRUE`)
    }
    if (search) {
      params.push(`%${String(search).slice(0, 120)}%`)
      conditions.push(`(name ILIKE $${params.length} OR sku ILIKE $${params.length} OR description ILIKE $${params.length})`)
    }
    if (category && category !== 'Todos') {
      params.push(String(category).slice(0, 80))
      conditions.push(`category = $${params.length}`)
    }
    if (in_stock === 'true') {
      conditions.push(`stock > 0`)
    }

    const isStaff = isStaffRole(req.user?.role)
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const allowedSorts = { name: 'name', price: 'price', stock: 'stock', category: 'category', created_at: 'created_at' }
    const sortCol = allowedSorts[sort] || 'name'
    const sortDir = order === 'desc' ? 'DESC' : 'ASC'
    const orderByClause = !isStaff && sortCol === 'stock'
      ? `(stock > 0) ${sortDir}, name ASC`
      : `${sortCol} ${sortDir}`

    params.push(safeLimit)
    params.push(offset)

    const dataQuery = `
      SELECT id, sku, name, description, category, price, stock,
             low_stock_threshold, emoji, lot_number, expiry_date,
             supplier, requires_prescription, is_active, image_url,
             active_ingredient, presentation, indications, dosage_form,
             strength, dci_id, created_at, updated_at
      FROM products
      ${where}
      ORDER BY ${orderByClause}
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `

    // Count sin paginación para el total
    const countParams = params.slice(0, params.length - 2)
    const countQuery = `SELECT COUNT(*) FROM products ${where}`

    const [data, count] = await Promise.all([
      query(dataQuery, params),
      query(countQuery, countParams),
    ])

    res.json({
      data: data.rows.map(row => projectProduct(row, isStaff)),
      total: parseInt(count.rows[0].count),
      page: safePage,
      limit: safeLimit,
    })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/products/:id ─────────────────────────────────────────────────────
const getProduct = async (req, res, next) => {
  try {
    const isStaff = isStaffRole(req.user?.role)
    const { rows } = await query(
      `SELECT * FROM products WHERE id = $1 AND is_active = TRUE`,
      [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ error: 'Producto no encontrado' })
    res.json(projectProduct(rows[0], isStaff))
  } catch (err) {
    next(err)
  }
}

// ── POST /api/products  (admin) ───────────────────────────────────────────────
const createProduct = async (req, res, next) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg })
    }

    const {
      sku, name, description, category, price, stock,
      low_stock_threshold = 15, emoji = '💊', lot_number,
      expiry_date, supplier, requires_prescription = false, image_url,
    } = req.body

    const { rows } = await query(
      `INSERT INTO products
         (sku, name, description, category, price, stock, low_stock_threshold,
          emoji, lot_number, expiry_date, supplier, requires_prescription, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING *`,
      [sku, name, description, category, price, stock, low_stock_threshold,
       emoji, lot_number, expiry_date || null, supplier, requires_prescription, image_url || null]
    )
    res.status(201).json(rows[0])
  } catch (err) {
    next(err)
  }
}

// ── PUT /api/products/:id  (admin) ────────────────────────────────────────────
const updateProduct = async (req, res, next) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg })
    }

    const {
      sku, name, description, category, price, stock,
      low_stock_threshold, emoji, lot_number, expiry_date,
      supplier, requires_prescription, image_url, is_active,
    } = req.body

    const { rows } = await query(
      `UPDATE products SET
         sku = COALESCE($1, sku),
         name = COALESCE($2, name),
         description = COALESCE($3, description),
         category = COALESCE($4, category),
         price = COALESCE($5, price),
         stock = COALESCE($6, stock),
         low_stock_threshold = COALESCE($7, low_stock_threshold),
         emoji = COALESCE($8, emoji),
         lot_number = COALESCE($9, lot_number),
         expiry_date = COALESCE($10, expiry_date),
         supplier = COALESCE($11, supplier),
         requires_prescription = COALESCE($12, requires_prescription),
         image_url = COALESCE($13, image_url),
         is_active = COALESCE($14, is_active)
       WHERE id = $15
       RETURNING *`,
      [sku, name, description, category, price, stock, low_stock_threshold,
       emoji, lot_number, expiry_date || null, supplier, requires_prescription,
       image_url, is_active, req.params.id]
    )
    if (!rows.length) return res.status(404).json({ error: 'Producto no encontrado' })
    res.json(rows[0])
  } catch (err) {
    next(err)
  }
}

// ── DELETE /api/products/:id  (admin — soft delete) ───────────────────────────
const deleteProduct = async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE products SET is_active = FALSE WHERE id = $1 RETURNING id, name`,
      [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ error: 'Producto no encontrado' })
    res.json({ message: `Producto "${rows[0].name}" desactivado`, id: rows[0].id })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/products/stats  (admin) ─────────────────────────────────────────
const getProductStats = async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT
        COUNT(*) FILTER (WHERE is_active)                        AS total_active,
        COUNT(*) FILTER (WHERE is_active AND stock = 0)          AS out_of_stock,
        COUNT(*) FILTER (WHERE is_active AND stock > 0
                               AND stock <= low_stock_threshold) AS low_stock,
        COALESCE(SUM(price * stock) FILTER (WHERE is_active), 0) AS inventory_value,
        COUNT(DISTINCT category) FILTER (WHERE is_active)        AS categories
      FROM products
    `)
    res.json(rows[0])
  } catch (err) {
    next(err)
  }
}

module.exports = {
  getProducts, getProduct, createProduct, updateProduct,
  deleteProduct, getProductStats, productValidations, projectProduct,
}
