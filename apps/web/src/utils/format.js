const currencyFormatter = new Intl.NumberFormat('es-DO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatCurrencyRD(amount) {
  return `RD$${currencyFormatter.format(Number(amount) || 0)}`
}

export function formatDateLocal(dateStr) {
  if (!dateStr) return '—'
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    const [yyyy, mm, dd] = dateStr.trim().split('-')
    return `${dd}/${mm}/${yyyy}`
  }
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '—'
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

export function getLotCode(product) {
  return product?.lotNumber || product?.lot_number || product?.lote || product?.batch_number || ''
}

export function getExpiryRaw(product) {
  return product?.expiryDate || product?.expiry_date || product?.expiry || null
}
