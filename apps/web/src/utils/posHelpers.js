/**
 * Pure formatting and calculation helpers for the TuFarmacia ERP / POS console.
 */

/**
 * Formats an exact Spanish singular/plural count label.
 * @param {number} count
 * @param {string} singular
 * @param {string} plural
 * @returns {string}
 */
export function pluralizeEs(count, singular, plural) {
  const safe = Number.isFinite(Number(count)) ? Number(count) : 0
  return `${safe} ${safe === 1 ? singular : plural}`
}

export function formatLotCount(count) {
  return pluralizeEs(count, 'lote', 'lotes')
}

export function formatOrderCount(count) {
  return pluralizeEs(count, 'orden', 'órdenes')
}

export function formatReceiptCount(count) {
  return pluralizeEs(count, 'comprobante activo', 'comprobantes activos')
}

export function formatLineCount(count) {
  return pluralizeEs(count, 'línea', 'líneas')
}

export function formatProductCount(count) {
  return pluralizeEs(count, 'producto', 'productos')
}

/**
 * Computes live cash change (RD$) for the POS counter.
 * Leaving the input empty is valid and never blocks dispensing.
 *
 * @param {string|number} receivedRaw
 * @param {number} total
 * @returns {{ hasInput: boolean, valid: boolean, received: number, change: number, shortfall: number }}
 */
export function computeCashChange(receivedRaw, total) {
  const safeTotal = Math.max(0, Number(total) || 0)
  const raw = String(receivedRaw ?? '').trim()

  if (!raw) {
    return {
      hasInput: false,
      valid: true,
      received: 0,
      change: 0,
      shortfall: 0,
    }
  }

  // Allow Dominican/Spanish numeric input: strip currency symbols, spaces, and thousands commas
  let normalized = raw.replace(/[RD$\s]/gi, '')
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/,/g, '')
  } else if (normalized.includes(',') && !normalized.includes('.')) {
    const parts = normalized.split(',')
    // Treat single comma with 1-2 trailing digits as decimal separator; otherwise thousands separator
    normalized = parts.length === 2 && parts[1].length <= 2
      ? `${parts[0]}.${parts[1]}`
      : normalized.replace(/,/g, '')
  }

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return {
      hasInput: true,
      valid: false,
      received: 0,
      change: 0,
      shortfall: 0,
    }
  }

  const diff = Math.round((parsed - safeTotal) * 100) / 100

  return {
    hasInput: true,
    valid: true,
    received: parsed,
    change: diff >= 0 ? diff : 0,
    shortfall: diff < 0 ? Math.abs(diff) : 0,
  }
}
