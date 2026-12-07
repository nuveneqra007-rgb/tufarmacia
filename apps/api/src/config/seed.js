const bcrypt = require('bcryptjs')
const { pool, withTransaction } = require('./db')
require('dotenv').config()

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@tufarmacia.com'
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin123'
const CLIENT_EMAIL = process.env.SEED_CLIENT_EMAIL || 'cliente@demo.com'
const CLIENT_PASSWORD = process.env.SEED_CLIENT_PASSWORD || 'cliente123'

// Catálogo clínico base alineado 1:1 con las 14 fotografías reales verificadas en apps/web
const PRODUCTS = [
  {
    sku: 'ANA-001',
    name: 'Paracetamol 500mg',
    category: 'Analgésicos',
    price: 185.0,
    stock: 48,
    low_stock_threshold: 20,
    lot_number: 'LOT-2026-001',
    expiry_date: '2028-08-15',
    supplier: 'Laboratorios Rowe',
    requires_prescription: false,
    description: 'Alivio rápido del dolor leve a moderado y reducción de la fiebre.',
    active_ingredient: 'Acetaminofén 500 mg',
    presentation: 'Caja × 20 tabletas recubiertas',
    indications: 'Cefalea, fiebre, dolor muscular y malestar general. Dosis habitual adultos: 1 tableta cada 6–8 horas.',
    dosage_form: 'Tabletas',
    strength: '500 mg',
    dci_id: 'paracetamol',
  },
  {
    sku: 'VIT-002',
    name: 'Vitamina C 1000mg',
    category: 'Vitaminas',
    price: 490.0,
    stock: 72,
    low_stock_threshold: 15,
    lot_number: 'LOT-2026-012',
    expiry_date: '2028-04-20',
    supplier: 'NutriVida RD',
    requires_prescription: false,
    description: 'Refuerza el sistema inmunológico con bioflavonoides cítricos.',
    active_ingredient: 'Ácido Ascórbico 1000 mg',
    presentation: 'Frasco ámbar × 90 tabletas',
    indications: 'Suplemento antioxidante diario para soporte inmunológico y síntesis de colágeno.',
    dosage_form: 'Tabletas',
    strength: '1000 mg',
    dci_id: 'vitamina-c',
  },
  {
    sku: 'ANT-003',
    name: 'Amoxicilina 500mg',
    category: 'Antibióticos',
    price: 420.0,
    stock: 15,
    low_stock_threshold: 20,
    lot_number: 'LOT-2026-034',
    expiry_date: '2027-01-15',
    supplier: 'FarmaPlus Import',
    requires_prescription: true,
    description: 'Antibiótico betalactámico de amplio espectro. Requiere receta médica.',
    active_ingredient: 'Amoxicilina Trihidratada 500 mg',
    presentation: 'Caja × 21 cápsulas',
    indications: 'Tratamiento de infecciones bacterianas respiratorias, otorrinolaringológicas y urinarias bajo supervisión médica.',
    dosage_form: 'Cápsulas',
    strength: '500 mg',
    dci_id: 'amoxicilina',
  },
  {
    sku: 'ANA-004',
    name: 'Ibuprofeno 400mg',
    category: 'Antiinflamatorios',
    price: 240.0,
    stock: 60,
    low_stock_threshold: 20,
    lot_number: 'LOT-2026-041',
    expiry_date: '2027-11-10',
    supplier: 'Laboratorios Rowe',
    requires_prescription: false,
    description: 'Antiinflamatorio no esteroideo y analgésico de rápida absorción.',
    active_ingredient: 'Ibuprofeno 400 mg',
    presentation: 'Caja × 20 cápsulas blandas',
    indications: 'Dolor inflamatorio articular, dental, menstrual y estados febriles.',
    dosage_form: 'Cápsulas',
    strength: '400 mg',
    dci_id: 'ibuprofeno',
  },
  {
    sku: 'VIT-005',
    name: 'Vitamina D3 2000UI',
    category: 'Vitaminas',
    price: 540.0,
    stock: 45,
    low_stock_threshold: 10,
    lot_number: 'LOT-2026-055',
    expiry_date: '2028-03-15',
    supplier: 'NutriVida RD',
    requires_prescription: false,
    description: 'Colecalciferol de alta absorción para salud ósea e inmunológica.',
    active_ingredient: 'Colecalciferol (Vitamina D3) 2000 UI',
    presentation: 'Frasco × 60 cápsulas blandas',
    indications: 'Favorece la absorción de calcio y el mantenimiento de huesos y defensas.',
    dosage_form: 'Cápsulas',
    strength: '2000 UI',
    dci_id: 'vitamina-d3',
  },
  {
    sku: 'CUI-006',
    name: 'Shampoo Anticaspa Clínico',
    category: 'Dermatología',
    price: 465.0,
    stock: 30,
    low_stock_threshold: 10,
    lot_number: 'LOT-2026-066',
    expiry_date: '2027-09-20',
    supplier: 'DermaCare Labs',
    requires_prescription: false,
    description: 'Fórmula dermatológica sin fragancia que controla la descamación.',
    active_ingredient: 'Piritionato de Zinc 1% + Pantenol',
    presentation: 'Botella dosificadora 250 ml',
    indications: 'Control de dermatitis seborreica leve, picazón y caspa desde las primeras aplicaciones.',
    dosage_form: 'Solución Tópica',
    strength: '250 ml',
    dci_id: 'shampoo-anticaspa-clinico',
  },
  {
    sku: 'ANA-007',
    name: 'Aspirina 100mg',
    category: 'Analgésicos',
    price: 165.0,
    stock: 90,
    low_stock_threshold: 25,
    lot_number: 'LOT-2026-071',
    expiry_date: '2027-12-30',
    supplier: 'Laboratorios Rowe',
    requires_prescription: false,
    description: 'Ácido acetilsalicílico en microdosis de protección cardiovascular.',
    active_ingredient: 'Ácido Acetilsalicílico 100 mg',
    presentation: 'Caja × 30 tabletas entéricas',
    indications: 'Antiagregante plaquetario de uso diario indicado por criterio médico.',
    dosage_form: 'Tabletas',
    strength: '100 mg',
    dci_id: 'aspirina',
  },
  {
    sku: 'VIT-008',
    name: 'Complejo B Forte',
    category: 'Vitaminas',
    price: 620.0,
    stock: 55,
    low_stock_threshold: 15,
    lot_number: 'LOT-2026-082',
    expiry_date: '2028-02-01',
    supplier: 'NutriVida RD',
    requires_prescription: false,
    description: 'Fórmula neurotrópica B1, B6 y B12 para metabolismo energético.',
    active_ingredient: 'Tiamina 100mg · Piridoxina 50mg · Cianocobalamina',
    presentation: 'Frasco ámbar × 60 tabletas recubiertas',
    indications: 'Apoyo del sistema nervioso periférico, fatiga física y recuperación metabólica.',
    dosage_form: 'Tabletas',
    strength: 'B1/B6/B12',
    dci_id: 'complejo-b-forte',
  },
  {
    sku: 'ANT-009',
    name: 'Azitromicina 500mg',
    category: 'Antibióticos',
    price: 580.0,
    stock: 8,
    low_stock_threshold: 15,
    lot_number: 'LOT-2026-091',
    expiry_date: '2027-01-25',
    supplier: 'FarmaPlus Import',
    requires_prescription: true,
    description: 'Macrólido oral de dosis única diaria para infecciones respiratorias.',
    active_ingredient: 'Azitromicina Dihidrato 500 mg',
    presentation: 'Caja × 5 tabletas recubiertas',
    indications: 'Infecciones del tracto respiratorio superior e inferior. Venta exclusiva con receta médica.',
    dosage_form: 'Tabletas',
    strength: '500 mg',
    dci_id: 'azitromicina',
  },
  {
    sku: 'CUI-010',
    name: 'Crema Hidratante 200ml',
    category: 'Dermatología',
    price: 690.0,
    stock: 25,
    low_stock_threshold: 10,
    lot_number: 'LOT-2026-100',
    expiry_date: '2027-10-30',
    supplier: 'DermaCare Labs',
    requires_prescription: false,
    description: 'Restauración de barrera cutánea 24h para piel sensible, sin parabenos.',
    active_ingredient: 'Ceramidas + Ácido Hialurónico + Niacinamida',
    presentation: 'Tubo dermatológico 200 ml',
    indications: 'Hidratación intensiva diaria para piel seca, atópica o sensibilizada.',
    dosage_form: 'Crema / Gel',
    strength: '200 ml',
    dci_id: 'crema-hidratante-ceramidas',
  },
  {
    sku: 'VIT-011',
    name: 'Omega 3 1000mg',
    category: 'Vitaminas',
    price: 780.0,
    stock: 40,
    low_stock_threshold: 10,
    lot_number: 'LOT-2026-111',
    expiry_date: '2028-07-20',
    supplier: 'NutriVida RD',
    requires_prescription: false,
    description: 'Ácidos grasos purificados EPA y DHA para salud cardiovascular y cognitiva.',
    active_ingredient: 'Aceite de Pescado Purificado (EPA 360mg / DHA 240mg)',
    presentation: 'Frasco × 90 cápsulas blandas',
    indications: 'Soporte lipídico cardiovascular, salud cerebral y función articular.',
    dosage_form: 'Cápsulas',
    strength: '1000 mg',
    dci_id: 'omega-3',
  },
  {
    sku: 'ANA-012',
    name: 'Dipirona 500mg',
    category: 'Analgésicos',
    price: 195.0,
    stock: 0,
    low_stock_threshold: 20,
    lot_number: 'LOT-2026-120',
    expiry_date: '2027-06-30',
    supplier: 'Laboratorios Rowe',
    requires_prescription: false,
    description: 'Analgésico y antipirético de acción rápida para dolor agudo.',
    active_ingredient: 'Metamizol Sódico 500 mg',
    presentation: 'Caja × 24 tabletas',
    indications: 'Fiebre alta refractaria y dolor agudo moderado a intenso.',
    dosage_form: 'Tabletas',
    strength: '500 mg',
    dci_id: 'dipirona',
  },
  {
    sku: 'ANA-013',
    name: 'Loratadina 10mg',
    category: 'Respiratorio',
    price: 225.0,
    stock: 35,
    low_stock_threshold: 15,
    lot_number: 'LOT-2026-130',
    expiry_date: '2028-02-28',
    supplier: 'Laboratorios Rowe',
    requires_prescription: false,
    description: 'Antihistamínico de segunda generación sin somnolencia diurna.',
    active_ingredient: 'Loratadina Micronizada 10 mg',
    presentation: 'Caja × 24 tabletas',
    indications: 'Alivio de rinitis alérgica, estornudos, lagrimeo y urticaria crónica.',
    dosage_form: 'Tabletas',
    strength: '10 mg',
    dci_id: 'loratadina',
  },
  {
    sku: 'VIT-014',
    name: 'Proteína Whey 1kg',
    category: 'Vitaminas',
    price: 2450.0,
    stock: 18,
    low_stock_threshold: 5,
    lot_number: 'LOT-2026-141',
    expiry_date: '2027-08-10',
    supplier: 'NutriVida RD',
    requires_prescription: false,
    description: 'Aislado y concentrado de suero clínico de alta digestibilidad.',
    active_ingredient: 'Proteína de Suero 25g/porción + Enzimas Digestivas',
    presentation: 'Envase clínico 1 kg (33 porciones)',
    indications: 'Suplementación proteica para recuperación muscular y soporte nutricional.',
    dosage_form: 'Polvo / Sobres',
    strength: '1 kg',
    dci_id: 'proteina-whey-clinica',
  },
]

