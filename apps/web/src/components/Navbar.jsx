import { useState, useEffect, useRef } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { isStaffRole } from '@tufarmacia/shared'
import { useApp } from '../context/AppContext.jsx'
import NotificationBell from './NotificationBell.jsx'
import { IconCart, IconCrossBrand, IconUser } from './Icons.jsx'
import styles from './Navbar.module.css'

const ROLE_LABELS = {
  super_admin: 'Dirección',
  admin: 'Administrador',
  farmaceutico: 'Farmacéutico',
  empleado: 'Operaciones',
  user: 'Paciente',
}

export default function Navbar() {
  const { cartCount, user, logout, showToast, lowStockProducts, outOfStockProducts } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [openPath, setOpenPath] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const menuRef = useRef(null)
  const menuOpen = openPath === location.pathname

  const isStaff = isStaffRole(user?.role)
  const alertCount = lowStockProducts.length + outOfStockProducts.length

  const closeMenu = () => setOpenPath(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpenPath(null)
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpenPath(null)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [menuOpen])

  const handleLogout = () => {
    logout()
    showToast('Sesión cerrada correctamente', 'blue')
    navigate('/')
    closeMenu()
  }

  const navLinks = [
    { to: '/',         label: 'Botica',      end: true },
    { to: '/products', label: 'Catálogo' },
    { to: '/contact',  label: 'Regente Rx' },
  ]
  if (user)    navLinks.push({ to: '/orders', label: 'Mis Pedidos' })
  if (isStaff) navLinks.push({ to: '/admin',  label: 'Consola', badge: alertCount })

  return (
    <header className={`${styles.navbar} ${scrolled ? styles.navbarScrolled : ''}`} ref={menuRef}>
      <div className={styles.inner}>
        {/* Marca editorial clínica */}
        <NavLink to="/" className={styles.logo} onClick={closeMenu}>
          <span className={styles.logoMark}>
            <IconCrossBrand size={15} />
          </span>
          <span className={styles.logoStack}>
            <span className={styles.logoText}>TuFarmacia</span>
            <span className={styles.logoSub}>BOTICA CLÍNICA</span>
          </span>
        </NavLink>

        {/* Navegación principal */}
        <nav className={styles.links} aria-label="Navegación principal">
          {navLinks.map(({ to, label, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
            >
              <span>{label}</span>
              {badge > 0 && <span className={`${styles.navAlert} tabular-nums`}>{badge}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Acciones */}
        <div className={styles.actions}>
          {user && <NotificationBell />}

          <NavLink
            to="/cart"
            onClick={closeMenu}
            className={({ isActive }) => `${styles.cartBtn} ${isActive ? styles.cartBtnActive : ''}`}
            aria-label={`Carrito con ${cartCount} productos`}
          >
            <IconCart size={16} />
            <span className={styles.cartLabel}>Carrito</span>
            {cartCount > 0 && (
              <span className={`${styles.badge} tabular-nums`}>
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </NavLink>

          {user ? (
            <div className={styles.accountCluster}>
              <span className={styles.accountName} title={user.email}>
                <IconUser size={14} />
                <span>{user.name.split(' ')[0]}</span>
              </span>
              <button type="button" className={styles.logoutBtn} onClick={handleLogout}>
                Salir
              </button>
            </div>
          ) : (
            <NavLink to="/login" className={styles.loginBtn}>
              Acceder
            </NavLink>
          )}

          {/* Menú móvil (>= 44x44px) */}
          <button
            type="button"
            className={`${styles.menuBtn} ${menuOpen ? styles.menuBtnOpen : ''}`}
            onClick={() => setOpenPath(p => (p === location.pathname ? null : location.pathname))}
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
          >
            <span><i /><i /><i /></span>
          </button>
        </div>
      </div>

      {/* Backdrop accesible */}
      {menuOpen && (
        <div
          className={styles.backdrop}
          aria-hidden="true"
          onClick={closeMenu}
        />
      )}

      {/* Drawer móvil limpio con scroll seguro */}
      <nav
        id="mobile-nav-drawer"
        aria-label="Navegación móvil"
        className={`${styles.mobileMenu} ${menuOpen ? styles.mobileMenuOpen : ''}`}
      >
        {navLinks.map(({ to, label, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={closeMenu}
            className={({ isActive }) => `${styles.mobileLink} ${isActive ? styles.mobileLinkActive : ''}`}
          >
            <span>{label}</span>
            {badge > 0 && <span className={`${styles.navAlert} tabular-nums`}>{badge}</span>}
          </NavLink>
        ))}

        <div className={styles.mobileFooter}>
          {user ? (
            <>
              <div className={styles.mobileUserMeta}>
                <strong>{user.name}</strong>
                <span>{user.email} · {ROLE_LABELS[user.role] || 'Paciente'}</span>
              </div>
              <button type="button" className={styles.mobileLogoutBtn} onClick={handleLogout}>
                Cerrar Sesión
              </button>
            </>
          ) : (
            <div className={styles.mobileAuthRow}>
              <NavLink to="/login" onClick={closeMenu} className={styles.mobileAuthSecondary}>
                Iniciar Sesión
              </NavLink>
              <NavLink to="/register" onClick={closeMenu} className={styles.mobileAuthPrimary}>
                Crear Cuenta
              </NavLink>
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
