const bcrypt = require('bcryptjs')
const { pool, withTransaction } = require('./db')
require('dotenv').config()

const ADMIN_EMAIL    = 'admin@tufarmacia.com'
const ADMIN_PASSWORD = 'Admin2024!'

const PRODUCTS = [
  { sku: 'ANA-001', name: 'Paracetamol 500mg',      category: 'Analgésicos',      price: 5.00,  stock: 48, low_stock_threshold: 20, emoji: '💊', lot_number: 'LOT-2024-001', expiry_date: '2026-08-15', supplier: 'Laboratorios Rowe',  requires_prescription: false, description: 'Alivio rápido del dolor y la fiebre.' },
  { sku: 'VIT-002', name: 'Vitamina C 1000mg',       category: 'Vitaminas',        price: 8.50,  stock: 72, low_stock_threshold: 15, emoji: '🍊', lot_number: 'LOT-2024-012', expiry_date: '2027-01-20', supplier: 'NutriVida RD',        requires_prescription: false, description: 'Refuerza el sistema inmunológico.' },
  { sku: 'ANT-003', name: 'Amoxicilina 500mg',       category: 'Antibióticos',     price: 12.00, stock: 15, low_stock_threshold: 20, emoji: '🧫', lot_number: 'LOT-2024-034', expiry_date: '2025-12-30', supplier: 'FarmaPlus Import',    requires_prescription: true,  description: 'Antibiótico de amplio espectro. Requiere prescripción.' },
  { sku: 'ANA-004', name: 'Ibuprofeno 400mg',        category: 'Analgésicos',      price: 6.50,  stock: 60, low_stock_threshold: 20, emoji: '💊', lot_number: 'LOT-2024-041', expiry_date: '2026-11-10', supplier: 'Laboratorios Rowe',  requires_prescription: false, description: 'Antiinflamatorio y analgésico eficaz.' },
  { sku: 'VIT-005', name: 'Vitamina D3 2000UI',      category: 'Vitaminas',        price: 9.00,  stock: 45, low_stock_threshold: 10, emoji: '☀️', lot_number: 'LOT-2024-055', expiry_date: '2027-03-15', supplier: 'NutriVida RD',        requires_prescription: false, description: 'Esencial para huesos fuertes y sistema inmune.' },
  { sku: 'CUI-006', name: 'Shampoo Anticaspa',       category: 'Cuidado Personal', price: 7.00,  stock: 30, low_stock_threshold: 10, emoji: '🧴', lot_number: 'LOT-2024-066', expiry_date: '2026-06-20', supplier: 'DermaCare Labs',      requires_prescription: false, description: 'Fórmula médica elimina la caspa desde la primera aplicación.' },
  { sku: 'ANA-007', name: 'Aspirina 100mg',          category: 'Analgésicos',      price: 4.50,  stock: 90, low_stock_threshold: 25, emoji: '💊', lot_number: 'LOT-2024-071', expiry_date: '2026-09-30', supplier: 'Laboratorios Rowe',  requires_prescription: false, description: 'Analgésico clásico. Anticoagulante en dosis bajas.' },
  { sku: 'VIT-008', name: 'Complejo B Forte',        category: 'Vitaminas',        price: 11.00, stock: 55, low_stock_threshold: 15, emoji: '🌿', lot_number: 'LOT-2024-082', expiry_date: '2026-12-01', supplier: 'NutriVida RD',        requires_prescription: false, description: 'Vitaminas B1, B6 y B12 para el sistema nervioso.' },
  { sku: 'ANT-009', name: 'Azitromicina 500mg',      category: 'Antibióticos',     price: 14.00, stock: 8,  low_stock_threshold: 15, emoji: '🧫', lot_number: 'LOT-2024-091', expiry_date: '2025-10-15', supplier: 'FarmaPlus Import',    requires_prescription: true,  description: 'Antibiótico para infecciones respiratorias.' },
  { sku: 'CUI-010', name: 'Crema Hidratante 200ml',  category: 'Cuidado Personal', price: 10.50, stock: 25, low_stock_threshold: 10, emoji: '🧴', lot_number: 'LOT-2024-100', expiry_date: '2026-04-30', supplier: 'DermaCare Labs',      requires_prescription: false, description: 'Hidratación profunda 24h. Sin parabenos.' },
  { sku: 'VIT-011', name: 'Omega 3 1000mg',          category: 'Vitaminas',        price: 13.50, stock: 40, low_stock_threshold: 10, emoji: '🐟', lot_number: 'LOT-2024-111', expiry_date: '2026-07-20', supplier: 'NutriVida RD',        requires_prescription: false, description: 'Ácidos grasos EPA y DHA para corazón y cerebro.' },
  { sku: 'ANA-012', name: 'Dipirona 500mg',          category: 'Analgésicos',      price: 3.50,  stock: 0,  low_stock_threshold: 20, emoji: '💊', lot_number: 'LOT-2024-120', expiry_date: '2025-11-30', supplier: 'Laboratorios Rowe',  requires_prescription: false, description: 'Analgésico y antipirético de acción rápida.' },
  { sku: 'ANA-013', name: 'Loratadina 10mg',         category: 'Analgésicos',      price: 6.00,  stock: 35, low_stock_threshold: 15, emoji: '💊', lot_number: 'LOT-2024-130', expiry_date: '2027-02-28', supplier: 'Laboratorios Rowe',  requires_prescription: false, description: 'Antihistamínico de segunda generación.' },
  { sku: 'VIT-014', name: 'Proteína Whey 1kg',       category: 'Vitaminas',        price: 45.00, stock: 18, low_stock_threshold: 5,  emoji: '🏋️', lot_number: 'LOT-2024-141', expiry_date: '2026-05-10', supplier: 'NutriVida RD',        requires_prescription: false, description: 'Proteína de suero de alta calidad.' },
]

