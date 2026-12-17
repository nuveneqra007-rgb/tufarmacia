import { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { resolveProductImage } from '../services/api.js'
import { formatCurrencyRD } from '../utils/format.js'
import { isProductInStock, getProductMaxOrderQty } from '../utils/authHelpers.js'
import { IconX, IconPlus, IconMinus, IconShield, IconPill } from './Icons.jsx'
import styles from './ProductDetailModal.module.css'

export default function ProductDetailModal() {
  const { products, selectedProduct, setSelectedProduct, addToCart, cart, showToast } = useApp()

  useEffect(() => {
    if (!selectedProduct) return
    const onKey = (e) => { if (e.key === 'Escape') setSelectedProduct(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedProduct, setSelectedProduct])

  if (!selectedProduct) return null

  return (
    <ProductDetailContent
      key={selectedProduct.id}
      p={selectedProduct}
      products={products}
      setSelectedProduct={setSelectedProduct}
      addToCart={addToCart}
      cart={cart}
      showToast={showToast}
    />
  )
}

function ProductDetailContent({ p, products, setSelectedProduct, addToCart, cart, showToast }) {
  const [qty, setQty] = useState(1)
  const [failedSrc, setFailedSrc] = useState(null)
  const cartItem = cart.find(i => i.id === p.id)
  const alreadyInCart = cartItem ? cartItem.qty : 0
  const outOfStock = !isProductInStock(p)
  const maxOrderQty = getProductMaxOrderQty(p)
  const maxAddable = outOfStock ? 0 : Math.max(0, maxOrderQty - alreadyInCart)
  const imageSrc = p.image || resolveProductImage(p, products)
  const showImage = Boolean(imageSrc) && failedSrc !== imageSrc

  // Presentaciones hermanas del mismo principio activo si existen
  const siblingPresentations = p.dciId
    ? products.filter(item => item.dciId === p.dciId).slice(0, 8)
    : []

  const handleAdd = () => {
    if (outOfStock || maxAddable === 0) return
    const addedQty = Math.min(qty, maxAddable)
    const ok = addToCart(p, addedQty)
    if (ok) {
      showToast(`${p.name} (${addedQty}) agregado al carrito`, 'green')
      setSelectedProduct(null)
    } else {
      showToast('No hay suficiente stock disponible', 'orange')
    }
  }

  return (
    <div
      className="modal-overlay"
      onClick={(e) => e.target === e.currentTarget && setSelectedProduct(null)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className={styles.dialog}>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={() => setSelectedProduct(null)}
          aria-label="Cerrar ficha de producto"
        >
          <IconX size={18} />
        </button>

        <div className={styles.grid}>
          {/* Columna izquierda: Imagen clínica sobre #F7F9F8 */}
          <div className={styles.mediaCol}>
            <div className={styles.mediaBox}>
              {showImage ? (
                <img
                  src={imageSrc}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedSrc(imageSrc)}
                />
              ) : (
                <div className={styles.mediaFallback} aria-hidden="true">
                  <IconPill size={36} />
                </div>
              )}
            </div>
          </div>

          {/* Columna derecha: Datos clínicos y acción de compra */}
          <div className={styles.infoCol}>
            <div className={styles.topRow}>
              <span className={styles.category}>{p.cat}</span>
              <span
                className={`${styles.dispenseBadge} ${
                  p.requiresPrescription ? styles.dispenseRx : styles.dispenseOtc
                }`}
              >
                {p.requiresPrescription ? 'Requiere Receta Rx' : 'Venta Libre'}
              </span>
            </div>

            <h2 id="product-modal-title" className={styles.title}>{p.name}</h2>

            {p.requiresPrescription && (
              <div className={styles.rxNotice}>
                <IconShield size={16} />
                <span>Validaremos tu receta en el checkout antes de despachar tu pedido.</span>
              </div>
            )}

            {p.desc && <p className={styles.desc}>{p.desc}</p>}

            <dl className={styles.specList}>
              <div className={styles.specRow}>
                <dt>Principio activo (DCI)</dt>
                <dd>{p.activeIngredient || p.name}</dd>
              </div>
              <div className={styles.specRow}>
                <dt>Presentación</dt>
                <dd>
                  {[p.dosageForm, p.presentation].filter(Boolean).join(' · ') || 'Empaque clínico sellado'}
                </dd>
              </div>
              {p.proveedor && (
                <div className={styles.specRow}>
                  <dt>Laboratorio</dt>
                  <dd>{p.proveedor}</dd>
                </div>
              )}
            </dl>

            {siblingPresentations.length > 1 && (
              <div className={styles.variantsBlock}>
                <div className={styles.variantsLabel}>
                  Otras presentaciones ({siblingPresentations.length})
                </div>
                <div className={styles.variantsGrid} role="group" aria-label="Seleccionar presentación">
                  {siblingPresentations.map(variant => {
                    const isCurrent = variant.id === p.id
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={isCurrent}
                        className={`${styles.variantChip} ${isCurrent ? styles.variantChipActive : ''}`}
                        onClick={() => setSelectedProduct(variant)}
                      >
                        <span className={styles.variantForm}>{variant.dosageForm || 'Estándar'}</span>
                        <span className={styles.variantStrength}>
                          {variant.strength || variant.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {p.indications && (
              <div className={styles.indications}>
                <strong>Indicaciones</strong>
                <p>{p.indications}</p>
              </div>
            )}

            {/* Bloque de precio, disponibilidad y compra */}
            <div className={styles.purchaseBlock}>
              <div className={styles.priceRow}>
                <span className={`${styles.price} tabular-nums`}>
                  {formatCurrencyRD(p.price)}
                </span>
                <span className={`${styles.availability} ${outOfStock ? styles.availabilityOut : styles.availabilityOk}`}>
                  {outOfStock ? 'Agotado' : 'Disponible para despacho'}
                </span>
              </div>

              <div className={styles.buyRow}>
                <div className={styles.qtyControl}>
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.max(1, q - 1))}
                    disabled={qty <= 1 || outOfStock}
                    aria-label="Disminuir cantidad"
                  >
                    <IconMinus size={14} />
                  </button>
                  <span className="tabular-nums" aria-live="polite">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.min(Math.max(1, maxAddable), q + 1))}
                    disabled={qty >= maxAddable || outOfStock}
                    aria-label="Aumentar cantidad"
                  >
                    <IconPlus size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={handleAdd}
                  disabled={outOfStock || maxAddable === 0}
                >
                  {outOfStock
                    ? 'Agotado'
                    : maxAddable === 0
                      ? 'Máximo en carrito'
                      : `Agregar al carrito · ${formatCurrencyRD(p.price * qty)}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
