const express    = require('express')
const rateLimit  = require('express-rate-limit')
const { authenticate, requireAdmin, requireRole, optionalAuth, validateUuidParam } = require('../middleware/auth')
const { blockDemoMutation, isDemoUser } = require('../middleware/demoGuard')

const { register, login, me, updateMe, changePassword, registerValidations, loginValidations } = require('../controllers/authController')
const { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getProductStats, productValidations } = require('../controllers/productsController')
const { createOrder, getMyOrders, getOrder, getAllOrders, updateOrderStatus, getAdminStats } = require('../controllers/ordersController')
const { getUsers, toggleUserStatus } = require('../controllers/usersController')
const { getMovements, restockProduct, adjustInventory, getStockAlerts, getInventorySummary } = require('../controllers/inventoryController')
const { getNotifications, markRead, markAllRead, getUnreadCount } = require('../controllers/notificationsController')
const { downloadInvoice, previewInvoice } = require('../controllers/invoiceController')

const router = express.Router()

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { error: 'Límite de solicitudes alcanzado. Intenta nuevamente en unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Demasiados intentos de autenticación. Espera 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { error: 'Demasiadas operaciones de escritura. Espera unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const demoOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skip: (req) => !isDemoUser(req.user),
  message: {
    code: 'DEMO_RATE_LIMITED',
    error: 'Entorno demo controlado: máximo 5 pedidos de prueba cada 15 minutos por IP.',
  },
  standardHeaders: true,
  legacyHeaders: false,
})

router.use(apiLimiter)

// AUTH
router.post('/auth/register',         authLimiter, registerValidations, register)
router.post('/auth/login',            authLimiter, loginValidations,    login)
router.get( '/auth/me',               authenticate, me)
router.patch('/auth/me',              authenticate, blockDemoMutation('editar el perfil de la cuenta demo'), updateMe)
router.patch('/auth/change-password', authenticate, blockDemoMutation('cambiar la contraseña de la cuenta demo'), changePassword)

// PRODUCTS (públicos + stats antes de :id para evitar colisión de ruta)
router.get('/products/stats', authenticate, requireAdmin, getProductStats)
router.get('/products',       optionalAuth, getProducts)
router.get('/products/:id',   optionalAuth, validateUuidParam('id'), getProduct)

// ORDERS (autenticado + protección demo controlada)
router.post('/orders',                     authenticate, writeLimiter, demoOrderLimiter, createOrder)
router.get( '/orders',                     authenticate, getMyOrders)
router.get( '/orders/:id',                 authenticate, validateUuidParam('id'), getOrder)
router.get( '/orders/:id/invoice',         authenticate, validateUuidParam('id'), downloadInvoice)
router.get( '/orders/:id/invoice/preview', authenticate, validateUuidParam('id'), previewInvoice)

// NOTIFICATIONS (autenticado)
router.get(  '/notifications',              authenticate, getNotifications)
router.get(  '/notifications/unread-count', authenticate, getUnreadCount)
router.patch('/notifications/read-all',     authenticate, markAllRead)
router.patch('/notifications/:id/read',     authenticate, validateUuidParam('id'), markRead)

// ADMIN — stats & dashboard
router.get('/admin/stats', authenticate, requireAdmin, getAdminStats)

// ADMIN — products CRUD (solo admin/super_admin + protegido contra vandalismo en entorno demo)
router.post(  '/products',     authenticate, requireRole('admin', 'super_admin'), writeLimiter, blockDemoMutation('crear productos en el catálogo'), productValidations, createProduct)
router.put(   '/products/:id', authenticate, requireRole('admin', 'super_admin'), writeLimiter, validateUuidParam('id'), blockDemoMutation('modificar ficha o precio del catálogo'), productValidations, updateProduct)
router.delete('/products/:id', authenticate, requireRole('admin', 'super_admin'), writeLimiter, validateUuidParam('id'), blockDemoMutation('eliminar productos del catálogo'), deleteProduct)

// ADMIN — orders
router.get(  '/admin/orders',              authenticate, requireAdmin, getAllOrders)
router.patch('/admin/orders/:id/status',   authenticate, requireAdmin, writeLimiter, validateUuidParam('id'), updateOrderStatus)
router.get(  '/admin/orders/:id/invoice',  authenticate, requireAdmin, validateUuidParam('id'), downloadInvoice)

// ADMIN — users (solo admin/super_admin + suspensión bloqueada en entorno demo)
router.get(  '/admin/users',              authenticate, requireRole('admin', 'super_admin'), getUsers)
router.patch('/admin/users/:id/toggle',   authenticate, requireRole('admin', 'super_admin'), writeLimiter, validateUuidParam('id'), blockDemoMutation('suspender o reactivar usuarios'), toggleUserStatus)

// ADMIN — inventario (escritura restringida a admin/super_admin y protegida en entorno demo)
router.get( '/admin/inventory/summary',   authenticate, requireAdmin, getInventorySummary)
router.get( '/admin/inventory/movements', authenticate, requireAdmin, getMovements)
router.get( '/admin/inventory/alerts',    authenticate, requireAdmin, getStockAlerts)
router.post('/admin/inventory/restock',   authenticate, requireRole('admin', 'super_admin'), writeLimiter, blockDemoMutation('reponer stock del inventario'), restockProduct)
router.post('/admin/inventory/adjust',    authenticate, requireRole('admin', 'super_admin'), writeLimiter, blockDemoMutation('ajustar stock del inventario'), adjustInventory)

module.exports = router
