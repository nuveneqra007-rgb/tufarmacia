import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '../data/datos.js'
import { formatCurrencyRD } from '../utils/format.js'
import {
  IconMapPin,
  IconCreditCard,
  IconBanknote,
  IconClipboard,
  IconCheck,
  IconShield,
  IconLock,
  IconPackage,
  IconCart,
  IconPill,
  IconArrowRight,
} from '../components/Icons.jsx'
import styles from './Checkout.module.css'

const STEPS = [
  { id: 0, num: '1', label: 'Envío y Receta', mobileLabel: 'Envío y Rx' },
  { id: 1, num: '2', label: 'Pago', mobileLabel: 'Pago' },
  { id: 2, num: '3', label: 'Confirmar', mobileLabel: 'Confirmar' },
]

function StepIndicator({ current }) {
  return (
    <ol className={styles.stepsWrap} aria-label="Progreso del checkout">
      {STEPS.map((s, i) => {
        const isActive = i === current
        const isDone = i < current
        return (
          <li
            key={s.id}
            className={styles.step}
            aria-current={isActive ? 'step' : undefined}
          >
            <div className={`${styles.stepPill} ${isActive ? styles.stepActive : ''} ${isDone ? styles.stepDone : ''}`}>
              <span className={`${styles.stepNum} tabular-nums`}>
                {isDone ? <IconCheck size={13} /> : s.num}
              </span>
              <span className={styles.stepLabel}>
                <span className={styles.stepLabelFull}>{s.label}</span>
                <span className={styles.stepLabelShort}>{s.mobileLabel}</span>
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`${styles.stepLine} ${isDone ? styles.stepLineDone : ''}`} aria-hidden="true" />
            )}
          </li>
        )
      })}
    </ol>
  )
}

function SummaryContent({ cart, cartSubtotal, cartTax, shipping, grandTotal, taxPct }) {
  return (
    <>
      <div className={styles.summaryItemsList}>
        {cart.map(i => (
          <div key={i.id} className={styles.summaryItem}>
            <div className={styles.summaryThumb}>
              {i.image ? (
                <img src={i.image} alt={i.name} referrerPolicy="no-referrer" />
              ) : (
                <IconPill size={14} />
              )}
            </div>
            <div className={styles.summaryItemName}>
              <span>{i.name}</span>
              <span className={`${styles.summaryItemQty} tabular-nums`}>× {i.qty}</span>
            </div>
            <span className={`${styles.summaryItemPrice} tabular-nums`}>
              {formatCurrencyRD(i.price * i.qty)}
            </span>
          </div>
        ))}
      </div>

      <div className={styles.summaryDivider} />

      <div className={styles.summaryRow}>
        <span>Subtotal</span>
        <span className="tabular-nums">{formatCurrencyRD(cartSubtotal)}</span>
      </div>
      <div className={styles.summaryRow}>
        <span className="tabular-nums">ITBIS ({taxPct}%)</span>
        <span className="tabular-nums">{formatCurrencyRD(cartTax)}</span>
      </div>
      <div className={styles.summaryRow}>
        <span>Envío estándar</span>
        <span className={`tabular-nums ${shipping === 0 ? styles.freeShipping : ''}`}>
          {shipping === 0 ? 'Gratis' : formatCurrencyRD(shipping)}
        </span>
      </div>

      <div className={styles.summaryDivider} />

      <div className={styles.summaryTotal}>
        <span>Total</span>
        <span className={`${styles.summaryTotalAmt} tabular-nums`}>{formatCurrencyRD(grandTotal)}</span>
      </div>
    </>
  )
}

function OrderSidebar(props) {
  return (
    <aside className={`card ${styles.orderSummary}`} aria-label="Resumen del pedido">
      <div className={styles.summaryTitle}>
        <IconPackage size={16} />
        <span>Resumen del pedido</span>
      </div>
      <SummaryContent {...props} />
    </aside>
  )
}

function MobileOrderSummary(props) {
  return (
    <details className={`card ${styles.mobileSummary}`}>
      <summary className={styles.mobileSummaryTrigger}>
        <span className={styles.mobileSummaryLeft}>
          <IconPackage size={15} />
          <span>Resumen del pedido ({props.cart.length})</span>
        </span>
        <span className={styles.mobileSummaryRight}>
          <strong className="tabular-nums">{formatCurrencyRD(props.grandTotal)}</strong>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={styles.mobileSummaryChevron}
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </summary>
      <div className={styles.mobileSummaryBody}>
        <SummaryContent {...props} />
      </div>
    </details>
  )
}

