import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '../data/datos.js'
import { formatCurrencyRD } from '../utils/format.js'
import { getProductMaxOrderQty } from '../utils/authHelpers.js'
import {
  IconCart,
  IconTrash,
  IconPlus,
  IconMinus,
  IconAlert,
  IconArrowRight,
  IconShield,
  IconPill,
} from './Icons.jsx'
import styles from './Cart.module.css'

export default function Cart() {
  const {
    products, cart, removeFromCart, changeQty, clearCart,
    cartSubtotal, cartTax, cartTotal, cartCount, user, showToast, TAX_RATE,
  } = useApp()
  const navigate = useNavigate()
  const [removingId, setRemovingId] = useState(null)

  const shipping = cartSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE
  const grandTotal = cartTotal + shipping
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal)
  const freeProgress = Math.min(100, (cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100)
  const hasRxItems = cart.some(i => i.requiresPrescription)
  const taxPct = Math.round((TAX_RATE || 0.18) * 100)

  const handleRemove = (item) => {
    setRemovingId(item.id)
    setTimeout(() => {
      removeFromCart(item.id)
      setRemovingId(null)
      showToast(`${item.name} eliminado del carrito`, 'red')
    }, 160)
  }

  const handleCheckout = () => {
    if (!user) {
      showToast('Inicia sesión para completar tu pedido', 'orange')
      navigate('/login')
      return
    }
    navigate('/checkout')
  }

  if (cart.length === 0) {
    return (
      <div className="page-wrapper">
        <div className="card empty-state">
          <div className="empty-icon">
            <IconCart size={26} />
          </div>
          <h1>Tu carrito está vacío</h1>
          <p>Explora nuestro catálogo certificado y agrega los medicamentos o suplementos que necesitas.</p>
          <Link to="/products" className="btn-primary">
            <span>Explorar catálogo</span>
            <IconArrowRight size={15} />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrapper">
      <header className={styles.topRow}>
        <div className={styles.titleGroup}>
          <h1 className={styles.pageTitle}>Tu carrito</h1>
          <span className={`${styles.topCount} tabular-nums`}>
            {cartCount} {cartCount === 1 ? 'unidad' : 'unidades'}
          </span>
        </div>
        <button
          type="button"
          className={styles.clearCartBtn}
          onClick={() => { clearCart(); showToast('Carrito vaciado', 'orange') }}
        >
          <IconTrash size={15} />
          <span>Vaciar carrito</span>
        </button>
      </header>

      <div className={styles.shippingStrip} aria-label="Progreso para envío gratuito">
        <div className={styles.shippingMeta}>
          {remainingForFree > 0 ? (
            <span className="tabular-nums">
              Agrega <strong>{formatCurrencyRD(remainingForFree)}</strong> más para obtener envío estándar gratis.
            </span>
          ) : (
            <span className={styles.shippingUnlocked}>
              Envío estándar gratis incluido en este pedido.
            </span>
          )}
          <span className={`${styles.shippingPct} tabular-nums`}>{Math.round(freeProgress)}%</span>
        </div>
        <div className={styles.shippingBar}>
          <div className={styles.shippingBarFill} style={{ width: `${freeProgress}%` }} />
        </div>
      </div>

      {hasRxItems && (
        <div className={styles.rxBanner} role="status">
          <IconShield size={16} />
          <span>
            Tu pedido incluye medicamentos con Receta Rx. Podrás registrar tu referencia de receta en el siguiente paso.
          </span>
        </div>
      )}

      <div className={styles.layout}>
        <section className={`card ${styles.cartCard}`} aria-label="Productos en tu carrito">
          <div className={styles.cartHeader}>
            <h2>Productos seleccionados</h2>
            <span className={`${styles.lineCount} tabular-nums`}>
              {cart.length} {cart.length === 1 ? 'producto' : 'productos'}
            </span>
          </div>

          {cart.map(item => {
            const liveProd = products.find(p => p.id === item.id)
            const liveStock = liveProd ? getProductMaxOrderQty(liveProd) : (getProductMaxOrderQty(item) || 99)
            const dciLine = liveProd?.activeIngredient || item.activeIngredient || item.cat
            return (
              <div
                key={item.id}
                className={`${styles.item} ${removingId === item.id ? styles.itemRemoving : ''}`}
              >
                <div className={styles.itemMain}>
                  <div className={styles.itemImg}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} referrerPolicy="no-referrer" />
                    ) : (
                      <IconPill size={20} />
                    )}
                  </div>

                  <div className={styles.itemInfo}>
                    <div className={styles.itemTitleRow}>
                      <div className={styles.itemName}>{item.name}</div>
                      {item.requiresPrescription && (
                        <span className={styles.rxBadge}>Receta Rx</span>
                      )}
                    </div>
                    <div className={styles.itemDci}>{dciLine}</div>
                    <div className={`${styles.itemPrice} tabular-nums`}>
                      {formatCurrencyRD(item.price)} c/u
                    </div>
                  </div>
                </div>

                <div className={styles.itemControlsWrap}>
                  <div className={styles.qtyControl}>
                    <button
                      type="button"
                      className={styles.qtyBtn}
                      onClick={() => changeQty(item.id, -1)}
                      aria-label={`Reducir cantidad de ${item.name}`}
                    >
                      <IconMinus size={14} />
                    </button>
                    <span className={`${styles.qtyNum} tabular-nums`} aria-live="polite">{item.qty}</span>
                    <button
                      type="button"
                      className={styles.qtyBtn}
                      onClick={() => {
                        if (item.qty >= liveStock) {
                          showToast('Stock máximo alcanzado', 'orange')
                          return
                        }
                        changeQty(item.id, 1)
                      }}
                      disabled={item.qty >= liveStock}
                      aria-label={`Aumentar cantidad de ${item.name}`}
                    >
                      <IconPlus size={14} />
                    </button>
                  </div>

                  <div className={`${styles.itemTotal} tabular-nums`}>
                    {formatCurrencyRD(item.price * item.qty)}
                  </div>

                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => handleRemove(item)}
                    aria-label={`Eliminar ${item.name}`}
                  >
                    <IconTrash size={15} />
                  </button>
                </div>
              </div>
            )
          })}
        </section>

        <aside className={styles.summaryCol} aria-label="Resumen financiero del pedido">
          <div className={`card ${styles.summaryCard}`}>
            <h2 className={styles.summaryTitle}>Resumen del pedido</h2>

            <div className={styles.summaryRow}>
              <span className="tabular-nums">Subtotal ({cartCount} {cartCount === 1 ? 'ud.' : 'uds.'})</span>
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

            <div className={styles.divider} />

            <div className={styles.totalRow}>
              <span>Total estimado</span>
              <span className={`${styles.totalAmt} tabular-nums`}>
                {formatCurrencyRD(grandTotal)}
              </span>
            </div>

            {!user && (
              <div className={styles.loginWarning}>
                <IconAlert size={15} />
                <span>
                  <Link to="/login" className={styles.loginInlineLink}>
                    Inicia sesión
                  </Link>{' '}
                  para finalizar tu compra.
                </span>
              </div>
            )}

            <button type="button" className={`btn-primary ${styles.checkoutBtn}`} onClick={handleCheckout}>
              <span>{user ? 'Continuar al checkout' : 'Iniciar sesión para comprar'}</span>
              <IconArrowRight size={15} />
            </button>

            <Link to="/products" className={`btn-ghost ${styles.continueBtn}`}>
              Seguir comprando
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
