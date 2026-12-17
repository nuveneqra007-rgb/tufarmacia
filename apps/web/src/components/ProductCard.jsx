import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { resolveProductImage } from '../services/api.js'
import { isProductInStock, getProductMaxOrderQty } from '../utils/authHelpers.js'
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
  const maxOrderQty = getProductMaxOrderQty(product)
  const outOfStock = !isProductInStock(product)
  const atMax = outOfStock || inCart >= maxOrderQty
  const imageSrc = product.image || resolveProductImage(product, products)
  const showImage = Boolean(imageSrc) && failedSrc !== imageSrc

  // Badge discreto SOLO si requiere Receta Rx o está Agotado; cero badges en venta libre disponible
  let statusTag = null
  if (outOfStock) {
    statusTag = { label: 'Agotado', cls: styles.tagCrit }
  } else if (product.requiresPrescription) {
    statusTag = { label: 'Receta Rx', cls: styles.tagRx }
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
      {/* 1. Imagen clínica limpia 4:3 sobre #F7F9F8 */}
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
          <div className={styles.imgFallback} aria-hidden="true">
            <IconPill size={28} />
          </div>
        )}

        {statusTag && (
          <span className={`${styles.cornerTag} ${statusTag.cls}`}>
            {statusTag.label}
          </span>
        )}
      </button>

      {/* 2. Identidad clínica (categoría, nombre, DCI en 1 línea) */}
      <div className={styles.identity}>
        <span className={styles.category}>{product.cat}</span>

        <h3 className={styles.name}>
          <button
            type="button"
            className={styles.nameBtn}
            onClick={() => setSelectedProduct(product)}
          >
            {product.name}
          </button>
        </h3>

        {product.activeIngredient && (
          <p className={styles.dci} title={product.activeIngredient}>
            {product.activeIngredient}
          </p>
        )}
      </div>

      {/* 3. Pie de precio y acción */}
      <div className={styles.footer}>
        <div className={styles.priceCol}>
          <div className={`${styles.price} tabular-nums`}>
            RD${priceFormatter.format(Number(product.price) || 0)}
          </div>
          <div className={`${styles.availability} ${outOfStock ? styles.availabilityOut : styles.availabilityOk}`}>
            {outOfStock ? 'Agotado' : 'Disponible'}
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
            {outOfStock ? 'Agotado' : 'Agregar'}
          </button>
        )}
      </div>
    </article>
  )
}
