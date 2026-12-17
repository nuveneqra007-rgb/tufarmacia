import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { TAX_RATE, DEMO_USERS } from '../data/datos.js'
import {
  hasRemoteBackend,
  authApi,
  productsApi,
  ordersApi,
  getSeededProducts,
  getSeededOrders,
  normalizeProduct,
  reconcileCatalogImages,
  normalizeOrder,
  appendInventoryMovement,
} from '../services/api.js'

import {
  hashPasswordClient,
  sanitizeStoredUsers,
  isProductInStock,
  getProductMaxOrderQty,
} from '../utils/authHelpers.js'

const AppContext = createContext(null)

function getRegisteredUsers() {
  try {
    const raw = JSON.parse(localStorage.getItem('tf_users') || '[]')
    const { users, hadLegacyPlaintext } = sanitizeStoredUsers(raw)
    if (hadLegacyPlaintext) {
      localStorage.setItem('tf_users', JSON.stringify(users))
    }
    return users
  } catch {
    return []
  }
}
function saveRegisteredUsers(users) {
  const { users: clean } = sanitizeStoredUsers(users)
  localStorage.setItem('tf_users', JSON.stringify(clean))
}

export function AppProvider({ children }) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('tf_user')
      return saved ? JSON.parse(saved) : null
    } catch { return null }
  })

  useEffect(() => {
    const onForceLogout = () => setUser(null)
    window.addEventListener('auth:logout', onForceLogout)
    return () => window.removeEventListener('auth:logout', onForceLogout)
  }, [])

  // ── Products ──────────────────────────────────────────────────────────────
  const [products, setProducts] = useState(() => getSeededProducts())
  const [loadingProducts, setLoadingProducts] = useState(hasRemoteBackend)
  const [productsError, setProductsError] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem('tf_products', JSON.stringify(products))
    } catch {
      // ignorar si el navegador restringe cuota de almacenamiento
    }
  }, [products])

  // Sincronizar si InventoryPanel actualiza el stock vía API/localStorage
  useEffect(() => {
    const syncProducts = () => setProducts(getSeededProducts())
    window.addEventListener('tf:products-updated', syncProducts)
    return () => window.removeEventListener('tf:products-updated', syncProducts)
  }, [])

  const refreshProducts = useCallback(async () => {
    if (!hasRemoteBackend) {
      setProductsError(null)
      setLoadingProducts(false)
      setProducts(getSeededProducts())
      return
    }
    setLoadingProducts(true)
    setProductsError(null)
    try {
      const res = await productsApi.getAll()
      const list = Array.isArray(res) ? res : (res?.data || [])
      if (list.length) setProducts(reconcileCatalogImages(list))
    } catch {
      setProductsError('No pudimos sincronizar el inventario en vivo. Mostrando catálogo local verificado.')
    } finally {
      setLoadingProducts(false)
    }
  }, [])

  // Si existe backend remoto (VITE_API_URL), hidratar catálogo acorde al rol activo (público vs. staff)
  const userRole = user?.role || null
  useEffect(() => {
    if (!hasRemoteBackend) return undefined
    let active = true
    productsApi.getAll()
      .then(res => {
        if (!active) return
        const list = Array.isArray(res) ? res : (res?.data || [])
        if (list.length) setProducts(reconcileCatalogImages(list))
        setProductsError(null)
      })
      .catch(() => {
        if (!active) return
        setProductsError('No pudimos sincronizar el inventario en vivo. Mostrando catálogo local verificado.')
      })
      .finally(() => {
        if (active) setLoadingProducts(false)
      })
    return () => { active = false }
  }, [userRole])

  const addProduct = useCallback(async (product) => {
    if (hasRemoteBackend) {
      const payload = {
        sku: product.sku,
        name: product.name,
        description: product.desc || product.description || '',
        category: product.cat || product.category || 'Analgésicos',
        price: Number(product.price),
        stock: Number(product.stock),
        low_stock_threshold: Number(product.lowStockThreshold || 15),
        lot_number: product.lote || product.lot_number || '',
        expiry_date: product.expiry || product.expiry_date || null,
        supplier: product.proveedor || product.supplier || 'Laboratorio Certificado',
        requires_prescription: Boolean(product.requiresPrescription),
      }
      const created = await productsApi.create(payload)
      const rawCreated = created?.data || created
      let reconciledItem = null
      setProducts(prev => {
        const next = reconcileCatalogImages([...prev, rawCreated])
        reconciledItem = next[next.length - 1]
        return next
      })
      return reconciledItem || normalizeProduct(rawCreated, products)
    }
    let createdItem = null
    setProducts(prev => {
      const newId = prev.length ? Math.max(...prev.map(p => Number(p.id) || 0)) + 1 : 1
      const next = reconcileCatalogImages([...prev, { ...product, id: newId }])
      createdItem = next[next.length - 1]
      return next
    })
    return createdItem
  }, [products])

  const updateProduct = useCallback(async (id, data) => {
    if (hasRemoteBackend) {
      const payload = {
        sku: data.sku,
        name: data.name,
        description: data.desc || data.description || '',
        category: data.cat || data.category || 'Analgésicos',
        price: Number(data.price),
        stock: Number(data.stock),
        low_stock_threshold: Number(data.lowStockThreshold || 15),
        lot_number: data.lote || data.lot_number || '',
        expiry_date: data.expiry || data.expiry_date || null,
        supplier: data.proveedor || data.supplier || 'Laboratorio Certificado',
        requires_prescription: Boolean(data.requiresPrescription),
      }
      await productsApi.update(id, payload)
    }
    setProducts(prev => reconcileCatalogImages(prev.map(p => (p.id === id ? { ...p, ...data } : p))))
  }, [])

  const deleteProduct = useCallback(async (id) => {
    if (hasRemoteBackend) {
      await productsApi.delete(id)
    }
    setProducts(prev => reconcileCatalogImages(prev.filter(p => p.id !== id)))
  }, [])

  const lowStockProducts = products.filter(
    p => p.low_stock ?? (Number(p.stock) > 0 && Number(p.stock) <= (p.lowStockThreshold || 15))
  )
  const outOfStockProducts = products.filter(p => !isProductInStock(p))

  // ── Cart ──────────────────────────────────────────────────────────────────
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('tf_cart')
      const seeded = getSeededProducts()
      return saved ? JSON.parse(saved).map(i => normalizeProduct(i, seeded)) : []
    } catch { return [] }
  })

  useEffect(() => {
    localStorage.setItem('tf_cart', JSON.stringify(cart))
  }, [cart])

  const addToCart = useCallback((product, qtyToAdd = 1) => {
    if (!product || !isProductInStock(product)) return false
    const maxQty = getProductMaxOrderQty(product)
    const currentItem = cart.find(i => i.id === product.id)
    const currentQty = currentItem ? currentItem.qty : 0
    if (currentQty + qtyToAdd > maxQty) return false

    setCart(prev => {
      const existing = prev.find(i => i.id === product.id)
      if (existing) {
        if (existing.qty + qtyToAdd > maxQty) return prev
        return prev.map(i => i.id === product.id ? { ...i, qty: i.qty + qtyToAdd } : i)
      }
      if (qtyToAdd > maxQty) return prev
      return [...prev, { ...normalizeProduct(product, products), qty: qtyToAdd }]
    })
    return true
  }, [cart, products])

  const removeFromCart = useCallback((id) => {
    setCart(prev => prev.filter(i => i.id !== id))
  }, [])

  const changeQty = useCallback((id, delta) => {
    setCart(prev => {
      const updated = prev.map(i => {
        if (i.id !== id) return i
        const product = products.find(p => p.id === id)
        const maxQty = product ? getProductMaxOrderQty(product) : getProductMaxOrderQty(i) || 999
        const newQty = Math.min(Math.max(0, i.qty + delta), maxQty)
        return { ...i, qty: newQty }
      })
      return updated.filter(i => i.qty > 0)
    })
  }, [products])

  const clearCart = useCallback(() => setCart([]), [])

  const cartSubtotal = cart.reduce((s, i) => s + i.price * i.qty, 0)
  const cartTax = cartSubtotal * TAX_RATE
  const cartTotal = cartSubtotal + cartTax
  const cartCount = cart.reduce((s, i) => s + i.qty, 0)

  // ── Orders ────────────────────────────────────────────────────────────────
  const [orders, setOrders] = useState(() => getSeededOrders())

  useEffect(() => {
    localStorage.setItem('tf_orders', JSON.stringify(orders))
  }, [orders])

  useEffect(() => {
    const syncOrders = () => setOrders(getSeededOrders())
    window.addEventListener('tf:orders-updated', syncOrders)
    return () => window.removeEventListener('tf:orders-updated', syncOrders)
  }, [])

  useEffect(() => {
    if (!hasRemoteBackend || !user) return
    ordersApi.getMyOrders()
      .then(res => {
        const list = Array.isArray(res) ? res : (res?.data || [])
        if (list.length) setOrders(list.map(normalizeOrder))
      })
      .catch(() => {})
  }, [user])

  const placeOrder = useCallback(async (orderData) => {
    if (hasRemoteBackend) {
      const payload = {
        ...orderData,
        items: (orderData.items || []).map(i => ({
          productId: i.productId || i.id,
          quantity: Number(i.quantity ?? i.qty ?? 1),
        })),
      }
      const res = await ordersApi.create(payload)
      const remoteOrder = normalizeOrder(res?.data || res)
      setOrders(prev => [remoteOrder, ...prev])
      setProducts(prev => prev.map(p => {
        const item = orderData.items.find(i => i.id === p.id)
        if (!item) return p
        if (typeof p.stock === 'number') {
          const nextStock = Math.max(0, p.stock - item.qty)
          return {
            ...p,
            stock: nextStock,
            in_stock: nextStock > 0,
            max_order_qty: Math.min(nextStock, 10),
          }
        }
        const nextMax = Math.max(0, getProductMaxOrderQty(p) - item.qty)
        return {
          ...p,
          max_order_qty: nextMax,
          in_stock: nextMax > 0,
        }
      }))
      return remoteOrder
    }

    const orderNum = `#TF-${String(Date.now()).slice(-4)}`
    const order = normalizeOrder({
      id: orderNum,
      order_number: orderNum,
      ...orderData,
      date: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'Pendiente',
    })
    setOrders(prev => [order, ...prev])
    setProducts(prev => prev.map(p => {
      const item = orderData.items.find(i => i.id === p.id)
      if (!item) return p
      const nextStock = Math.max(0, p.stock - item.qty)
      appendInventoryMovement({
        id: `mov_${Date.now()}_${p.id}`,
        product_id: p.id,
        product_name: p.name,
        type: 'sale',
        quantity: -item.qty,
        stock_before: p.stock,
        stock_after: nextStock,
        notes: `Orden ${orderNum}${orderData.prescriptionRef ? ` · Rx ${orderData.prescriptionRef}` : ''}`,
        created_at: new Date().toISOString(),
      })
      return { ...p, stock: nextStock }
    }))
    return order
  }, [])

  const updateOrderStatus = useCallback((id, status) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o))
  }, [])

  // ── Registered users list (for admin) ─────────────────────────────────────
  const [registeredUsers, setRegisteredUsers] = useState(() => getRegisteredUsers())

  const refreshUsers = useCallback(() => {
    setRegisteredUsers(getRegisteredUsers())
  }, [])

  // ── Auth actions ──────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    if (hasRemoteBackend) {
      try {
        const res = await authApi.login(email, password)
        if (res?.token && res?.user) {
          localStorage.setItem('tf_token', res.token)
          localStorage.setItem('tf_user', JSON.stringify(res.user))
          setUser(res.user)
          return { success: true, user: res.user }
        }
      } catch (err) {
        return { success: false, error: err.message || 'Credenciales incorrectas' }
      }
    }

    const demo = DEMO_USERS.find(u => u.email === email && u.password === password)
    if (demo) {
      const userData = { id: `demo_${demo.role}`, name: demo.name, email: demo.email, role: demo.role, isDemo: true, joinedAt: new Date().toISOString() }
      localStorage.setItem('tf_user', JSON.stringify(userData))
      setUser(userData)
      return { success: true, user: userData }
    }
    const registered = getRegisteredUsers()
    const inputHash = await hashPasswordClient(password)
    const found = registered.find(u => u.email === email && u.passwordHash && u.passwordHash === inputHash)
    if (found) {
      const userData = { id: found.id, name: found.name, email: found.email, role: found.role, joinedAt: found.joinedAt }
      localStorage.setItem('tf_user', JSON.stringify(userData))
      setUser(userData)
      return { success: true, user: userData }
    }
    return { success: false, error: 'Credenciales incorrectas' }
  }, [])

  const register = useCallback(async (name, email, password) => {
    if (hasRemoteBackend) {
      try {
        const res = await authApi.register(name, email, password)
        if (res?.token && res?.user) {
          localStorage.setItem('tf_token', res.token)
          localStorage.setItem('tf_user', JSON.stringify(res.user))
          setUser(res.user)
          return { success: true, user: res.user }
        }
      } catch (err) {
        return { success: false, error: err.message || 'No se pudo crear la cuenta' }
      }
    }

    const registered = getRegisteredUsers()
    if (registered.find(u => u.email === email) || DEMO_USERS.find(u => u.email === email)) {
      return { success: false, error: 'Este correo ya está registrado' }
    }
    const passwordHash = await hashPasswordClient(password)
    const newUser = {
      id: `user_${Date.now()}`,
      name, email, passwordHash, role: 'user',
      joinedAt: new Date().toISOString(),
    }
    const nextRegistered = [...registered, newUser]
    saveRegisteredUsers(nextRegistered)
    setRegisteredUsers(nextRegistered)
    const userData = { id: newUser.id, name, email, role: 'user', joinedAt: newUser.joinedAt }
    localStorage.setItem('tf_user', JSON.stringify(userData))
    setUser(userData)
    return { success: true, user: userData }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('tf_token')
    localStorage.removeItem('tf_user')
    setUser(null)
  }, [])

  // ── Product clinical detail drawer state ──────────────────────────────────
  const [selectedProduct, setSelectedProduct] = useState(null)

  // ── Toasts ────────────────────────────────────────────────────────────────
  const [toasts, setToasts] = useState([])

  const showToast = useCallback((message, type = 'green') => {
    const id = Date.now() + Math.random()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])

  return (
    <AppContext.Provider value={{
      products, loadingProducts, productsError, refreshProducts,
      addProduct, updateProduct, deleteProduct,
      lowStockProducts, outOfStockProducts,
      selectedProduct, setSelectedProduct,
      cart, addToCart, removeFromCart, changeQty, clearCart,
      cartSubtotal, cartTax, cartTotal, cartCount, TAX_RATE,
      orders, placeOrder, updateOrderStatus,
      user, login, register, logout, registeredUsers, refreshUsers,
      toasts, showToast,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