export default function Checkout() {
  const { cart, cartSubtotal, cartTax, cartTotal, placeOrder, clearCart, showToast, user, TAX_RATE } = useApp()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [completedOrder, setCompletedOrder] = useState(null)

  const shipping = cartSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE
  const grandTotal = cartTotal + shipping
  const rxItems = cart.filter(i => i.requiresPrescription)
  const hasRxItems = rxItems.length > 0
  const taxPct = Math.round((TAX_RATE || 0.18) * 100)

  const [address, setAddress] = useState({
    name: user?.name || '',
    phone: '',
    address: '',
    city: 'Santo Domingo',
    sector: '',
    prescriptionRef: '',
    rxConfirmed: false,
  })
  const [payment, setPayment] = useState({
    method: 'card',
    cardNumber: '',
    cardName: '',
    expiry: '',
    cvv: '',
  })
  const [errors, setErrors] = useState({})

  const setAddr = f => e => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setAddress(a => ({ ...a, [f]: val }))
    if (errors[f]) setErrors(er => ({ ...er, [f]: null }))
  }
  const setPay = f => e => {
    setPayment(p => ({ ...p, [f]: e.target.value }))
    if (errors[f]) setErrors(er => ({ ...er, [f]: null }))
  }

  const validateAddress = () => {
    const errs = {}
    if (!address.name.trim()) errs.name = 'Ingresa el nombre del destinatario'
    if (!address.phone.trim() || address.phone.replace(/\D/g, '').length < 7) errs.phone = 'Número de teléfono inválido'
    if (!address.address.trim()) errs.address = 'Ingresa la dirección exacta'
    if (!address.sector.trim()) errs.sector = 'Ingresa el sector o barrio'
    if (hasRxItems) {
      if (!address.prescriptionRef.trim() || address.prescriptionRef.trim().length < 4) {
        errs.prescriptionRef = 'Ingresa el código o referencia de tu receta médica (ej. RX-2026-4102)'
      }
      if (!address.rxConfirmed) {
        errs.rxConfirmed = 'Debes confirmar que presentarás la receta médica original al recibir el pedido'
      }
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const validatePayment = () => {
    if (payment.method === 'cash') return true
    const errs = {}
    const raw = payment.cardNumber.replace(/\s/g, '')
    if (raw.length < 16) errs.cardNumber = 'Número de tarjeta inválido (16 dígitos)'
    if (!payment.cardName.trim()) errs.cardName = 'Ingresa el titular de la tarjeta'
    if (!/^\d{2}\/\d{2}$/.test(payment.expiry)) errs.expiry = 'Formato MM/AA'
    if (payment.cvv.length < 3) errs.cvv = 'CVV inválido'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleNext = () => {
    if (step === 0 && !validateAddress()) return
    if (step === 1 && !validatePayment()) return
    setStep(s => s + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBack = () => {
    setStep(s => s - 1)
    setErrors({})
  }

  const handleConfirm = async () => {
    setLoading(true)
    try {
      await new Promise(r => setTimeout(r, 650))
      const order = await placeOrder({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        items: cart.map(i => ({
          id: i.id,
          name: i.name,
          price: i.price,
          qty: i.qty,
          cat: i.cat,
          image: i.image,
        })),
        subtotal: cartSubtotal,
        tax: cartTax,
        shipping,
        total: grandTotal,
        address: {
          name: address.name,
          phone: address.phone,
          address: address.address,
          city: address.city,
          sector: address.sector,
        },
        prescriptionRef: hasRxItems ? address.prescriptionRef.trim() : undefined,
        paymentMethod: payment.method,
      })
      clearCart()
      setCompletedOrder(order)
      showToast('Pedido confirmado correctamente', 'green')
    } catch (err) {
      showToast(err?.message || 'No se pudo procesar el pedido', 'red')
    } finally {
      setLoading(false)
    }
  }

  const formatCard = v => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim()

  if (!completedOrder && cart.length === 0) {
    return (
      <div className="page-wrapper">
        <div className="card empty-state">
          <div className="empty-icon">
            <IconCart size={26} />
          </div>
          <h1>Tu carrito está vacío</h1>
          <p>Agrega medicamentos o suplementos antes de continuar con el checkout.</p>
          <Link to="/products" className="btn-primary">
            <span>Ver catálogo</span>
            <IconArrowRight size={15} />
          </Link>
        </div>
      </div>
    )
  }

  if (completedOrder) {
    const orderCode = completedOrder.order_number || completedOrder.id
    const receiptTotal = completedOrder.total ?? grandTotal
    const receiptMethod = completedOrder.paymentMethod || completedOrder.payment_method || payment.method
    return (
      <div className="page-wrapper">
        <div className={styles.successWrap}>
          <div className={`card ${styles.successCard}`}>
            <div className={styles.successIcon}>
              <IconCheck size={26} />
            </div>
            <h1 className={styles.successTitle}>Pedido confirmado</h1>
            <div className={`${styles.successOrderId} mono`}>
              <IconClipboard size={15} />
              <span>Orden {orderCode}</span>
            </div>
            <p className={styles.successMsg}>
              Recibimos tu solicitud. Nuestro equipo farmacéutico verificará el despacho y se comunicará al{' '}
              <strong className="tabular-nums">{address.phone}</strong> para coordinar la entrega en{' '}
              <strong>{address.sector}, {address.city}</strong>.
            </p>
            <div className={styles.successDetails}>
              {[
                { label: 'Total facturado', value: formatCurrencyRD(receiptTotal), isMono: false },
                {
                  label: 'Método de pago',
                  value: receiptMethod === 'card' ? `Tarjeta ****${payment.cardNumber.replace(/\s/g, '').slice(-4)}` : 'Efectivo contra entrega',
                  isMono: false,
                },
                { label: 'Dirección', value: `${address.address}, ${address.sector}`, isMono: false },
                ...(completedOrder.prescriptionRef ? [{ label: 'Receta médica (Rx)', value: completedOrder.prescriptionRef, isMono: true }] : []),
                { label: 'Tiempo estimado', value: 'Hoy · 2–4 horas', isMono: false },
                { label: 'Estado', value: completedOrder.status || 'Pendiente', isMono: false },
              ].map(row => (
                <div key={row.label} className={styles.successDetailRow}>
                  <span>{row.label}</span>
                  <strong className={row.isMono ? 'mono' : 'tabular-nums'}>{row.value}</strong>
                </div>
              ))}
            </div>
            <div className={styles.successBtns}>
              <Link to="/orders" className={`btn-primary ${styles.actionLink}`}>Ver mis pedidos</Link>
              <Link to="/products" className={`btn-outline ${styles.actionLink}`}>Seguir comprando</Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrapper">
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Finalizar pedido</h1>
        <p className={`${styles.headerSub} tabular-nums`}>
          {cart.length} {cart.length === 1 ? 'producto' : 'productos'} · {formatCurrencyRD(grandTotal)} total (incl. ITBIS {taxPct}%)
        </p>
      </header>

      <StepIndicator current={step} />

      <MobileOrderSummary
        cart={cart}
        cartSubtotal={cartSubtotal}
        cartTax={cartTax}
        shipping={shipping}
        grandTotal={grandTotal}
        taxPct={taxPct}
      />

      <div className={styles.layout}>
        <div className={`card ${styles.formCard}`}>
          {step === 0 && (
            <div className={styles.stepPane}>
              <h2 className={styles.stepTitle}>
                <IconMapPin size={18} />
                <span>Dirección de entrega</span>
              </h2>
              <div className={styles.grid2}>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="chk-name" className="form-label">Nombre completo *</label>
                  <input
                    id="chk-name"
                    className={`form-input ${errors.name ? 'error' : ''}`}
                    value={address.name}
                    onChange={setAddr('name')}
                    placeholder="María García"
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name && <div className="form-error">{errors.name}</div>}
                </div>
                <div className="form-group">
                  <label htmlFor="chk-phone" className="form-label">Teléfono *</label>
                  <input
                    id="chk-phone"
                    className={`form-input tabular-nums ${errors.phone ? 'error' : ''}`}
                    value={address.phone}
                    onChange={setAddr('phone')}
                    placeholder="809-555-0000"
                    aria-invalid={Boolean(errors.phone)}
                  />
                  {errors.phone && <div className="form-error">{errors.phone}</div>}
                </div>
                <div className="form-group">
                  <label htmlFor="chk-city" className="form-label">Ciudad</label>
                  <select id="chk-city" className={`form-input ${styles.selectField}`} value={address.city} onChange={setAddr('city')}>
                    {['Santo Domingo', 'Santiago', 'La Romana', 'Puerto Plata', 'San Pedro de Macorís', 'La Vega', 'Higüey', 'Baní'].map(c => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="chk-address" className="form-label">Dirección exacta *</label>
                  <input
                    id="chk-address"
                    className={`form-input ${errors.address ? 'error' : ''}`}
                    value={address.address}
                    onChange={setAddr('address')}
                    placeholder="Av. Winston Churchill #48, Torre A, Apto. 4B"
                    aria-invalid={Boolean(errors.address)}
                  />
                  {errors.address && <div className="form-error">{errors.address}</div>}
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="chk-sector" className="form-label">Sector / Barrio *</label>
                  <input
                    id="chk-sector"
                    className={`form-input ${errors.sector ? 'error' : ''}`}
                    value={address.sector}
                    onChange={setAddr('sector')}
                    placeholder="Piantini, Naco, Bella Vista..."
                    aria-invalid={Boolean(errors.sector)}
                  />
                  {errors.sector && <div className="form-error">{errors.sector}</div>}
                </div>
              </div>

              {hasRxItems && (
                <div className={styles.rxBox}>
                  <div className={styles.rxBoxHeader}>
                    <IconShield size={17} />
                    <div>
                      <strong>Validación obligatoria de receta médica (Rx)</strong>
                      <span>Requerida para: {rxItems.map(r => r.name).join(', ')}</span>
                    </div>
                  </div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label htmlFor="chk-rx-ref" className="form-label">Número o referencia de receta *</label>
                    <input
                      id="chk-rx-ref"
                      className={`form-input mono ${errors.prescriptionRef ? 'error' : ''}`}
                      value={address.prescriptionRef}
                      onChange={setAddr('prescriptionRef')}
                      placeholder="Ej: RX-2026-4102"
                      aria-required="true"
                      aria-invalid={Boolean(errors.prescriptionRef)}
                    />
                    {errors.prescriptionRef && <div className="form-error">{errors.prescriptionRef}</div>}
                  </div>
                  <label className={styles.rxCheck}>
                    <input
                      type="checkbox"
                      checked={address.rxConfirmed}
                      onChange={setAddr('rxConfirmed')}
                      aria-required="true"
                      aria-invalid={Boolean(errors.rxConfirmed)}
                    />
                    <span>Confirmo contar con receta médica vigente para entregarla o mostrarla al recibir el pedido.</span>
                  </label>
                  {errors.rxConfirmed && <div className="form-error">{errors.rxConfirmed}</div>}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className={styles.stepPane}>
              <h2 className={styles.stepTitle}>
                <IconCreditCard size={18} />
                <span>Método de pago</span>
              </h2>
              <div className={styles.payMethods} role="group" aria-label="Seleccionar método de pago">
                {[
                  { id: 'card', label: 'Tarjeta de crédito o débito', Icon: IconCreditCard, sub: 'Visa, Mastercard, AMEX' },
                  { id: 'cash', label: 'Pago contra entrega', Icon: IconBanknote, sub: 'Paga en efectivo al recibir tu pedido' },
                ].map(m => {
                  const IconComp = m.Icon
                  const isActive = payment.method === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={isActive}
                      className={`${styles.payMethod} ${isActive ? styles.payMethodActive : ''}`}
                      onClick={() => setPayment(p => ({ ...p, method: m.id }))}
                    >
                      <div className={styles.payMethodRadio} aria-hidden="true" />
                      <div className={styles.payMethodIcon}>
                        <IconComp size={18} />
                      </div>
                      <div className={styles.payMethodText}>
                        <div className={styles.payMethodTitle}>{m.label}</div>
                        <div className={styles.payMethodSub}>{m.sub}</div>
                      </div>
                    </button>
                  )
                })}
              </div>

              {payment.method === 'card' && (
                <div className={styles.cardFields}>
                  <div className="form-group">
                    <label htmlFor="chk-card-num" className="form-label">Número de tarjeta</label>
                    <input
                      id="chk-card-num"
                      className={`form-input tabular-nums ${errors.cardNumber ? 'error' : ''}`}
                      value={payment.cardNumber}
                      onChange={e => setPay('cardNumber')({ target: { value: formatCard(e.target.value) } })}
                      placeholder="0000 0000 0000 0000"
                      maxLength={19}
                      aria-invalid={Boolean(errors.cardNumber)}
                    />
                    {errors.cardNumber && <div className="form-error">{errors.cardNumber}</div>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="chk-card-name" className="form-label">Nombre en la tarjeta</label>
                    <input
                      id="chk-card-name"
                      className={`form-input ${errors.cardName ? 'error' : ''}`}
                      value={payment.cardName}
                      onChange={e => setPay('cardName')({ target: { value: e.target.value.toUpperCase() } })}
                      placeholder="MARIA GARCIA"
                      aria-invalid={Boolean(errors.cardName)}
                    />
                    {errors.cardName && <div className="form-error">{errors.cardName}</div>}
                  </div>
                  <div className={styles.grid2}>
                    <div className="form-group">
                      <label htmlFor="chk-card-exp" className="form-label">Vencimiento</label>
                      <input
                        id="chk-card-exp"
                        className={`form-input tabular-nums ${errors.expiry ? 'error' : ''}`}
                        value={payment.expiry}
                        onChange={e => {
                          let v = e.target.value.replace(/\D/g, '')
                          if (v.length >= 2) v = `${v.slice(0, 2)}/${v.slice(2, 4)}`
                          setPay('expiry')({ target: { value: v } })
                        }}
                        placeholder="MM/AA"
                        maxLength={5}
                        aria-invalid={Boolean(errors.expiry)}
                      />
                      {errors.expiry && <div className="form-error">{errors.expiry}</div>}
                    </div>
                    <div className="form-group">
                      <label htmlFor="chk-card-cvv" className="form-label">CVV</label>
                      <input
                        id="chk-card-cvv"
                        className={`form-input tabular-nums ${errors.cvv ? 'error' : ''}`}
                        value={payment.cvv}
                        onChange={e => setPay('cvv')({ target: { value: e.target.value.replace(/\D/g, '').slice(0, 4) } })}
                        placeholder="•••"
                        type="password"
                        maxLength={4}
                        aria-invalid={Boolean(errors.cvv)}
                      />
                      {errors.cvv && <div className="form-error">{errors.cvv}</div>}
                    </div>
                  </div>
                  <p className={styles.sslNote}>
                    <IconLock size={14} />
                    <span>Transacción protegida con cifrado TLS de 256 bits</span>
                  </p>
                </div>
              )}

              {payment.method === 'cash' && (
                <div className={styles.cashNote}>
                  <IconBanknote size={18} />
                  <div>
                    <strong>Pago en efectivo contra entrega</strong>
                    <p>
                      Prepara el monto exacto de <strong className="tabular-nums">{formatCurrencyRD(grandTotal)}</strong> al momento de recibir tu pedido.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className={styles.stepPane}>
              <h2 className={styles.stepTitle}>
                <IconClipboard size={18} />
                <span>Confirmar pedido</span>
              </h2>
              <div className={styles.reviewSection}>
                <div className={styles.reviewBlock}>
                  <h3>Entrega</h3>
                  <p>
                    <strong>{address.name}</strong> · <span className="tabular-nums">{address.phone}</span>
                  </p>
                  <p>{address.address}, {address.sector}, {address.city}</p>
                  {hasRxItems && (
                    <p className={styles.reviewRxLine}>
                      Receta Rx verificada: <span className="mono">{address.prescriptionRef}</span>
                    </p>
                  )}
                </div>

                <div className={styles.reviewBlock}>
                  <h3>Método de pago</h3>
                  <p className="tabular-nums">
                    {payment.method === 'card'
                      ? `Tarjeta **** **** **** ${payment.cardNumber.replace(/\s/g, '').slice(-4) || '????'} (${payment.cardName || 'Titular'})`
                      : 'Efectivo contra entrega'}
                  </p>
                </div>

                <div className={styles.reviewBlock}>
                  <h3 className="tabular-nums">Productos ({cart.length})</h3>
                  <div className={styles.reviewItems}>
                    {cart.map(i => (
                      <div key={i.id} className={styles.reviewItem}>
                        <span className="tabular-nums">
                          {i.name}{' '}
                          <span className={styles.reviewQty}>× {i.qty}</span>
                        </span>
                        <span className="tabular-nums">{formatCurrencyRD(i.price * i.qty)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className={styles.navBtns}>
            {step > 0 && (
              <button type="button" className={`btn-ghost ${styles.stepBtn}`} onClick={handleBack}>
                Anterior
              </button>
            )}
            {step < 2 ? (
              <button type="button" className={`btn-primary ${styles.stepBtnNext}`} onClick={handleNext}>
                <span>Siguiente</span>
                <IconArrowRight size={15} />
              </button>
            ) : (
              <button
                type="button"
                className={`btn-primary ${styles.stepBtnConfirm}`}
                onClick={handleConfirm}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner" />
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <IconCheck size={15} />
                    <span>Confirmar pedido</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <OrderSidebar
          cart={cart}
          cartSubtotal={cartSubtotal}
          cartTax={cartTax}
          shipping={shipping}
          grandTotal={grandTotal}
          taxPct={taxPct}
        />
      </div>
    </div>
  )
}
