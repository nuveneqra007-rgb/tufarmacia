import { useState } from 'react'
import { computeFefoStatus } from '@tufarmacia/shared'
import { useApp } from '../context/AppContext.jsx'
import { resolveProductImage } from '../services/api.js'
import { IconPlus, IconMinus, IconPill } from './Icons.jsx'
import styles from './ProductCard.module.css'

const priceFormatter = new Intl.NumberFormat('es-DO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export default function ProductCard({ product, animDelay = 0 }) {
  const { products, addToCart, changeQty, showToast, cart, setSelectedProduct } = useApp()
  const [failedSrc, setFailedSrc] = useState(null)

  const cartItem = cart.find(i => i.id === product.id)
  const inCart = cartItem ? cartItem.qty : 0
  const atMax = inCart >= product.stock
  const outOfStock = product.stock === 0
  const isLowStock = product.stock > 0 && product.stock <= (product.lowStockThreshold || 15)
  const imageSrc = product.image || resolveProductImage(product, products)
  const showImage = Boolean(imageSrc) && failedSrc !== imageSrc
  // Leer todos los alias de caducidad y lote (expiryDate / expiry_date / expiry · lote / lot_number)
  const fefo = computeFefoStatus(product.expiryDate || product.expiry_date || product.expiry)
  const lotCode = product.lotNumber || product.lot_number || product.lote || product.batch_number

  // Máximo 1 etiqueta clínica primaria en la foto; stock bajo se muestra en pie sin tapar Receta Rx
  let statusTag = null
  if (product.requiresPrescription) {
    statusTag = { label: outOfStock ? 'Rx · Agotado' : 'Receta Rx', cls: outOfStock ? styles.tagCrit : styles.tagRx }
  } else if (outOfStock) {
    statusTag = { label: 'Agotado', cls: styles.tagCrit }
  } else if (isLowStock) {
    statusTag = { label: 'Stock bajo', cls: styles.tagWarn }
  }

  const handleAdd = (e) => {
    e.stopPropagation()
    if (outOfStock || atMax) return
    const success = addToCart(product, 1)
    if (success) {
      showToast(`${product.name} agregado al carrito`, 'green')
    } else {
      showToast('Stock máximo alcanzado', 'orange')
    }
  }

  return (
    <article
      className={`${styles.card} ${outOfStock ? styles.outOfStock : ''}`}
      style={{ animationDelay: `${animDelay}ms` }}
    >
      {/* Ventana de estudio fotográfico 4:3 en piedra cálida */}
      <button
        type="button"
        className={styles.imgWrap}
        onClick={() => setSelectedProduct(product)}
        aria-label={`Ver ficha clínica de ${product.name}`}
      >
        {showImage ? (
          <img
            src={imageSrc}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(imageSrc)}
          />
        ) : (
          <div className={styles.imgFallback}>
            <IconPill size={28} />
            <span>{product.name}</span>
            <span className={styles.pendingLabel}>Ficha técnica sin foto</span>
          </div>
        )}

        {statusTag && (
          <span className={`${styles.cornerTag} ${statusTag.cls}`}>
            {statusTag.label}
          </span>
        )}
      </button>

      {/* Metadatos tipográficos sin cajas sobrantes */}
      <div className={styles.metaRow}>
        <span className={styles.metaCat}>{product.cat}</span>
        {product.sku && (
          <>
            <span aria-hidden="true">·</span>
            <span className="mono">{product.sku}</span>
          </>
        )}
      </div>

      <h3 className={`${styles.name} tabular-nums`}>
        <button
          type="button"
          className={styles.nameBtn}
          onClick={() => setSelectedProduct(product)}
        >
          {product.name}
        </button>
      </h3>

      {product.activeIngredient && (
        <div className={`${styles.dci} tabular-nums`}>{product.activeIngredient}</div>
      )}

      {product.desc && <p className={styles.desc}>{product.desc}</p>}

      {/* Trazabilidad FEFO real del lote */}
      {fefo.status !== 'unknown' && (
        <div className={`${styles.fefoRow} ${styles[`fefo_${fefo.status}`] || ''}`}>
          <span className={styles.fefoDot} aria-hidden="true" />
          <span className="mono tabular-nums">
            {lotCode ? `${lotCode} · ` : ''}
            {fefo.label}
          </span>
        </div>
      )}

      {/* Pie con precio formateado (tabular-nums) y acción táctil */}
      <div className={styles.footer}>
        <div className={styles.priceCol}>
          <div className={`${styles.price} tabular-nums`}>
            RD${priceFormatter.format(Number(product.price) || 0)}
          </div>
          <div className={`${styles.stockInfo} ${isLowStock ? styles.stockLow : ''} tabular-nums`}>
            {outOfStock
              ? 'Sin existencia'
              : isLowStock
              ? `Stock bajo · ${product.stock} u.`
              : `${product.stock} en lote`}
          </div>
        </div>

        {inCart > 0 && !outOfStock ? (
          <div className={styles.qtyRow}>
            <button
              type="button"
              className={styles.qtyBtn}
              onClick={() => changeQty(product.id, -1)}
              aria-label={`Reducir cantidad de ${product.name}`}
            >
              <IconMinus size={14} />
            </button>
            <span className={`${styles.qtyNum} tabular-nums`} aria-live="polite">
              {inCart}
            </span>
            <button
              type="button"
              className={styles.qtyBtn}
              onClick={handleAdd}
              disabled={atMax}
              aria-label={`Aumentar cantidad de ${product.name}`}
            >
              <IconPlus size={14} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.addBtn}
            onClick={handleAdd}
            disabled={outOfStock || atMax}
            aria-label={outOfStock ? `${product.name} agotado` : `Agregar ${product.name} al carrito`}
          >
            {outOfStock ? 'Agotado' : (
              <>
                <IconPlus size={14} />
                <span>Agregar</span>
              </>
            )}
          </button>
        )}
      </div>
    </article>
  )
}
