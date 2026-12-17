import test from 'node:test'
import assert from 'node:assert/strict'
import {
  hashPasswordClient,
  sanitizeStoredUsers,
  validateRegistrationPassword,
  isProductInStock,
  getProductMaxOrderQty,
} from './authHelpers.js'

test('hashPasswordClient produces deterministic 64-char SHA-256 hex digest', async () => {
  const hashA = await hashPasswordClient('Clinica2026')
  const hashB = await hashPasswordClient('Clinica2026')
  const hashC = await hashPasswordClient('OtraClave99')
  assert.equal(hashA.length, 64)
  assert.match(hashA, /^[0-9a-f]{64}$/)
  assert.equal(hashA, hashB)
  assert.notEqual(hashA, hashC)
  assert.notEqual(hashA, 'Clinica2026')
})

test('sanitizeStoredUsers strips legacy plaintext password fields', () => {
  const { users, hadLegacyPlaintext } = sanitizeStoredUsers([
    { id: 'u1', email: 'a@test.com', password: 'secret', role: 'user' },
    { id: 'u2', email: 'b@test.com', passwordHash: 'abc123', role: 'user' },
  ])
  assert.equal(hadLegacyPlaintext, true)
  assert.equal('password' in users[0], false)
  assert.equal(users[1].passwordHash, 'abc123')

  const cleanRun = sanitizeStoredUsers(users)
  assert.equal(cleanRun.hadLegacyPlaintext, false)
})

test('validateRegistrationPassword matches backend rules (>=8 chars, 1 letter, 1 digit)', () => {
  assert.equal(validateRegistrationPassword('abc123').valid, false)
  assert.equal(validateRegistrationPassword('abcdefgh').valid, false)
  assert.equal(validateRegistrationPassword('12345678').valid, false)
  assert.equal(validateRegistrationPassword('Clinica1').valid, true)
})

test('public product stock helpers support both projected public payloads and full staff payloads', () => {
  const publicInStock = { id: 'p1', in_stock: true, low_stock: false, max_order_qty: 10 }
  const publicOut = { id: 'p2', in_stock: false, low_stock: false, max_order_qty: 0 }
  const staffFull = { id: 'p3', stock: 48 }
  const staffOut = { id: 'p4', stock: 0 }

  assert.equal(isProductInStock(publicInStock), true)
  assert.equal(getProductMaxOrderQty(publicInStock), 10)

  assert.equal(isProductInStock(publicOut), false)
  assert.equal(getProductMaxOrderQty(publicOut), 0)

  assert.equal(isProductInStock(staffFull), true)
  assert.equal(getProductMaxOrderQty(staffFull), 48)

  assert.equal(isProductInStock(staffOut), false)
  assert.equal(getProductMaxOrderQty(staffOut), 0)
})
