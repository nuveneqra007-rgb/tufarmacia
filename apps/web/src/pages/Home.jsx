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
  IconShield,
  IconTruck,
  IconFileText,
  IconStethoscope,
  IconAlert,
} from '../components/Icons.jsx'
import styles from './Home.module.css'

const QUICK_CATEGORIES = ['Analgésicos', 'Antibióticos', 'Vitaminas']
const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7]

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

  const handleQuickCategory = (cat) => {
    setOnlyRx(false)
    setActiveCat(prev => (prev === cat ? 'Todos' : cat))
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleQuickRx = () => {
    setActiveCat('Todos')
    setOnlyRx(prev => !prev)
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const resetFilters = () => {
    setSearch('')
    setActiveCat('Todos')
    setOnlyRx(false)
  }

  return (
    <div>
      {/* ── CABECERA OPERATIVA COMPACTA (SIN FOTOS IA NI MANIFIESTOS 01-04) ─── */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroMain}>
            <h1 className={styles.heroTitle}>
              Farmacia clínica digital en Santo Domingo
            </h1>
            <p className={styles.heroSubtitle}>
              Busca por nombre comercial o principio activo (DCI). Despacho certificado y validación de recetas Rx.
            </p>

            {/* Buscador clínico prominente */}
            <form className={styles.heroSearchForm} onSubmit={handleHeroSearchSubmit} role="search">
              <span className={styles.searchIcon} aria-hidden="true">
                <IconSearch size={18} />
              </span>
              <input
                type="search"
                placeholder="Buscar medicamento o principio activo (DCI)..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Buscar medicamento por nombre comercial o principio activo"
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

            {/* Chips rápidos terapéuticos + Receta Rx */}
            <div className={styles.quickRow} role="group" aria-label="Accesos rápidos de búsqueda">
              {QUICK_CATEGORIES.filter(c => CATEGORIES.includes(c)).map(cat => {
                const isActive = activeCat === cat && !onlyRx
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={isActive}
                    className={`${styles.quickChip} ${isActive ? styles.quickChipActive : ''}`}
                    onClick={() => handleQuickCategory(cat)}
                  >
                    {cat}
                  </button>
                )
              })}
              <button
                type="button"
                aria-pressed={onlyRx}
                className={`${styles.quickChip} ${styles.quickChipRx} ${onlyRx ? styles.quickChipRxActive : ''}`}
                onClick={handleQuickRx}
              >
                Receta Rx
              </button>
            </div>

            {/* Barra de confianza sobria de una sola línea */}
            <div className={styles.trustBar}>
              <span className={styles.trustItem}>
                <IconTruck size={14} />
                <span>Despacho en Santo Domingo</span>
              </span>
              <span className={styles.trustDot} aria-hidden="true">·</span>
              <span className={styles.trustItem}>
                <IconShield size={14} />
                <span>Validación Rx colegiada</span>
              </span>
              <span className={styles.trustDot} aria-hidden="true">·</span>
              <span className={styles.trustItem}>
                <IconFileText size={14} />
                <span>Facturación con NCF</span>
              </span>
            </div>
          </div>

          {/* Panel lateral sobrio de orientación clínica (layout limpio 2 columnas sin retratos IA) */}
          <aside className={styles.heroAside} aria-label="Orientación farmacéutica">
            <div className={styles.asideHeader}>
              <span className={styles.asideIcon}>
                <IconStethoscope size={16} />
              </span>
              <span className={styles.asideTitle}>Orientación con regente Rx</span>
            </div>
            <p className={styles.asideText}>
              Consulta equivalencias por principio activo (DCI), posología o requisitos para medicamentos con receta médica.
            </p>
            <Link to="/contact" className={styles.asideLink}>
              <span>Consultar farmacéutico</span>
              <IconArrowRight size={14} />
            </Link>
          </aside>
        </div>
      </section>

      {/* ── CATÁLOGO DESTACADO (VISIBLE ABOVE THE FOLD) ─────────────────────── */}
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

        {/* Categorías en una sola fila deslizable horizontalmente en móvil */}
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
