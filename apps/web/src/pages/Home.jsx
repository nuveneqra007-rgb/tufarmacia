import { useState, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { CATEGORIES } from '../data/datos.js'
import { isProductInStock } from '../utils/authHelpers.js'
import {
  IconSearch,
  IconX,
  IconArrowRight,
  IconAlert,
} from '../components/Icons.jsx'
import styles from './Home.module.css'

const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7]
const TRUST_PILLARS = [
  '01 // Control FEFO · Caducidad estricta',
  '02 // Validación Rx · Regente colegiado',
  '03 // Despacho 1-3h · Cadena de frío',
  '04 // Facturación NCF · Fiscal dominicano',
]

export default function Home() {
  const { products, loadingProducts, productsError, refreshProducts } = useApp()
  const [search, setSearch] = useState('')
  const [activeCat, setActiveCat] = useState('Todos')
  const [onlyRx, setOnlyRx] = useState(false)
  const catalogRef = useRef(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter(p => {
      const matchCat = activeCat === 'Todos' || p.cat === activeCat
      const matchRx = !onlyRx || Boolean(p.requiresPrescription)
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.cat.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.activeIngredient || '').toLowerCase().includes(q)
      return matchCat && matchRx && matchSearch
    })
  }, [products, search, activeCat, onlyRx])

  const trimmedSearch = search.trim()
  const hasActiveFilter = Boolean(trimmedSearch || activeCat !== 'Todos' || onlyRx)
  const visibleProducts = hasActiveFilter ? filtered.slice(0, 12) : filtered.slice(0, 8)
  const availableCount = useMemo(() => products.filter(p => isProductInStock(p)).length, [products])

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault()
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleQuickRx = () => {
    setActiveCat('Todos')
    setOnlyRx(prev => !prev)
  }

  const resetFilters = () => {
    setSearch('')
    setActiveCat('Todos')
    setOnlyRx(false)
  }

  return (
    <div>
      {/* ── HERO EDITORIAL CLÍNICO (BUSCADOR DIRECTO + CERO RELLENO) ────────── */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.heroEyebrow}>
            BOTICA CLÍNICA · REGENCIA COLEGIADA · SANTO DOMINGO
          </p>

          <h1 className={styles.heroTitle}>
            Farmacia clínica digital
            <span className={styles.heroTitleItalic}>de alta precisión</span>
          </h1>

          <p className={styles.heroSubtitle}>
            Dispensación certificada por lote (FEFO), validación de recetas Rx y despacho inmediato.
          </p>

          {/* Buscador clínico centrado */}
          <form className={styles.heroSearchForm} onSubmit={handleHeroSearchSubmit} role="search">
            <span className={styles.searchIcon} aria-hidden="true">
              <IconSearch size={17} />
            </span>
            <input
              type="search"
              placeholder="Buscar medicamento, principio activo (DCI) o SKU..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Buscar medicamento por nombre comercial, principio activo o SKU"
              className={styles.heroSearchInput}
            />
            {search && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
              >
                <IconX size={15} />
              </button>
            )}
            <button type="submit" className={styles.heroSearchBtn}>
              Buscar
            </button>
          </form>
        </div>
      </section>

      {/* ── FRANJA TÉCNICA DE CONFIANZA (LÍNEAS FINAS 1PX) ──────────────────── */}
      <div className={styles.trustStrip} role="region" aria-label="Garantías clínicas">
        <div className={styles.trustStripInner}>
          {TRUST_PILLARS.map(pillar => (
            <span key={pillar} className={styles.trustPillar}>
              {pillar}
            </span>
          ))}
        </div>
      </div>

      {/* ── CATÁLOGO DESTACADO ──────────────────────────────────────────────── */}
      <div className={`page-wrapper ${styles.catalogSection}`} ref={catalogRef}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Catálogo destacado</h2>
            <p className={`${styles.sectionSub} tabular-nums`}>
              {hasActiveFilter
                ? `${filtered.length} ${filtered.length === 1 ? 'medicamento encontrado' : 'medicamentos encontrados'}`
                : `${availableCount} medicamentos disponibles para despacho`}
            </p>
          </div>

          <Link to="/products" className={styles.catalogLink}>
            <span>Ver catálogo completo</span>
            <IconArrowRight size={15} />
          </Link>
        </div>

        {/* Estado de error de sincronización */}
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

        {/* Categorías planas + filtro Receta Rx */}
        <div className={styles.catTabsWrap}>
          <div className={styles.catTabs} role="group" aria-label="Filtrar catálogo por categoría">
            {CATEGORIES.map(cat => {
              const isActive = activeCat === cat && !onlyRx
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={isActive}
                  className={`${styles.catTab} ${isActive ? styles.catTabActive : ''}`}
                  onClick={() => { setOnlyRx(false); setActiveCat(cat) }}
                >
                  {cat}
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={onlyRx}
              className={`${styles.catTab} ${styles.catTabRx} ${onlyRx ? styles.catTabRxActive : ''}`}
              onClick={handleQuickRx}
            >
              Receta Rx
            </button>
          </div>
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
                <ProductCard key={p.id} product={p} animDelay={i * 20} />
              ))}
            </div>

            {!hasActiveFilter && filtered.length > 8 && (
              <div className={styles.viewAllWrap}>
                <Link to="/products" className={`btn-outline ${styles.viewAllBtn} tabular-nums`}>
                  <span>Ver los {filtered.length} medicamentos del catálogo</span>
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
            <h3>No encontramos medicamentos con esos filtros</h3>
            <p>
              {trimmedSearch
                ? `No hay coincidencias para “${trimmedSearch}”. Prueba con el principio activo (DCI) o limpia los filtros.`
                : 'No hay medicamentos disponibles para esta selección en este momento.'}
            </p>
            <button
              type="button"
              className={`btn-primary ${styles.resetBtn}`}
              onClick={resetFilters}
            >
              Restablecer filtros
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