async function seed() {
  console.log('[SEED] Iniciando carga inicial en PostgreSQL...')

  await withTransaction(async (client) => {
    const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 12)
    await client.query(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'admin')
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
    `, ['Admin TuFarmacia', ADMIN_EMAIL, adminHash])
    console.log(`[SEED] Admin listo: ${ADMIN_EMAIL}`)

    const clientHash = await bcrypt.hash(CLIENT_PASSWORD, 12)
    await client.query(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'user')
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
    `, ['María García', CLIENT_EMAIL, clientHash])
    console.log(`[SEED] Cliente demo listo: ${CLIENT_EMAIL}`)

    for (const p of PRODUCTS) {
      await client.query(`
        INSERT INTO products
          (sku, name, description, category, price, sale_price, stock, low_stock_threshold,
           emoji, lot_number, expiry_date, supplier, requires_prescription,
           active_ingredient, presentation, indications, dosage_form, strength, dci_id)
        VALUES ($1,$2,$3,$4,$5,$5,$6,$7,'',$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (sku) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          category = EXCLUDED.category,
          price = EXCLUDED.price,
          sale_price = EXCLUDED.sale_price,
          stock = EXCLUDED.stock,
          low_stock_threshold = EXCLUDED.low_stock_threshold,
          lot_number = EXCLUDED.lot_number,
          expiry_date = EXCLUDED.expiry_date,
          supplier = EXCLUDED.supplier,
          requires_prescription = EXCLUDED.requires_prescription,
          active_ingredient = EXCLUDED.active_ingredient,
          presentation = EXCLUDED.presentation,
          indications = EXCLUDED.indications,
          dosage_form = EXCLUDED.dosage_form,
          strength = EXCLUDED.strength,
          dci_id = EXCLUDED.dci_id,
          updated_at = NOW()
      `, [
        p.sku, p.name, p.description, p.category, p.price, p.stock,
        p.low_stock_threshold, p.lot_number, p.expiry_date,
        p.supplier, p.requires_prescription,
        p.active_ingredient, p.presentation, p.indications,
        p.dosage_form, p.strength, p.dci_id,
      ])
    }
    console.log(`[SEED] ${PRODUCTS.length} productos clínicos sincronizados`)

    // Registrar movimiento inicial de apertura solo si el producto no tiene movimientos previos
    const { rows: insertedProducts } = await client.query(
      `SELECT id, stock FROM products WHERE is_active = TRUE`
    )
    for (const p of insertedProducts) {
      if (p.stock > 0) {
        const { rows: existingMov } = await client.query(
          `SELECT id FROM inventory_movements WHERE product_id = $1 LIMIT 1`,
          [p.id]
        )
        if (!existingMov.length) {
          await client.query(
            `INSERT INTO inventory_movements
               (product_id, type, quantity, stock_before, stock_after, notes)
             VALUES ($1, 'restock', $2, 0, $2, 'Stock inicial — carga del sistema')`,
            [p.id, p.stock]
          )
        }
      }
    }
    console.log('[SEED] Movimientos iniciales de inventario verificados')
  })

  console.log('[SEED] Completado correctamente')
  await pool.end()
}

seed().catch(err => {
  console.error('[SEED] Error:', err)
  process.exit(1)
})
