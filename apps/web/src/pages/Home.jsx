import { useState, useMemo, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { CATEGORIES, FREE_SHIPPING_THRESHOLD, HERO_SLIDES } from '../data/datos.js'
import {
  IconSearch,
  IconArrowRight,
  IconShield,
  IconStethoscope,
  IconAlert,
} from '../components/Icons.jsx'
import styles from './Home.module.css'

const QUICK_FILTERS = ['Analgésicos', 'Antibióticos', 'Vitaminas']
const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7]
const CAROUSEL_MS = 5400

const SHIPPING_LABEL = new Intl.NumberFormat('es-DO', {
  maximumFractionDigits: 0,
}).format(FREE_SHIPPING_THRESHOLD)

export default function Home() {
  const { products, loadingProducts, productsError, refreshProducts } = useApp()
  const [search, setSearch] = useState('')
  const [activeCat, setActiveCat] = useState('Todos')
  const [activeSlide, setActiveSlide] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)
  const catalogRef = useRef(null)

  useEffect(() => {
    if (heroPaused || HERO_SLIDES.length <= 1) return undefined
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return undefined
    const id = window.setInterval(() => {
      setActiveSlide(prev => (prev + 1) % HERO_SLIDES.length)
    }, CAROUSEL_MS)
    return () => window.clearInterval(id)
  }, [heroPaused])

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
  const visibleProducts = trimmedSearch || activeCat !== 'Todos' ? filtered.slice(0, 12) : filtered.slice(0, 8)
  const inStockCount = products.filter(p => p.stock > 0).length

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
      {/* ── HERO BOTICA NOCTURNA CINEMATOGRÁFICA (SOLO HERO) ──────────────── */}
      <section
        className={styles.hero}
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className={styles.heroStage}>
          {/* Carrusel fotográfico limpio de fondo (farmacéutica en 3 ángulos, cero texto/cards encima) */}
          <div className={styles.heroBackdrop} aria-hidden="true">
            {HERO_SLIDES.map((slide, idx) => (
              <img
                key={slide.src}
                src={slide.src}
                alt=""
                className={`${styles.heroSlideImg} ${idx === activeSlide ? styles.heroSlideActive : ''}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
            ))}
            <div className={styles.heroScrim} />
          </div>

          <div className={styles.heroInner}>
            <div className={styles.heroContent}>
              <h1 className={styles.heroTitle}>
                <span className={styles.titleMask}>
                  <span className={styles.titleLine1}>Salud clínica y</span>
                </span>
                <span className={styles.titleMask}>
                  <span className={styles.titleLine2}>botica de precisión</span>
                </span>
              </h1>

              {/* Cápsula de búsqueda clínica (16px fijo, cero emojis, icono SVG puro) */}
              <form className={styles.heroSearchForm} onSubmit={handleHeroSearchSubmit} role="search">
                <input
                  type="search"
                  placeholder="Buscar medicamento o SKU..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  aria-label="Buscar medicamento, principio activo o código SKU"
                  className={styles.heroSearchInput}
                />
                <button
                  type="submit"
                  className={styles.heroSearchBtn}
                  aria-label="Buscar en catálogo"
                >
                  <IconSearch size={17} />
                </button>
              </form>

              {/* 3 accesos rápidos sobrios sincronizados con CATEGORIES */}
              <div className={styles.quickRow} role="group" aria-label="Accesos rápidos terapéuticos">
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

            {/* Franja inferior sobria + controles discretos del carrusel (cero puntos parpadeando) */}
            <div className={styles.heroFooter}>
              <div className={styles.heroSpecs}>
                <span>DESPACHO 2–4H</span>
                <span>CONTROL FEFO</span>
                <span>REGENCIA COLEGIADA</span>
              </div>

              <div className={styles.carouselControls} role="group" aria-label="Seleccionar vista fotográfica del hero">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.src}
                    type="button"
                    className={styles.slideTrigger}
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Ver fotografía ${idx + 1} de ${HERO_SLIDES.length}`}
                    aria-pressed={idx === activeSlide}
                  >
                    <span className={styles.slideTrack}>
                      <span
                        className={`${styles.slideFill} ${idx === activeSlide ? styles.slideFillActive : ''} ${heroPaused ? styles.slideFillPaused : ''}`}
                      />
                    </span>
                  </button>
                ))}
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
