import { useState, useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { CATEGORIES, DOSAGE_FORMS } from '../data/datos.js'
import { isProductInStock, getProductMaxOrderQty } from '../utils/authHelpers.js'
import { IconSearch, IconX, IconAlert, IconRefresh } from '../components/Icons.jsx'
import styles from './Products.module.css'

const PAGE_SIZE = 24

export default function Products() {
  const {
    products,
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
        (p.activeIngredient || '').toLowerCase().includes(q)
      const matchStock = !hideOutOfStock || isProductInStock(p)
      const matchRx = !onlyRx || Boolean(p.requiresPrescription)
      return matchCat && matchForm && matchSearch && matchStock && matchRx
    })
    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.price - a.price)
    if (sortBy === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    if (sortBy === 'stock') {
      list = [...list].sort(
        (a, b) =>
          Number(isProductInStock(b)) - Number(isProductInStock(a)) ||
          getProductMaxOrderQty(b) - getProductMaxOrderQty(a)
      )
    }
    return list
  }, [products, search, activeCat, activeForm, sortBy, hideOutOfStock, onlyRx])

  const inStockCount = useMemo(() => products.filter(p => isProductInStock(p)).length, [products])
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
      {productsError && (
        <div className={styles.errorBanner} role="alert">
          <div className={styles.errorText}>
            <IconAlert size={16} />
            <span>{productsError}</span>
          </div>
          <button type="button" className={styles.retryBtn} onClick={refreshProducts}>
            <IconRefresh size={14} />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {/* Cabecera limpia sin cursivas ni alertas internas de almacén */}
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Catálogo de medicamentos</h1>
        <p className={`${styles.headerSub} tabular-nums`}>
          {inStockCount.toLocaleString('es-DO')} medicamentos disponibles
        </p>
      </header>

      {/* Barra de filtros ordenada (Fila 1: búsqueda, selects y toggles) */}
      <section className={styles.filterBar} aria-label="Filtros del catálogo">
        <div className={styles.filterRowPrimary}>
          <div className={styles.searchBox}>
            <IconSearch size={16} className={styles.searchIcon} />
            <input
              type="search"
              placeholder="Buscar por nombre comercial o principio activo (DCI)..."
              value={search}
              onChange={e => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE) }}
              autoComplete="off"
              aria-label="Buscar medicamento por nombre comercial o principio activo"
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

          <div className={styles.selectGroup}>
            <select
              className={styles.selectControl}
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
              className={styles.selectControl}
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              aria-label="Ordenar medicamentos"
            >
              <option value="default">Orden predeterminado</option>
              <option value="price-asc">Precio: menor a mayor</option>
              <option value="price-desc">Precio: mayor a menor</option>
              <option value="name">Nombre A–Z</option>
              <option value="stock">Disponibilidad</option>
            </select>
          </div>

          <div className={styles.toggles}>
            <label className={`${styles.toggleChip} ${onlyRx ? styles.toggleChipRxActive : ''}`}>
              <input
                type="checkbox"
                checked={onlyRx}
                onChange={e => { setOnlyRx(e.target.checked); setVisibleCount(PAGE_SIZE) }}
              />
              <span>Solo con receta Rx</span>
            </label>
            <label className={`${styles.toggleChip} ${hideOutOfStock ? styles.toggleChipActive : ''}`}>
              <input
                type="checkbox"
                checked={hideOutOfStock}
                onChange={e => { setHideOutOfStock(e.target.checked); setVisibleCount(PAGE_SIZE) }}
              />
              <span>Solo disponibles</span>
            </label>
          </div>
        </div>

        {/* Fila 2: Categorías en una sola fila con scroll horizontal en móvil */}
        <div className={styles.catTabsWrap}>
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
                  <span className={`${styles.catCount} tabular-nums`}>{count}</span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {hasFilter && (
        <div className={styles.resultInfo}>
          <span className="tabular-nums">
            <strong>{filtered.length}</strong> resultado{filtered.length !== 1 ? 's' : ''}
          </span>
          {search && <span>para &ldquo;{search}&rdquo;</span>}
          {activeCat !== 'Todos' && <span>en {activeCat}</span>}
          {activeForm !== 'Todas' && <span>· {activeForm}</span>}
          {onlyRx && <span>· Solo con receta Rx</span>}
          {hideOutOfStock && <span>· Solo disponibles</span>}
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
              <span className={`${styles.loadMoreMeta} tabular-nums`}>
                Mostrando {pagedProducts.length} de {filtered.length.toLocaleString('es-DO')} medicamentos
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
