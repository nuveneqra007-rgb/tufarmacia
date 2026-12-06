import { Link } from 'react-router-dom'
import { isStaffRole } from '@tufarmacia/shared'
import { useApp } from '../context/AppContext.jsx'
import {
  IconCrossBrand,
  IconMapPin,
  IconPhone,
  IconMail,
  IconClock,
  IconShield,
} from './Icons.jsx'
import styles from './Footer.module.css'

export default function Footer() {
  const { user } = useApp()
  const isStaff = isStaffRole(user?.role)

  const navLinks = [
    { to: '/', label: 'Botica' },
    { to: '/products', label: 'Catálogo' },
    { to: '/contact', label: 'Regente Rx' },
  ]
  if (user) navLinks.push({ to: '/orders', label: 'Mis Pedidos' })
  if (isStaff) navLinks.push({ to: '/admin', label: 'Consola' })

  const contactItems = [
    { Icon: IconMapPin, text: 'Av. Independencia 123, Santo Domingo' },
    { Icon: IconPhone, text: '(809) 555-0100' },
    { Icon: IconMail, text: 'hola@tufarmacia.com' },
    { Icon: IconClock, text: 'Lun–Sáb 08:00–20:00 · Dom 10:00–18:00' },
  ]

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.grid}>
          {/* Marca unificada con Navbar */}
          <div className={styles.brandCol}>
            <Link to="/" className={styles.brandLink}>
              <span className={styles.logoMark}>
                <IconCrossBrand size={15} />
              </span>
              <span className={styles.logoStack}>
                <span className={styles.logoText}>TuFarmacia</span>
                <span className={styles.logoSub}>BOTICA CLÍNICA</span>
              </span>
            </Link>
            <p className={styles.brandDesc}>
              Farmacia clínica digital en República Dominicana. Trazabilidad farmacéutica FEFO,
              validación Rx colegiada y despacho certificado.
            </p>
          </div>

          {/* Navegación sincronizada con Navbar */}
          <nav className={styles.col} aria-label="Navegación de pie de página">
            <h2 className={styles.colTitle}>Navegación</h2>
            <ul className={styles.linkList}>
              {navLinks.map(item => (
                <li key={item.to}>
                  <Link to={item.to} className={styles.navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contacto clínico */}
          <div className={styles.col}>
            <h2 className={styles.colTitle}>Dispensario y Contacto</h2>
            <ul className={styles.contactList}>
              {contactItems.map(({ Icon, text }) => (
                <li key={text} className={`${styles.contactItem} tabular-nums`}>
                  <Icon size={15} className={styles.contactIcon} />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className={styles.bottom}>
          <p className={`${styles.copy} tabular-nums`}>
            © {new Date().getFullYear()} TuFarmacia · Dispensación farmacéutica certificada en República Dominicana
          </p>
          <div className={styles.trustBadge}>
            <IconShield size={14} />
            <span>Control sanitario y trazabilidad FEFO por lote</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
