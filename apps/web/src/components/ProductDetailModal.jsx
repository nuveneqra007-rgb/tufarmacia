import { useState, useEffect } from 'react'
import { computeFefoStatus } from '@tufarmacia/shared'
import { useApp } from '../context/AppContext.jsx'
import { resolveProductImage } from '../services/api.js'
import { formatCurrencyRD, formatDateLocal, getLotCode, getExpiryRaw } from '../utils/format.js'
import { IconX, IconPlus, IconMinus, IconShield, IconAlert, IconPill } from './Icons.jsx'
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
  const maxAddable = Math.max(0, p.stock - alreadyInCart)
  const outOfStock = p.stock === 0
  const imageSrc = p.image || resolveProductImage(p, products)
  const showImage = Boolean(imageSrc) && failedSrc !== imageSrc

  const lotCode = getLotCode(p)
  const expiryRaw = getExpiryRaw(p)
  const fefo = computeFefoStatus(expiryRaw)
  const isExpired = fefo.status === 'expired'

  // Presentaciones hermanas del mismo principio activo (Tabletas, Jarabe, Inyectable, Gotas, Crema...)
  const siblingPresentations = p.dciId
    ? products.filter(item => item.dciId === p.dciId).slice(0, 8)
    : []

  const handleAdd = () => {
    if (outOfStock || isExpired || maxAddable === 0) return
    const addedQty = Math.min(qty, maxAddable)
    const ok = addToCart(p, addedQty)
    if (ok) {
      showToast(`${p.name} (${addedQty}) agregado al carrito`, 'green')
      setSelectedProduct(null)
    } else {
      showToast('No hay suficiente stock disponible', 'orange')
    }
  }

  const fefoBadgeClass =
    fefo.status === 'expired' || fefo.status === 'critical'
      ? 'badge-red'
      : fefo.status === 'warning'
        ? 'badge-orange'
        : 'badge-green'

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
          aria-label="Cerrar ficha técnica"
        >
          <IconX size={18} />
        </button>

        <div className={styles.grid}>
          {/* Columna izquierda: Imagen clínica y avisos */}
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

            {p.requiresPrescription && (
              <div className={styles.rxNotice}>
                <IconShield size={16} />
                <div>
                  <strong>Dispensación bajo receta (Rx)</strong>
                  <span>Deberás ingresar tu referencia de prescripción médica en el checkout.</span>
                </div>
              </div>
            )}

            {isExpired && (
              <div className={styles.expiredNotice} role="alert">
                <IconAlert size={16} />
                <div>
                  <strong>Lote retenido por control FEFO</strong>
                  <span>Este lote se encuentra vencido y no está disponible para dispensación.</span>
                </div>
              </div>
            )}
          </div>

          {/* Columna derecha: Ficha técnica y compra */}
          <div className={styles.infoCol}>
            <div className={styles.meta}>
              <span>{p.cat}</span>
              {p.sku && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="mono">{p.sku}</span>
                </>
              )}
            </div>

            <h2 id="product-modal-title" className={`${styles.title} tabular-nums`}>{p.name}</h2>
            <p className={styles.desc}>{p.desc}</p>

            <div className={styles.priceRow}>
              <span className={`${styles.price} mono`}>{formatCurrencyRD(p.price)}</span>
              <span className={`badge ${outOfStock ? 'badge-red' : p.stock <= (p.lowStockThreshold || 15) ? 'badge-orange' : 'badge-green'} mono`}>
                {outOfStock ? 'Agotado' : `${p.stock} uds. disponibles`}
              </span>
            </div>

            {siblingPresentations.length > 1 && (
              <div className={styles.variantsBlock}>
                <div className={styles.variantsLabel}>
                  <span>Presentaciones disponibles ({siblingPresentations.length})</span>
                </div>
                <div className={styles.variantsGrid} role="group" aria-label="Seleccionar forma farmacéutica">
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
                        <span className={`${styles.variantStrength} mono`}>
                          {variant.strength || variant.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <dl className={styles.specList}>
              <div className={styles.specRow}>
                <dt>Principio activo (DCI)</dt>
                <dd className="tabular-nums">{p.activeIngredient || p.name}</dd>
              </div>
              <div className={styles.specRow}>
                <dt>Presentación</dt>
                <dd className="tabular-nums">{p.presentation || 'Empaque clínico sellado'}</dd>
              </div>
              <div className={styles.specRow}>
                <dt>Laboratorio</dt>
                <dd>{p.proveedor || 'Laboratorio certificado'}</dd>
              </div>
              <div className={styles.specRow}>
                <dt>Lote / Caducidad FEFO</dt>
                <dd className={styles.fefoSpec}>
                  <span className="mono">{lotCode || 'N/A'} · {formatDateLocal(expiryRaw)}</span>
                  {fefo.status !== 'unknown' && (
                    <span className={`badge ${fefoBadgeClass} mono`}>{fefo.label}</span>
                  )}
                </dd>
              </div>
            </dl>

            {p.indications && (
              <div className={styles.indications}>
                <strong>Indicaciones y posología</strong>
                <p>{p.indications}</p>
              </div>
            )}

            <div className={styles.buyRow}>
              <div className={styles.qtyControl}>
                <button
                  type="button"
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  disabled={qty <= 1 || outOfStock || isExpired}
                  aria-label="Disminuir cantidad"
                >
                  <IconMinus size={14} />
                </button>
                <span className="mono" aria-live="polite">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(q => Math.min(Math.max(1, maxAddable), q + 1))}
                  disabled={qty >= maxAddable || outOfStock || isExpired}
                  aria-label="Aumentar cantidad"
                >
                  <IconPlus size={14} />
                </button>
              </div>

              <button
                type="button"
                className={`btn-primary ${styles.addBtn}`}
                onClick={handleAdd}
                disabled={outOfStock || isExpired || maxAddable === 0}
              >
                {isExpired
                  ? 'Lote vencido (bloqueado)'
                  : outOfStock
                    ? 'Sin stock disponible'
                    : maxAddable === 0
                      ? 'Máximo en carrito'
                      : `Agregar · ${formatCurrencyRD(p.price * qty)}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
