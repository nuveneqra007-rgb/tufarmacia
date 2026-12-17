import { useState, useMemo, useRef, useEffect } from 'react'
import { computeFefoStatus, canDispenseRx } from '@tufarmacia/shared'
import { useApp } from '../context/AppContext.jsx'
import {
  formatLotCount,
  formatOrderCount,
  formatReceiptCount,
  computeCashChange,
} from '../utils/posHelpers.js'
import {
  IconSearch,
  IconPlus,
  IconMinus,
  IconTrash,
  IconCheck,
  IconShield,
  IconAlert,
  IconClipboard,
} from './Icons.jsx'
import styles from './PosWorkstation.module.css'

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

const FEFO_FILTERS = [
  { id: 'all',      label: 'Todos' },
  { id: 'critical', label: '< 30d / Venc.' },
  { id: 'warning',  label: '< 90d' },
  { id: 'safe',     label: 'Vigente' },
  { id: 'rx',       label: 'Receta Rx' },
]

export default function PosWorkstation({
  onNavigateSection,
  onOpenAlertsDrawer,
  isDemo = false,
  demoTooltip = '',
}) {
  const { products, orders, user, placeOrder, showToast, TAX_RATE } = useApp()
  const [query, setQuery] = useState('')
  const [fefoFilter, setFefoFilter] = useState('all')
  const [visibleRows, setVisibleRows] = useState(40)
  const [posItems, setPosItems] = useState([])
  const [patientName, setPatientName] = useState('')
  const [rxRef, setRxRef] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [cashReceived, setCashReceived] = useState('')
  const [checks, setChecks] = useState({
    identity: false,
    dosage: false,
    interactions: false,
  })
  const [dispensing, setDispensing] = useState(false)
  const searchInputRef = useRef(null)

  const staffCanDispenseRx = canDispenseRx(user?.role)

  // Atajo de teclado '/' enfoca el buscador POS al estilo consola clínica
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Enriquecer productos con telemetría FEFO real y ordenar por prioridad FEFO (vence primero arriba)
  const enrichedProducts = useMemo(() => {
    return products
      .map(p => {
        const expiryRaw = p.expiryDate || p.expiry_date || p.expiry || null
        const lotCode = p.lotNumber || p.lot_number || p.lote || p.batch_number || 'SIN-LOTE'
        const fefo = computeFefoStatus(expiryRaw)
        return {
          ...p,
          expiryRaw,
          lotCode,
          fefo,
        }
      })
      .sort((a, b) => {
        const da = a.fefo.daysRemaining ?? 99999
        const db = b.fefo.daysRemaining ?? 99999
        return da - db
      })
  }, [products])

  // KPIs de precisión operativa
  const kpis = useMemo(() => {
    const activeOrders = orders.filter(o => o.status !== 'Cancelado')
    const shiftRevenue = activeOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0)
    const activeOrdersCount = activeOrders.length
    const crit30 = enrichedProducts.filter(
      p => p.fefo.status === 'expired' || p.fefo.status === 'critical'
    ).length
    const warn90 = enrichedProducts.filter(p => p.fefo.status === 'warning').length
    const pendingOrders = orders.filter(
      o => o.status === 'Pendiente' || o.status === 'Confirmado' || o.status === 'En preparación'
    ).length
    const lowStockCount = products.filter(
      p => p.stock === 0 || p.stock <= (p.lowStockThreshold || 15)
    ).length
    const totalAlertsCount = lowStockCount + crit30 + warn90

    return { shiftRevenue, activeOrdersCount, crit30, warn90, pendingOrders, lowStockCount, totalAlertsCount }
  }, [enrichedProducts, orders, products])

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase()
    return enrichedProducts.filter(p => {
      const matchFilter =
        fefoFilter === 'all' ||
        (fefoFilter === 'critical' && (p.fefo.status === 'expired' || p.fefo.status === 'critical')) ||
        (fefoFilter === 'warning' && p.fefo.status === 'warning') ||
        (fefoFilter === 'safe' && p.fefo.status === 'safe') ||
        (fefoFilter === 'rx' && Boolean(p.requiresPrescription))

      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.activeIngredient || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        p.lotCode.toLowerCase().includes(q)

      return matchFilter && matchQuery
    })
  }, [enrichedProducts, fefoFilter, query])

  // Cálculos del ticket POS
  const hasRxInTicket = posItems.some(i => i.requiresPrescription)
  const allChecksChecked = checks.identity && checks.dosage && checks.interactions
  const posSubtotal = posItems.reduce((sum, i) => sum + Number(i.price) * i.qty, 0)
  const posTax = posSubtotal * (TAX_RATE || 0.18)
  const posTotal = posSubtotal + posTax
  const cashCalc = useMemo(() => computeCashChange(cashReceived, posTotal), [cashReceived, posTotal])

  const addToPos = (product) => {
    if (product.stock === 0) {
      showToast(`${product.name} no tiene stock disponible`, 'orange')
      return
    }
    if (product.fefo.status === 'expired') {
      showToast(`Bloqueado: lote ${product.lotCode} vencido (protocolo FEFO)`, 'red')
      return
    }
    const existing = posItems.find(i => i.id === product.id)
    if (existing && existing.qty >= product.stock) {
      showToast(`Stock máximo en lote (${product.stock} u.)`, 'orange')
      return
    }
    setPosItems(prev => {
      const found = prev.find(i => i.id === product.id)
      if (found) {
        return prev.map(i => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i))
      }
      return [...prev, { ...product, qty: 1 }]
    })
  }

  const updatePosQty = (id, delta) => {
    setPosItems(prev =>
      prev
        .map(item => {
          if (item.id !== id) return item
          const liveProd = products.find(p => p.id === id)
          const maxStock = liveProd ? liveProd.stock : item.stock
          const next = Math.min(Math.max(0, item.qty + delta), maxStock)
          return { ...item, qty: next }
        })
        .filter(item => item.qty > 0)
    )
  }

  const removePosItem = (id) => {
    setPosItems(prev => prev.filter(item => item.id !== id))
  }

  const clearPos = () => {
    setPosItems([])
    setPatientName('')
    setRxRef('')
    setCashReceived('')
    setChecks({ identity: false, dosage: false, interactions: false })
  }

  const canSubmitDispense =
    posItems.length > 0 &&
    !dispensing &&
    (!hasRxInTicket || (staffCanDispenseRx && allChecksChecked && rxRef.trim().length >= 3))

  const handleDispense = async () => {
    if (!posItems.length) return
    if (hasRxInTicket && !staffCanDispenseRx) {
      showToast('Tu rol no tiene permiso para dispensar fórmulas bajo Receta Rx', 'red')
      return
    }
    if (hasRxInTicket && (!allChecksChecked || rxRef.trim().length < 3)) {
      showToast('Completa los 3 controles farmacéuticos y el código de Receta Rx', 'orange')
      return
    }

    setDispensing(true)
    try {
      const order = await placeOrder({
        user_name: patientName.trim() || 'Paciente Mostrador POS',
        customerName: patientName.trim() || 'Paciente Mostrador POS',
        items: posItems.map(i => ({
          id: i.id,
          name: i.name,
          price: Number(i.price),
          qty: i.qty,
          sku: i.sku,
          lote: i.lotCode,
        })),
        subtotal: posSubtotal,
        tax: posTax,
        total: posTotal,
        paymentMethod,
        prescriptionRef: rxRef.trim() || undefined,
        channel: 'pos',
      })
      showToast(
        `Dispensación ${order.order_number || order.id} validada · Stock actualizado`,
        'green'
      )
      clearPos()
    } catch {
      showToast('Error al registrar la dispensación en mostrador', 'red')
    } finally {
      setDispensing(false)
    }
  }

  const getFefoBadgeClass = (status) => {
    if (status === 'expired' || status === 'critical') return styles.fefoCrit
    if (status === 'warning') return styles.fefoWarn
    if (status === 'safe') return styles.fefoSafe
    return styles.fefoMuted
  }

  return (
    <div className={styles.workstation}>
      {/* ── BARRA DE COMANDOS SUPERIOR ───────────────────────────────────── */}
      <div className={styles.commandBar}>
        <div className={styles.commandSearch}>
          <IconSearch size={16} className={styles.commandSearchIcon} />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar SKU, lote o DCI..."
            aria-label="Buscar en consola POS por SKU, lote, medicamento o DCI"
          />
          <kbd className={styles.shortcutKey} aria-hidden="true">/</kbd>
        </div>

        <div className={styles.commandActions}>
          {isDemo && (
            <span
              className={styles.demoPill}
              title={demoTooltip}
              role="status"
            >
              <IconShield size={13} />
              <span>Entorno demo</span>
            </span>
          )}

          <button
            type="button"
            className={styles.alertDrawerBtn}
            onClick={onOpenAlertsDrawer}
          >
            <IconAlert size={15} />
            <span>Alertas Stock</span>
            <span className={`${styles.alertCount} tabular-nums`}>{kpis.totalAlertsCount}</span>
          </button>
        </div>
      </div>

      {/* ── ENCABEZADO OPERATIVO COMPACTO ────────────────────────────────── */}
      <div className={styles.workHeader}>
        <div>
          <h1 className={styles.workTitle}>Consola de Dispensación y Prioridad FEFO</h1>
          <p className={styles.workSub}>
            Ordenado por caducidad más próxima (First Expired, First Out) · Regente activo:{' '}
            <strong>{user?.name || 'Operador'}</strong>
          </p>
        </div>
      </div>

      {/* ── TIRA DE 4 KPIS DE PRECISIÓN ──────────────────────────────────── */}
      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiAccent}`}>
          <span className={styles.kpiLabel}>FACTURACIÓN TURNO</span>
          <strong className={`${styles.kpiValue} tabular-nums`}>
            RD${currencyFmt.format(kpis.shiftRevenue)}
          </strong>
          <span className={`${styles.kpiMeta} tabular-nums`}>
            {formatReceiptCount(kpis.activeOrdersCount)}
          </span>
        </div>

        <button
          type="button"
          className={`${styles.kpiCard} ${kpis.crit30 > 0 ? styles.kpiCrit : styles.kpiSafe} ${styles.kpiButton}`}
          onClick={() => setFefoFilter(fefoFilter === 'critical' ? 'all' : 'critical')}
        >
          <span className={styles.kpiLabel}>CADUCIDAD &lt; 30 DÍAS</span>
          <strong className={`${styles.kpiValue} tabular-nums`}>{formatLotCount(kpis.crit30)}</strong>
          <span className={styles.kpiMeta}>
            {kpis.crit30 > 0 ? 'Bloqueo y prioridad crítica' : 'Sin lotes críticos'}
          </span>
        </button>

        <button
          type="button"
          className={`${styles.kpiCard} ${kpis.warn90 > 0 ? styles.kpiWarn : styles.kpiSafe} ${styles.kpiButton}`}
          onClick={() => setFefoFilter(fefoFilter === 'warning' ? 'all' : 'warning')}
        >
          <span className={styles.kpiLabel}>CADUCIDAD &lt; 90 DÍAS</span>
          <strong className={`${styles.kpiValue} tabular-nums`}>{formatLotCount(kpis.warn90)}</strong>
          <span className={styles.kpiMeta}>
            {kpis.warn90 > 0 ? 'Rotación preferente FEFO' : 'Caducidades vigentes'}
          </span>
        </button>

        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiNeutral} ${styles.kpiButton}`}
          onClick={() => onNavigateSection('orders')}
        >
          <span className={styles.kpiLabel}>ÓRDENES PENDIENTES</span>
          <strong className={`${styles.kpiValue} tabular-nums`}>{formatOrderCount(kpis.pendingOrders)}</strong>
          <span className={styles.kpiMeta}>Abrir cola de despacho</span>
        </button>
      </div>

      {/* ── ESPACIO OPERATIVO DIVIDIDO (TABLA FEFO + MOSTRADOR POS RX) ───── */}
      <div className={styles.workspaceSplit}>
        {/* PANEL IZQUIERDO: TABLA DE PRIORIDAD FEFO */}
        <section className={styles.fefoPanel} aria-label="Tabla de prioridad FEFO">
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleGroup}>
              <h2 className={styles.panelTitle}>Prioridad FEFO</h2>
              <span className={`${styles.panelBadge} tabular-nums`}>
                {formatLotCount(filteredProducts.length)}
              </span>
            </div>

            <div className={styles.filterGroup} role="group" aria-label="Filtrar tabla FEFO">
              {FEFO_FILTERS.map(f => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={fefoFilter === f.id}
                  className={`${styles.filterPill} ${fefoFilter === f.id ? styles.filterPillActive : ''}`}
                  onClick={() => setFefoFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className={styles.emptyPanel}>
              <IconSearch size={20} />
              <p>No hay lotes que coincidan con el filtro actual.</p>
              <button
                type="button"
                className={styles.resetFilterBtn}
                onClick={() => { setQuery(''); setFefoFilter('all') }}
              >
                Mostrar todos los lotes
              </button>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.fefoTable}>
                <thead>
                  <tr>
                    <th>SKU / LOTE</th>
                    <th>PRINCIPIO ACTIVO (DCI)</th>
                    <th className={styles.alignRight}>STOCK</th>
                    <th>CADUCIDAD FEFO</th>
                    <th className={styles.alignRight}>PVP</th>
                    <th className={styles.alignRight}>POS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.slice(0, visibleRows).map(p => {
                    const isExpired = p.fefo.status === 'expired'
                    const isLow = p.stock > 0 && p.stock <= (p.lowStockThreshold || 15)
                    const inTicket = posItems.find(i => i.id === p.id)?.qty || 0
                    return (
                      <tr key={p.id} className={isExpired ? styles.rowExpired : ''}>
                        <td>
                          <div className={`${styles.skuCell} mono`}>{p.sku || `ID-${p.id}`}</div>
                          <div className={`${styles.lotCell} mono`}>{p.lotCode}</div>
                        </td>
                        <td>
                          <div className={styles.medNameRow}>
                            <span className={`${styles.medName} tabular-nums`}>{p.name}</span>
                            {p.requiresPrescription && (
                              <span className={styles.rxInlineTag}>Rx</span>
                            )}
                          </div>
                          <div className={`${styles.medDci} tabular-nums`}>
                            {p.activeIngredient || p.cat}
                          </div>
                        </td>
                        <td className={styles.alignRight}>
                          <span
                            className={`tabular-nums ${styles.stockNum} ${
                              p.stock === 0 ? styles.stockOut : isLow ? styles.stockLow : ''
                            }`}
                          >
                            {p.stock}
                          </span>
                        </td>
                        <td>
                          {p.fefo.status === 'safe' ? (
                            <span className={`${styles.fefoSafeText} tabular-nums`}>
                              {p.fefo.label}
                            </span>
                          ) : (
                            <span className={`${styles.fefoBadge} ${getFefoBadgeClass(p.fefo.status)} tabular-nums`}>
                              {p.fefo.label}
                            </span>
                          )}
                          <div className={`${styles.expiryDate} tabular-nums`}>
                            {formatShortDate(p.expiryRaw)}
                          </div>
                        </td>
                        <td className={`${styles.alignRight} tabular-nums ${styles.pvpCell}`}>
                          RD${currencyFmt.format(Number(p.price) || 0)}
                        </td>
                        <td className={styles.alignRight}>
                          <button
                            type="button"
                            className={`${styles.posAddBtn} ${inTicket > 0 ? styles.posAddBtnActive : ''}`}
                            disabled={p.stock === 0 || isExpired || inTicket >= p.stock}
                            onClick={() => addToPos(p)}
                            aria-label={`Agregar ${p.name} al mostrador POS`}
                          >
                            <IconPlus size={13} />
                            <span className="tabular-nums">{inTicket > 0 ? `POS (${inTicket})` : 'POS'}</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {filteredProducts.length > visibleRows && (
                <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                    Mostrando {visibleRows} de {filteredProducts.length} lotes
                  </span>
                  <button
                    type="button"
                    className={styles.resetFilterBtn}
                    onClick={() => setVisibleRows(v => v + 50)}
                  >
                    Mostrar 50 lotes más
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* PANEL DERECHO: MOSTRADOR POS Y VALIDACIÓN DE RECETA (RX) */}
        <aside className={styles.rxPanel} aria-label="Mostrador POS y validación clínica Rx">
          <div className={styles.rxHeader}>
            <div>
              <h2 className={styles.panelTitle}>Validación y Mostrador POS</h2>
              <span className={styles.rxSub}>
                {hasRxInTicket
                  ? 'Contiene fórmula bajo Receta Rx · Verificación obligatoria'
                  : 'Dispensación rápida en mostrador'}
              </span>
            </div>
            <span className={`${styles.rxStatusChip} ${hasRxInTicket ? styles.rxStatusReq : ''} mono`}>
              {hasRxInTicket ? 'RX REQUERIDA' : 'VENTA LIBRE'}
            </span>
          </div>

          {/* Datos del paciente y receta */}
          <div className={styles.patientGrid}>
            <div className={styles.field}>
              <label htmlFor="pos-patient" className={styles.fieldLabel}>Paciente / Cliente</label>
              <input
                id="pos-patient"
                type="text"
                className={styles.fieldInput}
                placeholder="Nombre completo o mostrador"
                value={patientName}
                onChange={e => setPatientName(e.target.value)}
              />
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label htmlFor="pos-rx-ref" className={styles.fieldLabel}>
                  N.º Receta Rx {hasRxInTicket ? '*' : '(opcional)'}
                </label>
                <input
                  id="pos-rx-ref"
                  type="text"
                  className={`${styles.fieldInput} mono`}
                  placeholder="RX-2026-0412"
                  value={rxRef}
                  onChange={e => setRxRef(e.target.value)}
                  aria-required={hasRxInTicket}
                  aria-invalid={hasRxInTicket && rxRef.trim().length < 3}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="pos-payment" className={styles.fieldLabel}>Método pago</label>
                <select
                  id="pos-payment"
                  className={styles.fieldInput}
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Efectivo</option>
                  <option value="card">Tarjeta</option>
                  <option value="transfer">Transferencia</option>
                </select>
              </div>
            </div>
          </div>

          {/* Controles farmacéuticos contextuales (solo cuando hay al menos 1 ítem Rx en mostrador) */}
          {hasRxInTicket && (
            <div className={styles.controlsBox}>
              <div className={styles.controlsTitle}>
                <IconShield size={14} />
                <span>CONTROLES FARMACÉUTICOS</span>
              </div>
              <label className={styles.checkItem}>
                <input
                  type="checkbox"
                  checked={checks.identity}
                  onChange={e => setChecks(c => ({ ...c, identity: e.target.checked }))}
                />
                <span>Cédula e identidad del paciente verificadas</span>
              </label>
              <label className={styles.checkItem}>
                <input
                  type="checkbox"
                  checked={checks.dosage}
                  onChange={e => setChecks(c => ({ ...c, dosage: e.target.checked }))}
                />
                <span>Posología y duración de tratamiento conformes</span>
              </label>
              <label className={styles.checkItem}>
                <input
                  type="checkbox"
                  checked={checks.interactions}
                  onChange={e => setChecks(c => ({ ...c, interactions: e.target.checked }))}
                />
                <span>Sin interacciones clínicas relevantes detectadas</span>
              </label>
            </div>
          )}

          {/* Líneas a dispensar */}
          <div className={styles.linesBox}>
            <div className={styles.linesHeader}>
              <span>LÍNEAS A DISPENSAR</span>
              <span className="mono">{posItems.reduce((s, i) => s + i.qty, 0)} u.</span>
            </div>

            {posItems.length === 0 ? (
              <div className={styles.emptyLines}>
                <IconClipboard size={18} />
                <span>Pulsa <strong>+ POS</strong> en cualquier lote vigente para iniciar la dispensación.</span>
              </div>
            ) : (
              <ul className={styles.lineList}>
                {posItems.map(item => {
                  const liveProd = products.find(p => p.id === item.id)
                  const liveStock = liveProd ? liveProd.stock : item.stock
                  const atMaxStock = item.qty >= liveStock
                  return (
                    <li key={item.id} className={styles.lineRow}>
                      <div className={styles.lineInfo}>
                        <div className={`${styles.lineName} tabular-nums`}>
                          {item.name}
                          {item.requiresPrescription && <span className={styles.rxInlineTag}>Rx</span>}
                        </div>
                        <div className={`${styles.lineMeta} mono`}>
                          {item.lotCode} · RD${currencyFmt.format(Number(item.price))} c/u
                        </div>
                      </div>

                      <div className={styles.lineControls}>
                        <button
                          type="button"
                          className={styles.miniStepBtn}
                          onClick={() => updatePosQty(item.id, -1)}
                          aria-label={`Reducir ${item.name}`}
                        >
                          <IconMinus size={12} />
                        </button>
                        <span className={`${styles.miniQty} mono`} aria-live="polite">{item.qty}</span>
                        <button
                          type="button"
                          className={styles.miniStepBtn}
                          onClick={() => updatePosQty(item.id, 1)}
                          disabled={atMaxStock}
                          aria-label={`Aumentar ${item.name}`}
                        >
                          <IconPlus size={12} />
                        </button>
                        <button
                          type="button"
                          className={styles.miniRemoveBtn}
                          onClick={() => removePosItem(item.id)}
                          aria-label={`Quitar ${item.name} del ticket`}
                        >
                          <IconTrash size={13} />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Resumen financiero tabular + cálculo rápido de devuelta en efectivo */}
          <div className={styles.totalsBox}>
            <div className={styles.totalRow}>
              <span>Subtotal PVP</span>
              <span className="tabular-nums">RD${currencyFmt.format(posSubtotal)}</span>
            </div>
            <div className={styles.totalRow}>
              <span className="tabular-nums">ITBIS ({Math.round((TAX_RATE || 0.18) * 100)}%)</span>
              <span className="tabular-nums">RD${currencyFmt.format(posTax)}</span>
            </div>
            <div className={`${styles.totalRow} ${styles.totalFinal}`}>
              <span>A Cobrar Paciente</span>
              <strong className="tabular-nums">RD${currencyFmt.format(posTotal)}</strong>
            </div>

            {paymentMethod === 'cash' && posItems.length > 0 && (
              <div className={styles.cashBox}>
                <div className={styles.cashInputRow}>
                  <label htmlFor="pos-cash-received" className={styles.cashLabel}>
                    Efectivo recibido (RD$)
                  </label>
                  <input
                    id="pos-cash-received"
                    type="text"
                    inputMode="decimal"
                    className={`${styles.cashInput} tabular-nums`}
                    placeholder="0.00"
                    value={cashReceived}
                    onChange={e => setCashReceived(e.target.value)}
                    aria-label="Efectivo recibido en pesos dominicanos (opcional)"
                  />
                </div>
                <div className={styles.cashChangeRow} aria-live="polite">
                  {cashCalc.hasInput && !cashCalc.valid ? (
                    <>
                      <span className={styles.cashChangeLabel}>Devuelta (RD$)</span>
                      <span className={styles.cashInvalid}>Monto inválido</span>
                    </>
                  ) : cashCalc.hasInput && cashCalc.shortfall > 0 ? (
                    <>
                      <span className={styles.cashChangeLabel}>Faltante por cubrir</span>
                      <strong className={`${styles.cashShortfall} tabular-nums`}>
                        RD${currencyFmt.format(cashCalc.shortfall)}
                      </strong>
                    </>
                  ) : (
                    <>
                      <span className={styles.cashChangeLabel}>Devuelta (RD$)</span>
                      <strong className={`${styles.cashChangeValue} tabular-nums`}>
                        {cashCalc.hasInput ? `RD$${currencyFmt.format(cashCalc.change)}` : '—'}
                      </strong>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {hasRxInTicket && !staffCanDispenseRx && (
            <div className={styles.rxWarnNote} role="alert">
              Solo un Farmacéutico o Administrador puede liberar fórmulas bajo Receta Rx.
            </div>
          )}

          {hasRxInTicket && staffCanDispenseRx && (!allChecksChecked || rxRef.trim().length < 3) && (
            <div className={styles.rxHintNote} role="status">
              Ingresa el N.º de Receta Rx (mín. 3 caracteres) y marca los 3 controles farmacéuticos para habilitar la dispensación.
            </div>
          )}

          {/* Acciones finales */}
          <div className={styles.rxFooter}>
            <button
              type="button"
              className={styles.clearBtn}
              onClick={clearPos}
              disabled={posItems.length === 0 || dispensing}
            >
              Limpiar
            </button>
            <button
              type="button"
              className={styles.dispenseBtn}
              disabled={!canSubmitDispense}
              onClick={handleDispense}
            >
              <IconCheck size={15} />
              <span>{dispensing ? 'Registrando...' : 'Validar y Dispensar'}</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
