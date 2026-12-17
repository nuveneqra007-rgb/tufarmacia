const test = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')

process.env.JWT_SECRET = 'test-secret-key-at-least-32-chars-long-123456'

// Stub db.query BEFORE loading modules that destructure { query } from ../config/db
const dbPath = require.resolve('./config/db')
let activeQueryImpl = async () => ({ rows: [] })
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: (...args) => activeQueryImpl(...args),
  },
}

const { authenticate, optionalAuth, JWT_VERIFY_OPTIONS } = require('./middleware/auth')
const { markRead } = require('./controllers/notificationsController')
const { projectProduct } = require('./controllers/productsController')

const SAMPLE_UUID = '11111111-1111-4111-8111-111111111111'
const NOTIF_UUID = '22222222-2222-4222-8222-222222222222'

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(payload) { this.body = payload; return this },
  }
  return res
}

test('authenticate rejects ?token= query parameter even on /invoice routes', async () => {
  const validToken = jwt.sign({ sub: SAMPLE_UUID }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: JWT_VERIFY_OPTIONS.issuer,
    audience: JWT_VERIFY_OPTIONS.audience,
  })
  const req = {
    path: `/orders/${SAMPLE_UUID}/invoice`,
    headers: {},
    query: { token: validToken },
  }
  const res = mockRes()
  let nextCalled = false
  await authenticate(req, res, () => { nextCalled = true })
  assert.equal(nextCalled, false)
  assert.equal(res.statusCode, 401)
  assert.equal(res.body.error, 'Token requerido')
})

test('authenticate rejects legacy JWT without issuer and audience', async () => {
  const legacyToken = jwt.sign({ sub: SAMPLE_UUID }, process.env.JWT_SECRET, { algorithm: 'HS256' })
  const req = {
    path: '/orders',
    headers: { authorization: `Bearer ${legacyToken}` },
    query: {},
  }
  const res = mockRes()
  let nextCalled = false
  await authenticate(req, res, () => { nextCalled = true })
  assert.equal(nextCalled, false)
  assert.equal(res.statusCode, 401)
  assert.equal(res.body.error, 'Token inválido')
})

test('optionalAuth ignores legacy JWT without iss/aud and accepts strict JWT', async () => {
  activeQueryImpl = async () => ({
    rows: [{ id: SAMPLE_UUID, name: 'Admin', email: 'admin@tufarmacia.com', role: 'admin' }],
  })
  const legacyToken = jwt.sign({ sub: SAMPLE_UUID }, process.env.JWT_SECRET, { algorithm: 'HS256' })
  const reqLegacy = { headers: { authorization: `Bearer ${legacyToken}` } }
  let nextCount = 0
  await optionalAuth(reqLegacy, mockRes(), () => { nextCount++ })
  assert.equal(nextCount, 1)
  assert.equal(reqLegacy.user, undefined)

  const strictToken = jwt.sign({ sub: SAMPLE_UUID }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: JWT_VERIFY_OPTIONS.issuer,
    audience: JWT_VERIFY_OPTIONS.audience,
  })
  const reqStrict = { headers: { authorization: `Bearer ${strictToken}` } }
  await optionalAuth(reqStrict, mockRes(), () => { nextCount++ })
  assert.equal(nextCount, 2)
  assert.equal(reqStrict.user?.role, 'admin')
})

test('markRead closes IDOR: customers cannot mark global notifications (user_id IS NULL)', async () => {
  const executedSql = []
  activeQueryImpl = async (sql, params) => {
    executedSql.push({ sql, params })
    return { rows: [] }
  }

  const customerReq = { params: { id: NOTIF_UUID }, user: { id: SAMPLE_UUID, role: 'user' } }
  const customerRes = mockRes()
  await markRead(customerReq, customerRes, () => {})
  assert.equal(customerRes.statusCode, 404)
  assert.match(executedSql[0].sql, /WHERE id = \$1 AND user_id = \$2/)
  assert.doesNotMatch(executedSql[0].sql, /user_id IS NULL/)

  const adminReq = { params: { id: NOTIF_UUID }, user: { id: SAMPLE_UUID, role: 'admin' } }
  const adminRes = mockRes()
  await markRead(adminReq, adminRes, () => {})
  assert.match(executedSql[1].sql, /WHERE id = \$1 AND \(user_id = \$2 OR user_id IS NULL\)/)
})

test('projectProduct strips internal warehouse fields for public users and preserves them for staff', () => {
  const dbRow = {
    id: SAMPLE_UUID,
    sku: 'ANT-003',
    name: 'Amoxicilina 500mg',
    description: 'Antibiótico de amplio espectro',
    category: 'Antibióticos',
    price: 420,
    stock: 25,
    low_stock_threshold: 15,
    emoji: '💊',
    lot_number: 'LOT-2026-034',
    expiry_date: '2027-01-15',
    supplier: 'FarmaPlus Import',
    requires_prescription: true,
    is_active: true,
    image_url: null,
    active_ingredient: 'Amoxicilina Trihidratada 500 mg',
    presentation: 'Caja x 21 cápsulas',
    indications: 'Infecciones bacterianas',
    dosage_form: 'Cápsulas',
    strength: '500mg',
    dci_id: 'dci-amox',
  }

  const publicObj = projectProduct(dbRow, false)
  assert.equal('lot_number' in publicObj, false)
  assert.equal('expiry_date' in publicObj, false)
  assert.equal('low_stock_threshold' in publicObj, false)
  assert.equal('supplier' in publicObj, false)
  assert.equal('stock' in publicObj, false)
  assert.equal(publicObj.in_stock, true)
  assert.equal(publicObj.low_stock, false)
  assert.equal(publicObj.max_order_qty, 10)

  const lowObj = projectProduct({ ...dbRow, stock: 4 }, false)
  assert.equal(lowObj.in_stock, true)
  assert.equal(lowObj.low_stock, true)
  assert.equal(lowObj.max_order_qty, 4)

  const outObj = projectProduct({ ...dbRow, stock: 0 }, false)
  assert.equal(outObj.in_stock, false)
  assert.equal(outObj.low_stock, false)
  assert.equal(outObj.max_order_qty, 0)

  const staffObj = projectProduct(dbRow, true)
  assert.equal(staffObj.lot_number, 'LOT-2026-034')
  assert.equal(staffObj.expiry_date, '2027-01-15')
  assert.equal(staffObj.low_stock_threshold, 15)
  assert.equal(staffObj.supplier, 'FarmaPlus Import')
  assert.equal(staffObj.stock, 25)
})
