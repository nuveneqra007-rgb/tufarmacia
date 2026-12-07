import { useState, useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { CATEGORIES, DOSAGE_FORMS } from '../data/datos.js'
import { getLotCode } from '../utils/format.js'
import { IconSearch, IconX, IconAlert, IconRefresh } from '../components/Icons.jsx'
import styles from './Products.module.css'

const PAGE_SIZE = 24

export default function Products() {
  const {
    products,
    lowStockProducts,
    outOfStockProducts,
    loadingProducts,
    productsError,
    refreshProducts,
  } = useApp()
  const [search, setSearch] = useState('')
  const [activeCat, setActiveCat] = useState('Todos')
  const [activeForm, setActiveForm] = useState('Todas')
  const [sortBy, setSortBy] = useState('default')
  const [hideOutOfStock, setHideOutOfStock] = useState(false)
  const [onlyRx, setOnlyRx] = useState(false)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = products.filter(p => {
      const matchCat = activeCat === 'Todos' || p.cat === activeCat
      const matchForm = activeForm === 'Todas' || p.dosageForm === activeForm
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.cat.toLowerCase().includes(q) ||
        (p.dosageForm || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.activeIngredient || '').toLowerCase().includes(q) ||
        getLotCode(p).toLowerCase().includes(q)
      const matchStock = !hideOutOfStock || p.stock > 0
      const matchRx = !onlyRx || Boolean(p.requiresPrescription)
      return matchCat && matchForm && matchSearch && matchStock && matchRx
    })
    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.price - a.price)
    if (sortBy === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    if (sortBy === 'stock') list = [...list].sort((a, b) => b.stock - a.stock)
    return list
  }, [products, search, activeCat, activeForm, sortBy, hideOutOfStock, onlyRx])

  const dciCount = useMemo(() => new Set(products.map(p => p.dciId || p.name)).size, [products])
  const inStock = useMemo(() => products.filter(p => p.stock > 0).length, [products])
  const hasFilter = Boolean(search || activeCat !== 'Todos' || activeForm !== 'Todas' || hideOutOfStock || onlyRx)
  const pagedProducts = filtered.slice(0, visibleCount)
  const remainingCount = Math.max(0, filtered.length - pagedProducts.length)

  const resetFilters = () => {
    setSearch('')
    setActiveCat('Todos')
    setActiveForm('Todas')
    setHideOutOfStock(false)
    setOnlyRx(false)
    setVisibleCount(PAGE_SIZE)
  }

  return (
    <div className="page-wrapper">
      {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
        <div className={styles.alertBanner} role="status">
          <IconAlert size={16} />
          <span className="tabular-nums">
            Inventario en tiempo real: <strong>{outOfStockProducts.length}</strong> agotados ·{' '}
            <strong>{lowStockProducts.length}</strong> con reposición pendiente
          </span>
        </div>
      )}

      {productsError && (
        <div className={styles.errorBanner} role="alert">
          <IconAlert size={16} />
          <span>{productsError}</span>
          <button type="button" className={styles.retryBtn} onClick={refreshProducts}>
            <IconRefresh size={14} />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      <header className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>BOTICA EDITORIAL · FARMACOPEA VERIFICADA</div>
          <h1 className={styles.pageTitle}>
            Catálogo clínico <em>completo</em>
          </h1>
          <p className={`${styles.headerSub} tabular-nums`}>
            {products.length.toLocaleString('es-DO')} referencias · {dciCount} principios activos (DCI) · {inStock.toLocaleString('es-DO')} disponibles
          </p>
        </div>

        <div className={styles.controls}>
          <div className={styles.searchBox}>
            <IconSearch size={15} className={styles.searchIcon} />
            <input
              type="search"
              placeholder="Buscar nombre, SKU o DCI..."
              value={search}
              onChange={e => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE) }}
              autoComplete="off"
              aria-label="Buscar medicamento por nombre, SKU, lote o principio activo"
            />
            {search && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => { setSearch(''); setVisibleCount(PAGE_SIZE) }}
                aria-label="Borrar búsqueda"
              >
                <IconX size={14} />
              </button>
            )}
          </div>

          <select
            className={styles.sortSelect}
            value={activeForm}
            onChange={e => { setActiveForm(e.target.value); setVisibleCount(PAGE_SIZE) }}
            aria-label="Filtrar por forma farmacéutica"
          >
            {DOSAGE_FORMS.map(form => (
              <option key={form} value={form}>
                {form === 'Todas' ? 'Todas las formas' : form}
              </option>
            ))}
          </select>

          <select
            className={styles.sortSelect}
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            aria-label="Ordenar productos"
          >
            <option value="default">Orden predeterminado</option>
            <option value="price-asc">Precio: menor a mayor</option>
            <option value="price-desc">Precio: mayor a menor</option>
            <option value="name">Nombre A–Z</option>
            <option value="stock">Mayor stock</option>
          </select>
        </div>
      </header>

      <div className={styles.filterToolbar}>
        <div className={styles.catTabs} role="group" aria-label="Filtrar catálogo por categoría">
          {CATEGORIES.map(cat => {
            const count = cat === 'Todos' ? products.length : products.filter(p => p.cat === cat).length
            const isActive = activeCat === cat
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isActive}
                className={`${styles.catTab} ${isActive ? styles.active : ''}`}
                onClick={() => { setActiveCat(cat); setVisibleCount(PAGE_SIZE) }}
              >
                <span>{cat}</span>
                <span className={`${styles.catCount} mono`}>{count}</span>
              </button>
            )
          })}
        </div>

        <div className={styles.toggles}>
          <label className={styles.stockToggle}>
            <input
              type="checkbox"
              checked={hideOutOfStock}
              onChange={e => setHideOutOfStock(e.target.checked)}
            />
            <span>Solo disponibles</span>
          </label>
          <label className={styles.stockToggle}>
            <input
              type="checkbox"
              checked={onlyRx}
              onChange={e => setOnlyRx(e.target.checked)}
            />
            <span>Receta Rx</span>
          </label>
        </div>
      </div>

      {hasFilter && (
        <div className={styles.resultInfo}>
          <span className="tabular-nums">
            <strong>{filtered.length}</strong> resultado{filtered.length !== 1 ? 's' : ''}
          </span>
          {search && <span>para &ldquo;{search}&rdquo;</span>}
          {activeCat !== 'Todos' && <span>en {activeCat}</span>}
          {onlyRx && <span>· bajo Receta Rx</span>}
          <button
            type="button"
            className={styles.clearAll}
            onClick={resetFilters}
          >
            Limpiar filtros
          </button>
        </div>
      )}

      {loadingProducts ? (
        <div className={styles.grid} aria-busy="true" aria-label="Cargando catálogo">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={styles.skeletonCard} aria-hidden="true">
              <div className={`${styles.skeletonMedia} skeleton`} />
              <div className={styles.skeletonBody}>
                <div className={`${styles.skeletonLineSm} skeleton`} />
                <div className={`${styles.skeletonLineLg} skeleton`} />
                <div className={`${styles.skeletonLineMd} skeleton`} />
                <div className={styles.skeletonFoot}>
                  <div className={`${styles.skeletonPrice} skeleton`} />
                  <div className={`${styles.skeletonBtn} skeleton`} />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <>
          <div className={styles.grid}>
            {pagedProducts.map((p, i) => (
              <ProductCard key={p.id} product={p} animDelay={(i % 12) * 16} />
            ))}
          </div>
          {remainingCount > 0 && (
            <div className={styles.loadMoreBar}>
              <span className={`${styles.loadMoreMeta} mono`}>
                Mostrando {pagedProducts.length} de {filtered.length.toLocaleString('es-DO')} referencias
              </span>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
              >
                Cargar {Math.min(PAGE_SIZE, remainingCount)} más
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="card empty-state">
          <div className="empty-icon">
            <IconSearch size={24} />
          </div>
          <h3>Sin resultados en el catálogo</h3>
          <p>No encontramos medicamentos que coincidan con tu búsqueda o filtros actuales.</p>
          <button type="button" className="btn-primary" onClick={resetFilters}>
            Ver catálogo completo
          </button>
        </div>
      )}
    </div>
  )
}
