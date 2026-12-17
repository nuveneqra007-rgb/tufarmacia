import { useState, useMemo, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { computeFefoStatus } from '@tufarmacia/shared'
import PosWorkstation from '../components/PosWorkstation.jsx'
import InventoryPanel from '../components/InventoryPanel.jsx'
import Dashboard from '../components/Dashboard.jsx'
import { adminApi } from '../services/api.js'
import { useApp } from '../context/AppContext.jsx'
import { CATEGORIES } from '../data/datos.js'
import { formatLineCount, formatProductCount } from '../utils/posHelpers.js'
import {
  IconChart,
  IconPackage,
  IconRefresh,
  IconClipboard,
  IconUsers,
  IconTrending,
  IconEdit,
  IconTrash,
  IconSearch,
  IconAlert,
  IconShield,
  IconPlus,
  IconX,
  IconCheck,
  IconFileText,
  IconCrossBrand,
} from '../components/Icons.jsx'
import styles from './Admin.module.css'

const currencyFmt = new Intl.NumberFormat('es-DO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatShortDate(dateStr) {
  if (!dateStr) return '—'
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    const [yyyy, mm, dd] = dateStr.trim().split('-')
    return `${dd}/${mm}/${yyyy}`
  }
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '—'
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

function getLotCode(product) {
  return product?.lotNumber || product?.lot_number || product?.lote || product?.batch_number || ''
}

const ROLE_LABELS = {
  super_admin: 'Super Administrador',
  admin: 'Administrador',
  farmaceutico: 'Farmacéutico Regente',
  empleado: 'Auxiliar de Farmacia',
}

const SIDEBAR_GROUPS = [
  {
    title: 'OPERATIVA DIARIA',
    items: [
      { id: 'pos',       label: 'Mostrador POS',    Icon: IconClipboard },
      { id: 'inventory', label: 'Catálogo & Lotes', Icon: IconPackage },
      { id: 'stock',     label: 'Stock & Mov.',     Icon: IconRefresh },
      { id: 'orders',    label: 'Pedidos',          Icon: IconFileText },
    ],
  },
  {
    title: 'CONTROL CLÍNICO',
    items: [
      { id: 'dashboard', label: 'Dashboard', Icon: IconChart },
      { id: 'users',     label: 'Usuarios',  Icon: IconUsers },
      { id: 'reports',   label: 'Reportes',  Icon: IconTrending },
    ],
  },
]

const SECTION_LABELS = SIDEBAR_GROUPS.flatMap(g => g.items).reduce((acc, item) => {
  acc[item.id] = item.label
  return acc
}, {})

// ── Drawer de Alertas Stock & FEFO (Google Stitch Slide-over) ────────────────
function AlertsDrawer({ open, onClose, products, onNavigate }) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const stockAlerts = useMemo(() => {
    return products
      .filter(p => p.stock === 0 || p.stock <= (p.lowStockThreshold || 15))
      .sort((a, b) => a.stock - b.stock)
  }, [products])

  const fefoAlerts = useMemo(() => {
    return products
      .map(p => {
        const expiryRaw = p.expiryDate || p.expiry_date || p.expiry || null
        const lotCode = p.lotNumber || p.lot_number || p.lote || p.batch_number || 'SIN-LOTE'
        const fefo = computeFefoStatus(expiryRaw)
        return { ...p, expiryRaw, lotCode, fefo }
      })
      .filter(p => p.fefo.status === 'expired' || p.fefo.status === 'critical' || p.fefo.status === 'warning')
      .sort((a, b) => (a.fefo.daysRemaining ?? 9999) - (b.fefo.daysRemaining ?? 9999))
  }, [products])

  if (!open) return null

  const totalAlerts = stockAlerts.length + fefoAlerts.length

  return (
    <div
      className={styles.alertsBackdrop}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={styles.alertsDrawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby="alerts-drawer-title"
      >
        <div className={styles.alertsHeader}>
          <div>
            <h2 id="alerts-drawer-title" className={styles.alertsTitle}>
              <IconAlert size={17} />
              <span>Alertas de Stock y FEFO</span>
            </h2>
            <p className={`${styles.alertsSub} tabular-nums`}>
              <strong>{totalAlerts}</strong> {totalAlerts === 1 ? 'incidencia activa' : 'incidencias activas'} en farmacia
            </p>
          </div>
          <button
            type="button"
            className={styles.iconCloseBtn}
            onClick={onClose}
            aria-label="Cerrar panel de alertas"
          >
            <IconX size={16} />
          </button>
        </div>

        <div className={styles.alertsBody}>
          {/* Grupo 1: Stock crítico / agotado */}
          <section aria-label="Alertas de stock bajo y agotado">
            <div className={styles.alertsGroupTitle}>
              <span>Stock Agotado y Bajo</span>
              <span className="mono">{stockAlerts.length}</span>
            </div>
            {stockAlerts.length === 0 ? (
              <div className={styles.alertsEmpty}>
                <IconCheck size={16} />
                <span>Todos los medicamentos están por encima del umbral mínimo.</span>
              </div>
            ) : (
              <div className={styles.alertList}>
                {stockAlerts.slice(0, 25).map(p => (
                  <div key={p.id} className={styles.alertRow}>
                    <div className={styles.alertRowMain}>
                      <div className={styles.alertRowName}>{p.name}</div>
                      <div className={`${styles.alertRowMeta} mono`}>
                        {p.sku || `ID-${p.id}`} · {p.proveedor || 'Sin proveedor'} · Stock {p.stock}/{p.lowStockThreshold || 15}
                      </div>
                    </div>
                    <div className={styles.alertRowRight}>
                      <span className={`badge ${p.stock === 0 ? 'badge-red' : 'badge-orange'} mono`}>
                        {p.stock === 0 ? 'AGOTADO' : `${p.stock} UDS`}
                      </span>
                      <button
                        type="button"
                        className={styles.alertActionBtn}
                        onClick={() => {
                          onNavigate('stock')
                          onClose()
                        }}
                      >
                        Solicitar Reposición
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Grupo 2: Lotes FEFO críticos y próximos */}
          <section aria-label="Alertas de caducidad FEFO">
            <div className={styles.alertsGroupTitle}>
              <span>Prioridad Caducidad FEFO</span>
              <span className="mono">{fefoAlerts.length}</span>
            </div>
            {fefoAlerts.length === 0 ? (
              <div className={styles.alertsEmpty}>
                <IconCheck size={16} />
                <span>Sin lotes vencidos ni próximos a caducar en los próximos 90 días.</span>
              </div>
            ) : (
              <div className={styles.alertList}>
                {fefoAlerts.slice(0, 25).map(p => (
                  <div key={p.id} className={styles.alertRow}>
                    <div className={styles.alertRowMain}>
                      <div className={styles.alertRowName}>{p.name}</div>
                      <div className={`${styles.alertRowMeta} mono`}>
                        {p.lotCode} · Vence {formatShortDate(p.expiryRaw)}
                      </div>
                    </div>
                    <div className={styles.alertRowRight}>
                      <span
                        className={`badge ${
                          p.fefo.status === 'expired' || p.fefo.status === 'critical'
                            ? 'badge-red'
                            : 'badge-orange'
                        } mono`}
                      >
                        {p.fefo.label}
                      </span>
                      <button
                        type="button"
                        className={styles.alertActionBtn}
                        onClick={() => {
                          onNavigate('inventory')
                          onClose()
                        }}
                      >
                        Revisar Lote
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

// ── Product Modal ────────────────────────────────────────────────────────────
function ProductModal({ product, onClose, onSave }) {
  const [form, setForm] = useState(
    product
      ? { ...product }
      : {
          name: '',
          cat: 'Analgésicos',
          price: '',
          stock: '',
          desc: '',
          activeIngredient: '',
          presentation: '',
          lote: '',
          expiry: '',
          proveedor: '',
          sku: '',
          lowStockThreshold: 15,
          requiresPrescription: false,
        }
  )
  const [errors, setErrors] = useState({})
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))
  const setCheck = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.checked }))

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const validate = () => {
    const errs = {}
    if (!form.name.trim()) errs.name = 'Requerido'
    if (!form.price || isNaN(form.price) || Number(form.price) < 0) errs.price = 'Precio inválido'
    if (form.stock === '' || isNaN(form.stock) || Number(form.stock) < 0) errs.stock = 'Stock inválido'
    if (!form.proveedor?.trim()) errs.proveedor = 'Requerido'
    if (!form.lote?.trim()) errs.lote = 'Requerido'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = () => {
    if (!validate()) return
    onSave({
      ...form,
      price: parseFloat(form.price),
      stock: parseInt(form.stock, 10),
      lowStockThreshold: parseInt(form.lowStockThreshold, 10) || 15,
    })
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        style={{ maxWidth: 600 }}
      >
        <div className={styles.modalHeader}>
          <h3 id="product-modal-title" className="modal-title" style={{ marginBottom: 0 }}>
            {product ? 'Editar producto y lote' : 'Registrar producto en catálogo'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className={styles.iconCloseBtn}
          >
            <IconX size={16} />
          </button>
        </div>

        <div className="form-group">
          <label htmlFor="prod-name" className="form-label">Nombre comercial *</label>
          <input
            id="prod-name"
            className={`form-input ${errors.name ? 'error' : ''}`}
            placeholder="Ej: Paracetamol 500mg"
            value={form.name}
            onChange={set('name')}
          />
          {errors.name && <div className="form-error">{errors.name}</div>}
        </div>

        <div className={styles.modalFormGrid}>
          <div className="form-group">
            <label htmlFor="prod-cat" className="form-label">Categoría</label>
            <select id="prod-cat" className="form-input" value={form.cat} onChange={set('cat')}>
              {CATEGORIES.filter(c => c !== 'Todos').map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="prod-sku" className="form-label">SKU</label>
            <input id="prod-sku" className="form-input mono" placeholder="ANA-001" value={form.sku || ''} onChange={set('sku')} />
          </div>
        </div>

        <div className={styles.modalFormGrid}>
          <div className="form-group">
            <label htmlFor="prod-dci" className="form-label">Principio activo (DCI)</label>
            <input id="prod-dci" className="form-input" placeholder="Ej: Acetaminofén 500 mg" value={form.activeIngredient || ''} onChange={set('activeIngredient')} />
          </div>
          <div className="form-group">
            <label htmlFor="prod-pres" className="form-label">Presentación</label>
            <input id="prod-pres" className="form-input" placeholder="Ej: Caja × 20 tabletas" value={form.presentation || ''} onChange={set('presentation')} />
          </div>
        </div>

        <div className={styles.modalFormGrid}>
          <div className="form-group">
            <label htmlFor="prod-price" className="form-label">Precio (RD$) *</label>
            <input
              id="prod-price"
              className={`form-input tabular-nums ${errors.price ? 'error' : ''}`}
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.price}
              onChange={set('price')}
            />
            {errors.price && <div className="form-error">{errors.price}</div>}
          </div>
          <div className="form-group">
            <label htmlFor="prod-stock" className="form-label">Stock (unidades) *</label>
            <input
              id="prod-stock"
              className={`form-input tabular-nums ${errors.stock ? 'error' : ''}`}
              type="number"
              min="0"
              placeholder="0"
              value={form.stock}
              onChange={set('stock')}
            />
            {errors.stock && <div className="form-error">{errors.stock}</div>}
          </div>
        </div>

        <div className={styles.modalFormGrid}>
          <div className="form-group">
            <label htmlFor="prod-threshold" className="form-label">Alerta bajo stock</label>
            <input
              id="prod-threshold"
              className="form-input tabular-nums"
              type="number"
              min="1"
              value={form.lowStockThreshold || 15}
              onChange={set('lowStockThreshold')}
            />
          </div>
          <div className="form-group">
            <label htmlFor="prod-expiry" className="form-label">Fecha de vencimiento</label>
            <input id="prod-expiry" className="form-input mono" type="date" value={form.expiry || ''} onChange={set('expiry')} />
          </div>
        </div>

        <div className={styles.modalFormGrid}>
          <div className="form-group">
            <label htmlFor="prod-lote" className="form-label">Lote *</label>
            <input
              id="prod-lote"
              className={`form-input mono ${errors.lote ? 'error' : ''}`}
              placeholder="LOT-2026-001"
              value={form.lote || ''}
              onChange={set('lote')}
            />
            {errors.lote && <div className="form-error">{errors.lote}</div>}
          </div>
          <div className="form-group">
            <label htmlFor="prod-prov" className="form-label">Proveedor / Laboratorio *</label>
            <input
              id="prod-prov"
              className={`form-input ${errors.proveedor ? 'error' : ''}`}
              placeholder="Laboratorios Rowe"
              value={form.proveedor || ''}
              onChange={set('proveedor')}
            />
            {errors.proveedor && <div className="form-error">{errors.proveedor}</div>}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="prod-desc" className="form-label">Descripción clínica breve</label>
          <textarea
            id="prod-desc"
            className="form-input"
            style={{ minHeight: 70, resize: 'vertical' }}
            placeholder="Indicaciones principales..."
            value={form.desc || ''}
            onChange={set('desc')}
          />
        </div>

        <div className={styles.modalCheckRow}>
          <input
            type="checkbox"
            id="rx"
            checked={!!form.requiresPrescription}
            onChange={setCheck('requiresPrescription')}
          />
          <label htmlFor="rx">
            Requiere prescripción médica (Rx)
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn-primary" onClick={handleSave}>
            {product ? 'Guardar cambios' : 'Registrar producto'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Confirm Delete Modal (sin window.confirm) ────────────────────────────────
function ConfirmDeleteModal({ product, onCancel, onConfirm }) {
  useEffect(() => {
    if (!product) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [product, onCancel])

  if (!product) return null

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        style={{ maxWidth: 420 }}
      >
        <div className={styles.modalHeader}>
          <h3 id="delete-modal-title" className="modal-title" style={{ marginBottom: 0 }}>
            Eliminar producto
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar diálogo de confirmación"
            className={styles.iconCloseBtn}
          >
            <IconX size={16} />
          </button>
        </div>
        <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
          ¿Confirmas eliminar <strong>{product.name}</strong> (<span className="mono">{product.sku || 'S/SKU'}</span>) del catálogo? Esta acción no se puede deshacer.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onCancel}>Cancelar</button>
          <button
            type="button"
            className={`btn-primary ${styles.dangerBtn}`}
            onClick={onConfirm}
          >
            Eliminar producto
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Inventory Section ────────────────────────────────────────────────────────
function InventorySection() {
  const { products, addProduct, updateProduct, deleteProduct, showToast } = useApp()
  const [modal, setModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [searchProd, setSearchProd] = useState('')
  const [catFilter, setCatFilter] = useState('Todos')
  const [stockFilter, setStockFilter] = useState('all')
  const [visibleRows, setVisibleRows] = useState(40)

  const filtered = useMemo(() => products.filter(p => {
    const lot = getLotCode(p)
    const matchSearch = !searchProd ||
      p.name.toLowerCase().includes(searchProd.toLowerCase()) ||
      (p.sku || '').toLowerCase().includes(searchProd.toLowerCase()) ||
      lot.toLowerCase().includes(searchProd.toLowerCase())
    const matchCat = catFilter === 'Todos' || p.cat === catFilter
    const threshold = p.lowStockThreshold || 15
    const matchStock =
      stockFilter === 'all' ||
      (stockFilter === 'out' && p.stock === 0) ||
      (stockFilter === 'low' && p.stock > 0 && p.stock <= threshold) ||
      (stockFilter === 'ok' && p.stock > threshold)
    return matchSearch && matchCat && matchStock
  }), [products, searchProd, catFilter, stockFilter])

  const handleSave = async (data) => {
    try {
      if (modal === 'add') {
        await addProduct(data)
        showToast('Producto registrado en el catálogo', 'green')
      } else {
        await updateProduct(modal.id, data)
        showToast('Producto actualizado', 'blue')
      }
      setModal(null)
    } catch (err) {
      showToast(err?.message || 'Operación protegida en modo demostración', 'orange')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteProduct(deleteTarget.id)
      showToast(`${deleteTarget.name} eliminado`, 'red')
      setDeleteTarget(null)
    } catch (err) {
      showToast(err?.message || 'Operación protegida en modo demostración', 'orange')
      setDeleteTarget(null)
    }
  }

  const getStockBadge = (p) => {
    if (p.stock === 0) return <span className="badge badge-red">Sin stock</span>
    if (p.stock <= (p.lowStockThreshold || 15)) return <span className="badge badge-orange mono">Bajo ({p.stock})</span>
    return <span className="badge badge-green mono">OK ({p.stock})</span>
  }

  return (
    <>
      {modal && (
        <ProductModal
          product={modal === 'add' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
      <ConfirmDeleteModal
        product={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className={styles.invHeader}>
          <div>
            <h2 className={styles.sectionTitle}>
              <IconPackage size={17} />
              <span>Catálogo e Inventario de Lotes</span>
            </h2>
            <p className={`${styles.sectionSub} tabular-nums`}>
              {formatProductCount(products.length)} · {products.filter(p => p.stock === 0).length} sin stock ·{' '}
              {products.filter(p => p.stock > 0 && p.stock <= (p.lowStockThreshold || 15)).length} stock bajo
            </p>
          </div>
          <div className={styles.toolbarControls}>
            <div className={styles.invSearch}>
              <IconSearch size={14} />
              <input
                placeholder="Buscar nombre, SKU o lote..."
                value={searchProd}
                onChange={e => setSearchProd(e.target.value)}
                aria-label="Buscar producto por nombre, SKU o lote"
              />
            </div>
            <select
              className={styles.filterSelect}
              value={catFilter}
              onChange={e => setCatFilter(e.target.value)}
              aria-label="Filtrar por categoría"
            >
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <select
              className={styles.filterSelect}
              value={stockFilter}
              onChange={e => setStockFilter(e.target.value)}
              aria-label="Filtrar por nivel de stock"
            >
              <option value="all">Todos los niveles</option>
              <option value="ok">Stock OK</option>
              <option value="low">Bajo stock</option>
              <option value="out">Sin stock</option>
            </select>
            <button type="button" className="btn-primary" onClick={() => setModal('add')}>
              <IconPlus size={14} />
              <span>Registrar Lote</span>
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>SKU</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Lote</th>
                <th>Caducidad FEFO</th>
                <th>Proveedor</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, visibleRows).map(p => {
                const expiryRaw = p.expiryDate || p.expiry_date || p.expiry || null
                const fefo = computeFefoStatus(expiryRaw)
                const expiryColor =
                  fefo.status === 'expired' || fefo.status === 'critical'
                    ? 'var(--status-crit)'
                    : fefo.status === 'warning'
                      ? 'var(--status-warn)'
                      : 'var(--ink-secondary)'
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className={styles.prodThumb}>
                          {p.image ? (
                            <img src={p.image} alt={p.name} referrerPolicy="no-referrer" />
                          ) : (
                            <IconPackage size={16} />
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--ink-primary)' }}>{p.name}</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{p.cat}</span>
                            {p.requiresPrescription && (
                              <span className="badge badge-blue" style={{ padding: '0px 5px', fontSize: '0.66rem' }}>Rx</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ color: 'var(--ink-tertiary)', fontSize: '0.8rem' }}>{p.sku || '—'}</td>
                    <td className="tabular-nums" style={{ color: 'var(--accent-dark)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      RD${currencyFmt.format(Number(p.price) || 0)}
                    </td>
                    <td>{getStockBadge(p)}</td>
                    <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', whiteSpace: 'nowrap' }}>
                      {getLotCode(p) || '—'}
                    </td>
                    <td className="tabular-nums" style={{ fontSize: '0.8rem', color: expiryColor, fontWeight: fefo.status !== 'safe' ? 600 : 400, whiteSpace: 'nowrap' }}>
                      {expiryRaw ? formatShortDate(expiryRaw) : '—'}
                    </td>
                    <td style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)' }}>{p.proveedor || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => setModal(p)}
                          aria-label={`Editar ${p.name}`}
                        >
                          <IconEdit size={14} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.actionDel}`}
                          onClick={() => setDeleteTarget(p)}
                          aria-label={`Eliminar ${p.name}`}
                        >
                          <IconTrash size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className={styles.emptyCell}>
                    No se encontraron productos con los filtros actuales
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {filtered.length > visibleRows && (
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}>
                Mostrando {visibleRows} de {filtered.length} productos
              </span>
              <button type="button" className="btn-ghost" onClick={() => setVisibleRows(v => v + 50)}>
                Cargar 50 más
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// ── Orders Section ───────────────────────────────────────────────────────────
function OrdersSection() {
  const { showToast, orders: localOrders } = useApp()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  const fetchOrders = useCallback((status) => {
    return adminApi.getOrders(status && status !== 'all' ? { status } : {})
      .then(res => setOrders(res.data || []))
      .catch(() => setOrders(localOrders || []))
      .finally(() => setLoading(false))
  }, [localOrders])

  const load = (status) => {
    setLoading(true)
    return fetchOrders(status)
  }

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const filtered = orders.filter(o => filter === 'all' || o.status === filter)
  const statusClass = {
    Pendiente: 'badge-orange',
    Enviado:   'badge-blue',
    Entregado: 'badge-green',
    Cancelado: 'badge-red',
  }

  const handleStatus = async (id, status) => {
    try {
      await adminApi.updateOrderStatus(id, status)
      setOrders(prev => prev.map(o => (o.id === id ? { ...o, status } : o)))
      showToast(`Estado de orden actualizado a ${status}`, 'blue')
    } catch (err) {
      showToast(err?.message || 'No se pudo actualizar', 'red')
    }
  }

  return (
    <div className={styles.sectionStack}>
      <div className={styles.toolbarControls} style={{ justifyContent: 'space-between' }}>
        <div className={styles.toolbarControls} role="group" aria-label="Filtrar órdenes por estado">
          {['all', 'Pendiente', 'Enviado', 'Entregado', 'Cancelado'].map(s => (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              className={`${filter === s ? 'btn-primary' : 'btn-ghost'} tabular-nums`}
              onClick={() => setFilter(s)}
            >
              {s === 'all' ? `Todos (${orders.length})` : `${s} (${orders.filter(o => o.status === s).length})`}
            </button>
          ))}
        </div>
        <button type="button" className="btn-ghost" onClick={() => load()}>
          <IconRefresh size={14} />
          <span>Actualizar</span>
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
            <div className="spinner spinner-dark" style={{ width: 24, height: 24 }} />
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Orden</th>
                  <th>Paciente / Cliente</th>
                  <th>Productos</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className={styles.emptyCell}>
                      No hay órdenes en esta categoría
                    </td>
                  </tr>
                )}
                {filtered.map(o => (
                  <tr key={o.order_number || o.id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                        {o.order_number || o.id}
                      </div>
                      {o.prescriptionRef && (
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--status-rx-dark)' }}>
                          Rx: {o.prescriptionRef}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                        {o.user_name || o.customerName || '—'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-tertiary)' }}>
                        {o.user_email || ''}
                      </div>
                    </td>
                    <td className="tabular-nums" style={{ fontSize: '0.82rem', color: 'var(--ink-tertiary)', whiteSpace: 'nowrap' }}>
                      {formatLineCount(o.items?.length || 0)}
                    </td>
                    <td className="tabular-nums" style={{ color: 'var(--accent-dark)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      RD${currencyFmt.format(Number(o.total || 0))}
                    </td>
                    <td>
                      <span className={`badge ${statusClass[o.status] || 'badge-green'}`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="mono" style={{ fontSize: '0.79rem', color: 'var(--ink-tertiary)' }}>
                      {formatShortDate(o.created_at || o.date)}
                    </td>
                    <td>
                      <select
                        className={styles.filterSelect}
                        value={o.status}
                        onChange={e => handleStatus(o.id, e.target.value)}
                        aria-label={`Cambiar estado de orden ${o.order_number || o.id}`}
                      >
                        {['Pendiente', 'Enviado', 'Entregado', 'Cancelado'].map(s => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Users Section ────────────────────────────────────────────────────────────
function UsersSection() {
  const { showToast } = useApp()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchUsers = useCallback(() => {
    return adminApi.getUsers({ limit: 100 })
      .then(res => setUsers(res.data || []))
      .catch(err => showToast(err?.message || 'Error al cargar usuarios', 'red'))
      .finally(() => setLoading(false))
  }, [showToast])

  const load = () => {
    setLoading(true)
    return fetchUsers()
  }

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  const handleToggle = async (id, isActive) => {
    try {
      await adminApi.toggleUser(id)
      setUsers(prev => prev.map(u => (u.id === id ? { ...u, is_active: !u.is_active } : u)))
      showToast(isActive ? 'Usuario suspendido' : 'Usuario reactivado', 'blue')
    } catch (err) {
      showToast(err?.message || 'No se pudo actualizar el usuario', 'red')
    }
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className={styles.invHeader}>
        <div>
          <h2 className={styles.sectionTitle}>
            <IconUsers size={17} />
            <span>Usuarios registrados</span>
          </h2>
          <p className={`${styles.sectionSub} mono`}>
            {users.length} cuentas activas e inactivas
          </p>
        </div>
        <button type="button" className="btn-ghost" onClick={load}>
          <IconRefresh size={14} />
          <span>Actualizar</span>
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
          <div className="spinner spinner-dark" style={{ width: 24, height: 24 }} />
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Pedidos</th>
                <th>Total facturado</th>
                <th>Estado</th>
                <th>Registro</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    Sin usuarios registrados aún
                  </td>
                </tr>
              )}
              {users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{u.name}</td>
                  <td style={{ color: 'var(--ink-tertiary)', fontSize: '0.84rem' }}>{u.email}</td>
                  <td className="mono">{u.total_orders}</td>
                  <td className="mono" style={{ color: 'var(--accent-dark)', fontWeight: 600 }}>
                    RD${currencyFmt.format(parseFloat(u.total_spent || 0))}
                  </td>
                  <td>
                    <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                      {u.is_active ? 'Activo' : 'Suspendido'}
                    </span>
                  </td>
                  <td className="mono" style={{ color: 'var(--ink-tertiary)', fontSize: '0.8rem' }}>
                    {formatShortDate(u.created_at)}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={u.is_active ? 'btn-ghost' : 'btn-primary'}
                      onClick={() => handleToggle(u.id, u.is_active)}
                    >
                      {u.is_active ? 'Suspender' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ── Reports Section ──────────────────────────────────────────────────────────
function ReportsSection() {
  const { orders, products } = useApp()
  const [period, setPeriod] = useState('month')

  const now = new Date()
  const filtered = orders.filter(o => {
    const d = new Date(o.created_at || o.date)
    if (period === 'today') return d.toDateString() === now.toDateString()
    if (period === 'week') return (now - d) / 86400000 <= 7
    if (period === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    return true
  })

  const totalRevenue = filtered.reduce((s, o) => s + Number(o.total || 0), 0)
  const totalOrders = filtered.length
  const avgOrder = totalOrders ? totalRevenue / totalOrders : 0
  const totalItems = filtered.reduce((s, o) => s + (o.items?.reduce((a, i) => a + i.qty, 0) || 0), 0)

  const catSales = {}
  filtered.forEach(o => o.items?.forEach(i => {
    const p = products.find(pr => pr.id === i.id)
    const cat = p?.cat || i.cat || 'General'
    catSales[cat] = (catSales[cat] || 0) + i.price * i.qty
  }))
  const catTotal = Object.values(catSales).reduce((s, v) => s + v, 0)
  const catColors = {
    Analgésicos: 'var(--accent)',
    Vitaminas: 'var(--status-rx)',
    Antibióticos: 'var(--status-warn)',
    'Cuidado Personal': 'var(--surface-cypress)',
  }

  const stats = [
    { label: 'Ingresos', value: `RD$${currencyFmt.format(totalRevenue)}`, sub: period === 'today' ? 'hoy' : period === 'week' ? 'esta semana' : period === 'month' ? 'este mes' : 'histórico', color: 'var(--accent-dark)' },
    { label: 'Pedidos', value: totalOrders, sub: totalOrders === 1 ? 'orden procesada' : 'órdenes procesadas', color: 'var(--status-rx-dark)' },
    { label: 'Unidades vendidas', value: totalItems, sub: 'en el período', color: 'var(--accent-dark)' },
    { label: 'Ticket promedio', value: `RD$${currencyFmt.format(avgOrder)}`, sub: 'por orden', color: 'var(--ink-primary)' },
  ]

  const alerts = products.filter(p => p.stock === 0 || p.stock <= (p.lowStockThreshold || 15))

  return (
    <div className={styles.sectionStack}>
      <div className={styles.toolbarControls} role="group" aria-label="Filtrar reportes por período">
        {[['today', 'Hoy'], ['week', 'Esta semana'], ['month', 'Este mes'], ['all', 'Histórico']].map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={period === v}
            className={period === v ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setPeriod(v)}
          >
            {l}
          </button>
        ))}
      </div>

      <div className={styles.reportKpiGrid}>
        {stats.map(s => (
          <div key={s.label} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-tertiary)', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {s.label}
            </div>
            <div className="tabular-nums" style={{ fontSize: '1.28rem', fontWeight: 700, color: s.color, letterSpacing: '-0.02em' }}>
              {s.value}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', marginTop: 4 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div className={styles.reportCols}>
        <div className="card" style={{ padding: 20 }}>
          <h3 className={styles.sectionTitle} style={{ marginBottom: 16 }}>
            <IconChart size={16} />
            <span>Ventas por categoría</span>
          </h3>
          {Object.keys(catSales).length === 0 ? (
            <p style={{ color: 'var(--ink-tertiary)', fontSize: '0.85rem' }}>Sin ventas registradas en este período</p>
          ) : (
            Object.entries(catSales)
              .sort(([, a], [, b]) => b - a)
              .map(([cat, amt]) => (
                <div key={cat} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: '0.84rem' }}>
                    <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{cat}</span>
                    <span className="mono" style={{ color: 'var(--ink-tertiary)' }}>
                      RD${currencyFmt.format(amt)} ({catTotal ? ((amt / catTotal) * 100).toFixed(0) : 0}%)
                    </span>
                  </div>
                  <div className={styles.reportBarTrack}>
                    <div
                      className={styles.reportBarFill}
                      style={{
                        width: `${catTotal ? (amt / catTotal) * 100 : 0}%`,
                        background: catColors[cat] || 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              ))
          )}
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 className={styles.sectionTitle} style={{ marginBottom: 16 }}>
            <IconAlert size={16} />
            <span className="tabular-nums">Alertas de stock ({alerts.length})</span>
          </h3>
          {alerts.length === 0 ? (
            <div className={styles.alertsEmpty}>
              <IconCheck size={16} />
              <span>Todo el inventario está en niveles óptimos</span>
            </div>
          ) : (
            <div className={styles.alertList}>
              {alerts.map(p => (
                <div key={p.id} className={styles.alertRow}>
                  <div className={styles.alertRowMain}>
                    <div className={styles.alertRowName}>{p.name}</div>
                    <div className={styles.alertRowMeta}>Proveedor: {p.proveedor || '—'}</div>
                  </div>
                  {p.stock === 0 ? (
                    <span className="badge badge-red">Agotado</span>
                  ) : (
                    <span className="badge badge-orange mono">{p.stock} uds.</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className={styles.invHeader}>
          <h3 className={styles.sectionTitle}>
            <IconClipboard size={16} />
            <span className="tabular-nums">Últimas órdenes del período ({filtered.length})</span>
          </h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Orden</th>
                <th>Paciente / Cliente</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>
                    Sin órdenes en este período
                  </td>
                </tr>
              )}
              {filtered.slice(0, 10).map(o => (
                <tr key={o.order_number || o.id}>
                  <td className="mono" style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{o.order_number || o.id}</td>
                  <td>{o.user_name || o.customerName || '—'}</td>
                  <td className="mono" style={{ color: 'var(--accent-dark)', fontWeight: 700 }}>
                    RD${currencyFmt.format(Number(o.total || 0))}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        {
                          Pendiente: 'badge-orange',
                          Enviado: 'badge-blue',
                          Entregado: 'badge-green',
                          Cancelado: 'badge-red',
                        }[o.status] || 'badge-green'
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                    {formatShortDate(o.created_at || o.date)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ── Admin Page (TuFarmacia Consola — ERP y POS) ──────────────────────────────
export default function Admin() {
  const { user, products, lowStockProducts, outOfStockProducts, logout, showToast } = useApp()
  const navigate = useNavigate()
  const [activeSection, setActiveSection] = useState('pos')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false)

  const stockAlertCount = lowStockProducts.length + outOfStockProducts.length
  const fefoAlertCount = useMemo(() => {
    return products.filter(p => {
      const status = computeFefoStatus(p.expiryDate || p.expiry_date || p.expiry || null).status
      return status === 'expired' || status === 'critical' || status === 'warning'
    }).length
  }, [products])
  const totalAlertCount = stockAlertCount + fefoAlertCount

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileNavOpen])

  const handleSelectSection = (id) => {
    setActiveSection(id)
    setMobileNavOpen(false)
  }

  const handleLogout = () => {
    setMobileNavOpen(false)
    logout()
    showToast('Sesión cerrada correctamente', 'blue')
    navigate('/')
  }

  const demoTooltip =
    'Entorno demo controlado: vista de evaluación con datos PII enmascarados y protección contra cambios destructivos en catálogo y usuarios.'

  const renderSection = () => {
    switch (activeSection) {
      case 'pos':
        return (
          <PosWorkstation
            onNavigateSection={handleSelectSection}
            onOpenAlertsDrawer={() => setAlertsDrawerOpen(true)}
            isDemo={Boolean(user?.isDemo)}
            demoTooltip={demoTooltip}
          />
        )
      case 'inventory': return <InventorySection />
      case 'stock':     return <InventoryPanel />
      case 'orders':    return <OrdersSection />
      case 'dashboard': return <Dashboard />
      case 'users':     return <UsersSection />
      case 'reports':   return <ReportsSection />
      default:
        return (
          <PosWorkstation
            onNavigateSection={handleSelectSection}
            onOpenAlertsDrawer={() => setAlertsDrawerOpen(true)}
            isDemo={Boolean(user?.isDemo)}
            demoTooltip={demoTooltip}
          />
        )
    }
  }

  const roleLabel = ROLE_LABELS[user?.role] || 'Personal Clínico'

  return (
    <div className={styles.consolaShell}>
      {/* Backdrop del drawer móvil/tablet */}
      {mobileNavOpen && (
        <div
          className={styles.drawerBackdrop}
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Rail izquierdo oscuro (#0F1A17 · 228px fijo en desktop, drawer en <= 1024px) */}
      <aside
        id="consola-sidebar"
        role={mobileNavOpen ? 'dialog' : undefined}
        aria-modal={mobileNavOpen ? 'true' : undefined}
        className={`${styles.sidebar} ${mobileNavOpen ? styles.sidebarOpen : ''}`}
        aria-label="Navegación de TuFarmacia Consola"
      >
        <div className={styles.sidebarBrand}>
          <div className={styles.brandRow}>
            <span className={styles.brandMark}>
              <IconCrossBrand size={16} />
            </span>
            <div>
              <div className={styles.brandTitle}>TuFarmacia Consola</div>
              <div className={styles.brandSub}>ERP · POS CLÍNICO</div>
            </div>
          </div>
          <button
            type="button"
            className={styles.sidebarCloseBtn}
            onClick={() => setMobileNavOpen(false)}
            aria-label="Cerrar menú de consola"
          >
            <IconX size={16} />
          </button>
        </div>

        <nav className={styles.sidebarNav} aria-label="Módulos de Consola">
          {SIDEBAR_GROUPS.map(group => (
            <div key={group.title} className={styles.navGroup}>
              <div className={styles.navGroupLabel}>{group.title}</div>
              {group.items.map(item => {
                const NavIcon = item.Icon
                const isActive = activeSection === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    className={`${styles.sidebarItem} ${isActive ? styles.sidebarActive : ''}`}
                    onClick={() => handleSelectSection(item.id)}
                  >
                    <NavIcon size={16} />
                    <span>{item.label}</span>
                    {item.id === 'reports' && totalAlertCount > 0 && (
                      <span className={`${styles.sidebarBadge} tabular-nums`}>{totalAlertCount}</span>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.sidebarUser}>
            <div className={styles.sidebarUserAvatar}>
              <IconShield size={16} />
            </div>
            <div className={styles.sidebarUserInfo}>
              <div className={styles.sidebarUserName}>{user?.name ?? 'Operador'}</div>
              <div className={styles.sidebarUserRole}>{roleLabel}</div>
            </div>
          </div>

          <div className={styles.sidebarFooterActions}>
            <Link
              to="/"
              className={styles.sidebarStoreLink}
              onClick={() => setMobileNavOpen(false)}
            >
              <span aria-hidden="true">←</span>
              <span>Ver tienda</span>
            </Link>
            <button
              type="button"
              className={styles.sidebarLogoutBtn}
              onClick={handleLogout}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Área de trabajo derecha */}
      <div className={styles.workspace}>
        {/* Barra superior compacta de Consola en tablet/móvil (<= 1024px · 56px) */}
        <header className={styles.mobileConsolaBar}>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setMobileNavOpen(true)}
            aria-expanded={mobileNavOpen}
            aria-controls="consola-sidebar"
            aria-label="Abrir navegación de consola"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <span className={styles.mobileSectionLabel}>
            {SECTION_LABELS[activeSection] || 'Mostrador POS'}
          </span>

          <button
            type="button"
            className={styles.mobileAlertBtn}
            onClick={() => setAlertsDrawerOpen(true)}
            aria-label={`Abrir alertas de stock y FEFO (${totalAlertCount})`}
          >
            <IconAlert size={14} />
            <span className={styles.mobileAlertText}>Alertas Stock</span>
            <span className={`${styles.mobileAlertCount} tabular-nums`}>{totalAlertCount}</span>
          </button>
        </header>

        <section className={styles.content} aria-label="Área operativa de consola">
          {activeSection !== 'pos' && (
            <div className={styles.sectionTopBar}>
              <h1 className={styles.sectionHeading}>
                {SECTION_LABELS[activeSection] || 'Consola Operativa'}
              </h1>
              <div className={styles.sectionTopActions}>
                {user?.isDemo && (
                  <span className={styles.demoPill} title={demoTooltip} role="status">
                    <IconShield size={13} />
                    <span>Entorno demo controlado</span>
                  </span>
                )}
                <button
                  type="button"
                  className={styles.sectionAlertBtn}
                  onClick={() => setAlertsDrawerOpen(true)}
                >
                  <IconAlert size={14} />
                  <span>Alertas Stock</span>
                  <span className={`${styles.sectionAlertCount} tabular-nums`}>{totalAlertCount}</span>
                </button>
              </div>
            </div>
          )}
          {renderSection()}
        </section>
      </div>

      {/* Drawer lateral derecho de Alertas Stock & FEFO */}
      <AlertsDrawer
        open={alertsDrawerOpen}
        onClose={() => setAlertsDrawerOpen(false)}
        products={products}
        onNavigate={handleSelectSection}
      />
    </div>
  )
}