async function seed() {
  console.log('[SEED] Starting...')

  await withTransaction(async (client) => {
    // Admin user
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12)
    await client.query(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'admin')
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
    `, ['Admin TuFarmacia', ADMIN_EMAIL, passwordHash])
    console.log(`[SEED] ✅ Admin: ${ADMIN_EMAIL}`)

    // Demo client
    const clientHash = await bcrypt.hash('cliente123', 12)
    await client.query(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'user')
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
    `, ['María García', 'cliente@demo.com', clientHash])
    console.log('[SEED] ✅ Demo client: cliente@demo.com')

    // Products
    for (const p of PRODUCTS) {
      await client.query(`
        INSERT INTO products
          (sku, name, description, category, price, stock, low_stock_threshold,
           emoji, lot_number, expiry_date, supplier, requires_prescription)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (sku) DO UPDATE SET
          name = EXCLUDED.name, price = EXCLUDED.price,
          stock = EXCLUDED.stock, updated_at = NOW()
      `, [p.sku, p.name, p.description, p.category, p.price, p.stock,
          p.low_stock_threshold, p.emoji, p.lot_number, p.expiry_date,
          p.supplier, p.requires_prescription])
    }
    console.log(`[SEED] ✅ ${PRODUCTS.length} products inserted/updated`)

    // Registrar movimiento inicial de inventario (apertura) para cada producto
    const { rows: insertedProducts } = await client.query(
      `SELECT id, stock FROM products WHERE is_active = TRUE`
    )
    for (const p of insertedProducts) {
      if (p.stock > 0) {
        await client.query(
          `INSERT INTO inventory_movements
             (product_id, type, quantity, stock_before, stock_after, notes)
           VALUES ($1, 'restock', $2, 0, $2, 'Stock inicial — carga del sistema')
           ON CONFLICT DO NOTHING`,
          [p.id, p.stock]
        )
      }
    }
    console.log('[SEED] ✅ Inventory movements initialized')
  })

  console.log('[SEED] ✅ Done')
  await pool.end()
}

seed().catch(err => {
  console.error('[SEED] ❌', err)
  process.exit(1)
})
