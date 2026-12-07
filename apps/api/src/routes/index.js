const express    = require('express')
const rateLimit  = require('express-rate-limit')
const { authenticate, requireAdmin } = require('../middleware/auth')

const { register, login, me, updateMe, changePassword, registerValidations, loginValidations } = require('../controllers/authController')
const { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getProductStats, productValidations } = require('../controllers/productsController')
const { createOrder, getMyOrders, getOrder, getAllOrders, updateOrderStatus, getAdminStats } = require('../controllers/ordersController')
const { getUsers, toggleUserStatus } = require('../controllers/usersController')
const { getMovements, restockProduct, adjustInventory, getStockAlerts, getInventorySummary } = require('../controllers/inventoryController')
const { getNotifications, markRead, markAllRead, getUnreadCount } = require('../controllers/notificationsController')
const { downloadInvoice, previewInvoice } = require('../controllers/invoiceController')

const router = express.Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  message: { error: 'Demasiados intentos. Espera 15 minutos.' },
  standardHeaders: true, legacyHeaders: false,
})

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 300,
  message: { error: 'Límite de solicitudes alcanzado. Intenta nuevamente en unos minutos.' },
  standardHeaders: true, legacyHeaders: false,
})

router.use(apiLimiter)

// AUTH
router.post('/auth/register',         authLimiter, registerValidations, register)
router.post('/auth/login',            authLimiter, loginValidations,    login)
router.get( '/auth/me',               authenticate, me)
router.patch('/auth/me',              authenticate, updateMe)
router.patch('/auth/change-password', authenticate, changePassword)

// PRODUCTS (públicos + stats antes de :id para evitar colisión de ruta)
router.get('/products/stats', authenticate, requireAdmin, getProductStats)
router.get('/products',       getProducts)
router.get('/products/:id',   getProduct)

// ORDERS (autenticado)
router.post('/orders',                    authenticate, createOrder)
router.get( '/orders',                    authenticate, getMyOrders)
router.get( '/orders/:id',                authenticate, getOrder)
router.get( '/orders/:id/invoice',        authenticate, downloadInvoice)
router.get( '/orders/:id/invoice/preview',authenticate, previewInvoice)

// NOTIFICATIONS (autenticado)
router.get(  '/notifications',             authenticate, getNotifications)
router.get(  '/notifications/unread-count',authenticate, getUnreadCount)
router.patch('/notifications/read-all',    authenticate, markAllRead)
router.patch('/notifications/:id/read',    authenticate, markRead)

// ADMIN — stats & dashboard
router.get('/admin/stats',             authenticate, requireAdmin, getAdminStats)

// ADMIN — products CRUD
router.post(  '/products',     authenticate, requireAdmin, productValidations, createProduct)
router.put(   '/products/:id', authenticate, requireAdmin, productValidations, updateProduct)
router.delete('/products/:id', authenticate, requireAdmin, deleteProduct)

// ADMIN — orders
router.get(  '/admin/orders',              authenticate, requireAdmin, getAllOrders)
router.patch('/admin/orders/:id/status',   authenticate, requireAdmin, updateOrderStatus)
router.get(  '/admin/orders/:id/invoice',  authenticate, requireAdmin, downloadInvoice)

// ADMIN — users
router.get(  '/admin/users',              authenticate, requireAdmin, getUsers)
router.patch('/admin/users/:id/toggle',   authenticate, requireAdmin, toggleUserStatus)

// ADMIN — inventario automático
router.get( '/admin/inventory/summary',   authenticate, requireAdmin, getInventorySummary)
router.get( '/admin/inventory/movements', authenticate, requireAdmin, getMovements)
router.get( '/admin/inventory/alerts',    authenticate, requireAdmin, getStockAlerts)
router.post('/admin/inventory/restock',   authenticate, requireAdmin, restockProduct)
router.post('/admin/inventory/adjust',    authenticate, requireAdmin, adjustInventory)

module.exports = router
