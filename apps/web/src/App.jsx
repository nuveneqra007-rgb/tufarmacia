import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { isStaffRole } from '@tufarmacia/shared'
import { useApp } from './context/AppContext.jsx'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import ProductDetailModal from './components/ProductDetailModal.jsx'
import Home from './pages/Home.jsx'
import Products from './pages/Products.jsx'
import Admin from './pages/Admin.jsx'
import Cart from './components/Cart.jsx'
import Login from './components/Login.jsx'
import Contact from './pages/Contact.jsx'
import Checkout from './pages/Checkout.jsx'
import OrderHistory from './pages/OrderHistory.jsx'
import {
  IconCheck,
  IconAlert,
  IconX,
  IconShield,
} from './components/Icons.jsx'

// ── Protected routes (habilita los 4 roles de personal del backend PostgreSQL) ─
function AdminRoute({ children }) {
  const { user } = useApp()
  if (!user) return <Navigate to="/login" replace />
  if (!isStaffRole(user.role)) return <Navigate to="/" replace />
  return children
}

function PrivateRoute({ children }) {
  const { user } = useApp()
  if (!user) return <Navigate to="/login" replace />
  return children
}

// ── Scroll to top on route change ─────────────────────────────────────────────
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [pathname])
  return null
}

// ── Toast renderer ────────────────────────────────────────────────────────────
function ToastContainer() {
  const { toasts } = useApp()
  const renderIcon = (type) => {
    if (type === 'red') return <IconX size={15} />
    if (type === 'orange') return <IconAlert size={15} />
    if (type === 'blue') return <IconShield size={15} />
    return <IconCheck size={15} />
  }

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span style={{ display: 'inline-flex', flexShrink: 0 }}>{renderIcon(t.type)}</span>
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}

export default function App() {
  const { pathname } = useLocation()
  const isAdminRoute = pathname.startsWith('/admin')

  return (
    <>
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      {!isAdminRoute && <Navbar />}
      <ToastContainer />
      <ProductDetailModal />
      <ScrollToTop />
      <main id="main-content">
        <Routes>
          <Route path="/"         element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/cart"     element={<Cart />} />
          <Route path="/checkout" element={<PrivateRoute><Checkout /></PrivateRoute>} />
          <Route path="/orders"   element={<PrivateRoute><OrderHistory /></PrivateRoute>} />
          <Route path="/admin"    element={<AdminRoute><Admin /></AdminRoute>} />
          <Route path="/login"    element={<Login mode="login" />} />
          <Route path="/register" element={<Login mode="register" />} />
          <Route path="/contact"  element={<Contact />} />
          <Route path="*"         element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isAdminRoute && <Footer />}
    </>
  )
}
