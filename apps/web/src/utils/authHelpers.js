// Pure authentication & public-catalog helpers (browser + Node WebCrypto compatible)

export async function hashPasswordClient(password) {
  const input = String(password ?? '')
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error('Web Crypto API no disponible en este entorno')
  }
  const bytes = new TextEncoder().encode(input)
  const digest = await subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export function sanitizeStoredUsers(rawUsers) {
  if (!Array.isArray(rawUsers)) {
    return { users: [], hadLegacyPlaintext: false }
  }
  let hadLegacyPlaintext = false
  const users = rawUsers
    .filter(u => u && typeof u === 'object')
    .map(u => {
      if (Object.prototype.hasOwnProperty.call(u, 'password')) {
        hadLegacyPlaintext = true
        const sanitized = { ...u }
        delete sanitized.password
        return sanitized
      }
      return u
    })
  return { users, hadLegacyPlaintext }
}

export function validateRegistrationPassword(password) {
  const value = String(password ?? '')
  if (value.length < 8) {
    return { valid: false, error: 'Mínimo 8 caracteres' }
  }
  if (value.length > 72) {
    return { valid: false, error: 'Máximo 72 caracteres' }
  }
  if (!/[A-Za-z]/.test(value)) {
    return { valid: false, error: 'Debe incluir al menos una letra' }
  }
  if (!/\d/.test(value)) {
    return { valid: false, error: 'Debe incluir al menos un número' }
  }
  return { valid: true, error: null }
}

export function isProductInStock(product) {
  if (!product) return false
  if (typeof product.in_stock === 'boolean') return product.in_stock
  return Number(product.stock ?? 0) > 0
}

export function getProductMaxOrderQty(product) {
  if (!product) return 0
  if (product.max_order_qty !== undefined && product.max_order_qty !== null) {
    return Math.max(0, Number(product.max_order_qty) || 0)
  }
  if (product.stock !== undefined && product.stock !== null) {
    return Math.max(0, Number(product.stock) || 0)
  }
  return isProductInStock(product) ? 10 : 0
}
