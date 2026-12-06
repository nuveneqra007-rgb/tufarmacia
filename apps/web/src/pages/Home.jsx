import { useState, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { CATEGORIES, FREE_SHIPPING_THRESHOLD, HERO_IMAGE } from '../data/datos.js'
import {
  IconSearch,
  IconArrowRight,
  IconShield,
  IconStethoscope,
  IconAlert,
} from '../components/Icons.jsx'
import styles from './Home.module.css'

const QUICK_FILTERS = ['Analgésicos', 'Antibióticos', 'Vitaminas', 'Cuidado Personal']
const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7]

const SHIPPING_LABEL = new Intl.NumberFormat('es-DO', {
  maximumFractionDigits: 0,
}).format(FREE_SHIPPING_THRESHOLD)

export default function Home() {
  const { products, loadingProducts, productsError, refreshProducts } = useApp()
  const [search, setSearch] = useState('')
  const [activeCat, setActiveCat] = useState('Todos')
  const catalogRef = useRef(null)

  const filtered = useMemo(() => products.filter(p => {
    const matchCat = activeCat === 'Todos' || p.cat === activeCat
    const q = search.trim().toLowerCase()
    const matchSearch = !q ||
      p.name.toLowerCase().includes(q) ||
      p.cat.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.activeIngredient || '').toLowerCase().includes(q)
    return matchCat && matchSearch
  }), [products, search, activeCat])

  const trimmedSearch = search.trim()
  const visibleProducts = trimmedSearch || activeCat !== 'Todos' ? filtered : filtered.slice(0, 8)
  const inStockCount = products.filter(p => p.stock > 0).length
  const rxCount = products.filter(p => p.requiresPrescription).length

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault()
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleQuickCategory = (cat) => {
    setActiveCat(cat)
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div>
      {/* ── HERO EDITORIAL ASIMÉTRICO (7 / 5) ─────────────────────────────── */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroContent}>
            <div className={styles.heroEyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              <span>BOTICA CLÍNICA VERIFICADA · TRAZABILIDAD FEFO</span>
            </div>

            <h1 className={styles.heroTitle}>
              Dispensación clínica,
              <br />
              <em className={styles.heroItalic}>sin fricción ni espera.</em>
            </h1>

            <p className={styles.heroDesc}>
              Medicamentos con control estricto de lote y vencimiento, validación por farmacéuticos colegiados
              y despacho trazable el mismo día en tu dirección.
            </p>

            {/* Buscador clínico integrado en el Hero (font-size 16px, cero auto-zoom iOS) */}
            <form className={styles.heroSearchForm} onSubmit={handleHeroSearchSubmit} role="search">
              <div className={styles.heroSearchField}>
                <IconSearch size={17} className={styles.heroSearchIcon} />
                <input
                  type="search"
                  placeholder="Buscar medicamento, DCI o SKU..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  aria-label="Buscar medicamento, principio activo o código SKU"
                />
              </div>
              <button type="submit" className={styles.heroSearchBtn}>
                <span>Buscar</span>
                <IconArrowRight size={15} />
              </button>
            </form>

            {/* Atajos terapéuticos sincronizados 1:1 con CATEGORIES */}
            <div className={styles.quickRow} role="group" aria-label="Accesos rápidos terapéuticos">
              <span className={styles.quickLabel}>Frecuentes:</span>
              {QUICK_FILTERS.filter(c => CATEGORIES.includes(c)).map(cat => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={activeCat === cat}
                  className={`${styles.quickChip} ${activeCat === cat ? styles.quickChipActive : ''}`}
                  onClick={() => handleQuickCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Marco fotográfico arquitectónico (sin shadow soup) + telemetría FEFO alineada */}
          <div className={styles.heroMediaWrap}>
            <div className={styles.heroMedia}>
              <img
                src={HERO_IMAGE}
                alt="Frascos clínicos de vidrio ámbar y comprimidos en piedra travertino de TuFarmacia"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className={styles.telemetryBar}>
              <div className={styles.telemetryCell}>
                <span className={styles.telemetryKey}>DISPONIBLES</span>
                <strong className="mono">{inStockCount} refs</strong>
              </div>
              <div className={styles.telemetryDivider} aria-hidden="true" />
              <div className={styles.telemetryCell}>
                <span className={styles.telemetryKey}>RECETA RX</span>
                <strong className="mono">{rxCount} fórmulas</strong>
              </div>
              <div className={styles.telemetryDivider} aria-hidden="true" />
              <div className={styles.telemetryCell}>
                <span className={styles.telemetryKey}>ENTREGA</span>
                <strong className="mono">Mismo día</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Registro Clínico Horizontal (Hairline Index 01 → 04 con tabular-nums) */}
        <div className={styles.ledgerBand}>
          <div className={styles.ledgerGrid}>
            <div className={styles.ledgerItem}>
              <span className={`${styles.ledgerIndex} tabular-nums`}>01</span>
              <div>
                <div className={styles.ledgerTitle}>Control de lote FEFO</div>
                <div className={styles.ledgerDesc}>Prioridad estricta por fecha de caducidad visible</div>
              </div>
            </div>
            <div className={styles.ledgerItem}>
              <span className={`${styles.ledgerIndex} tabular-nums`}>02</span>
              <div>
                <div className={styles.ledgerTitle}>Validación Rx colegiada</div>
                <div className={styles.ledgerDesc}>Revisión clínica antes de liberar antibióticos</div>
              </div>
            </div>
            <div className={styles.ledgerItem}>
              <span className={`${styles.ledgerIndex} tabular-nums`}>03</span>
              <div>
                <div className={styles.ledgerTitle}>Política de despacho</div>
                <div className={`${styles.ledgerDesc} tabular-nums`}>
                  Envío sin costo en órdenes desde RD${SHIPPING_LABEL}
                </div>
              </div>
            </div>
            <div className={styles.ledgerItem}>
              <span className={`${styles.ledgerIndex} tabular-nums`}>04</span>
              <div>
                <div className={styles.ledgerTitle}>Facturación fiscal NCF</div>
                <div className={`${styles.ledgerDesc} tabular-nums`}>
                  Comprobante PDF con ITBIS 18% desglosado
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CATÁLOGO FARMACÉUTICO ─────────────────────────────────────────── */}
      <div className="page-wrapper" ref={catalogRef}>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.sectionEyebrow}>DISPENSARIO EN LÍNEA</span>
            <h2 className="section-title">Catálogo farmacéutico</h2>
            <p className={`${styles.sectionSub} tabular-nums`}>
              {filtered.length} {filtered.length === 1 ? 'referencia encontrada' : 'referencias encontradas'} · {inStockCount} en existencia verificada
            </p>
          </div>

          <Link to="/products" className={styles.catalogLink}>
            <span>Abrir catálogo completo</span>
            <IconArrowRight size={15} />
          </Link>
        </div>

        {/* Estado de error de sincronización con reintento */}
        {productsError && (
          <div className={styles.errorBanner} role="alert">
            <div className={styles.errorText}>
              <IconAlert size={16} />
              <span>{productsError}</span>
            </div>
            <button type="button" className={styles.retryBtn} onClick={refreshProducts}>
              Reintentar
            </button>
          </div>
        )}

        {/* Filtro de categorías accesible (role=group + aria-pressed, wrap limpio en móvil sin scrollbar) */}
        <div className={styles.catTabs} role="group" aria-label="Filtrar catálogo por categoría">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              type="button"
              aria-pressed={activeCat === cat}
              className={`${styles.catTab} ${activeCat === cat ? styles.catTabActive : ''}`}
              onClick={() => setActiveCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {loadingProducts ? (
          <div className={styles.grid} aria-busy="true" aria-label="Cargando catálogo farmacéutico">
            {SKELETON_SLOTS.map(slot => (
              <div key={slot} className={styles.skeletonCard}>
                <div className={`skeleton ${styles.skeletonMedia}`} />
                <div className={`skeleton ${styles.skeletonLineSm}`} />
                <div className={`skeleton ${styles.skeletonLineLg}`} />
                <div className={`skeleton ${styles.skeletonLineMd}`} />
                <div className={styles.skeletonFooter}>
                  <div className={`skeleton ${styles.skeletonPrice}`} />
                  <div className={`skeleton ${styles.skeletonBtn}`} />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length > 0 ? (
          <>
            <div className={styles.grid}>
              {visibleProducts.map((p, i) => (
                <ProductCard key={p.id} product={p} animDelay={i * 25} />
              ))}
            </div>

            {!trimmedSearch && activeCat === 'Todos' && filtered.length > 8 && (
              <div className={styles.viewAllWrap}>
                <Link to="/products" className={`btn-outline ${styles.viewAllBtn} tabular-nums`}>
                  <span>Ver las {filtered.length} referencias del dispensario</span>
                  <IconArrowRight size={15} />
                </Link>
              </div>
            )}
          </>
        ) : (
          <div className={styles.emptyBox}>
            <div className={styles.emptyIconWrap}>
              <IconSearch size={22} />
            </div>
            <h3>Sin coincidencias en inventario</h3>
            <p>
              {trimmedSearch
                ? `No encontramos medicamentos para “${trimmedSearch}” en ${activeCat}. Prueba buscar por principio activo o restablece los filtros.`
                : `No hay medicamentos disponibles en la categoría ${activeCat} en este momento.`}
            </p>
            <button
              type="button"
              className={`btn-primary ${styles.resetBtn}`}
              onClick={() => { setSearch(''); setActiveCat('Todos') }}
            >
              Restablecer filtros
            </button>
          </div>
        )}

        {/* ── BLOQUE EDITORIAL OSCURO (CIPRÉS PROFUNDO) ─────────────────────── */}
        <section className={styles.consultBand}>
          <div className={styles.consultMain}>
            <div className={styles.consultEyebrow}>
              <IconStethoscope size={15} />
              <span>ATENCIÓN FARMACÉUTICA DIRECTA</span>
            </div>
            <h2 className={styles.consultTitle}>
              ¿Dudas sobre interacciones, equivalencias genéricas o tu receta médica?
            </h2>
            <p className={styles.consultDesc}>
              Un regente farmacéutico colegiado revisa tu caso, verifica disponibilidad de lote
              y confirma la dosificación exacta antes de despachar tu pedido.
            </p>
          </div>

          <div className={styles.consultAction}>
            <Link to="/contact" className={styles.consultBtn}>
              <span>Consultar con regente</span>
              <IconArrowRight size={16} />
            </Link>
            <span className={styles.consultFootnote}>
              <IconShield size={13} />
              <span>Respuesta clínica verificada</span>
            </span>
          </div>
        </section>
      </div>
    </div>
  )
}
