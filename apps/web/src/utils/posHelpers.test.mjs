import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatLotCount,
  formatOrderCount,
  formatReceiptCount,
  formatLineCount,
  formatProductCount,
  computeCashChange,
} from './posHelpers.js'

test('Spanish singular/plural formatting for ERP KPIs and counters', () => {
  assert.equal(formatLotCount(0), '0 lotes')
  assert.equal(formatLotCount(1), '1 lote')
  assert.equal(formatLotCount(14), '14 lotes')

  assert.equal(formatOrderCount(0), '0 órdenes')
  assert.equal(formatOrderCount(1), '1 orden')
  assert.equal(formatOrderCount(5), '5 órdenes')

  assert.equal(formatReceiptCount(1), '1 comprobante activo')
  assert.equal(formatReceiptCount(3), '3 comprobantes activos')

  assert.equal(formatLineCount(1), '1 línea')
  assert.equal(formatLineCount(4), '4 líneas')

  assert.equal(formatProductCount(1), '1 producto')
  assert.equal(formatProductCount(20), '20 productos')
})

test('computeCashChange handles empty input, exact tender, overpayment, shortfall, and invalid strings', () => {
  const empty = computeCashChange('', 850.5)
  assert.deepEqual(empty, {
    hasInput: false,
    valid: true,
    received: 0,
    change: 0,
    shortfall: 0,
  })

  const exact = computeCashChange('850.50', 850.5)
  assert.equal(exact.valid, true)
  assert.equal(exact.change, 0)
  assert.equal(exact.shortfall, 0)

  const over = computeCashChange('1,000', 850.5)
  assert.equal(over.valid, true)
  assert.equal(over.received, 1000)
  assert.equal(over.change, 149.5)
  assert.equal(over.shortfall, 0)

  const under = computeCashChange('500', 850.5)
  assert.equal(under.valid, true)
  assert.equal(under.change, 0)
  assert.equal(under.shortfall, 350.5)

  const decimalComma = computeCashChange('900,75', 850.5)
  assert.equal(decimalComma.valid, true)
  assert.equal(decimalComma.change, 50.25)

  const invalid = computeCashChange('-100', 500)
  assert.equal(invalid.hasInput, true)
  assert.equal(invalid.valid, false)

  const nanInput = computeCashChange('abc', 500)
  assert.equal(nanInput.hasInput, true)
  assert.equal(nanInput.valid, false)
})
