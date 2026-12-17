import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import { downloadInvoicePdf, resolveProductImage } from '../services/api.js'
import { formatCurrencyRD } from '../utils/format.js'
import {
  IconPackage,
  IconClock,
  IconTruck,
  IconCheck,
  IconX,
  IconCreditCard,
  IconBanknote,
  IconFileText,
  IconMapPin,
  IconShield,
  IconArrowRight,
  IconPill,
} from '../components/Icons.jsx'
import styles from './OrderHistory.module.css'

const API_URL = import.meta.env.VITE_API_URL || ''

const STATUS_CONFIG = {
  Pendiente: { cls: 'badge-orange', Icon: IconClock },
  Enviado:   { cls: 'badge-blue',   Icon: IconTruck },
  Entregado: { cls: 'badge-green',  Icon: IconCheck },
  Cancelado: { cls: 'badge-red',    Icon: IconX },
}

export default function OrderHistory() {
  const { orders, products, showToast } = useApp()
  const [downloadingId, setDownloadingId] = useState(null)
  const myOrders = orders

  const handleDownloadInvoice = async (order) => {
    if (downloadingId === order.id) return
    setDownloadingId(order.id)
    try {
      await downloadInvoicePdf(order.id, { orderNumber: order.order_number })
      showToast('Factura PDF descargada', 'green')
    } catch (err) {
      showToast(err?.message || 'No se pudo descargar la factura PDF', 'red')
    } finally {
      setDownloadingId(null)
    }
  }

  if (myOrders.length === 0) {
    return (
      <div className="page-wrapper">
        <div className="card empty-state">
          <div className="empty-icon">
            <IconPackage size={26} />
          </div>
          <h1>Sin pedidos registrados</h1>
          <p>Tus pedidos aparecerán aquí en cuanto completes tu primera compra en TuFarmacia.</p>
          <Link to="/products" className="btn-primary">
            <span>Explorar productos</span>
            <IconArrowRight size={15} />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrapper">
      <header className={styles.header}>
        <h1 className={styles.pageTitle}>Mis pedidos</h1>
        <p className={`${styles.headerSub} tabular-nums`}>
          {myOrders.length} {myOrders.length === 1 ? 'pedido registrado' : 'pedidos registrados'}
        </p>
      </header>

      <div className={styles.list}>
        {myOrders.map((order) => {
          const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.Pendiente
          const StatusIcon = cfg.Icon
          const visibleItems = order.items?.slice(0, 3) || []
          const hiddenCount = (order.items?.length || 0) - 3
          const paymentMethod = order.payment_method || order.paymentMethod

          return (
            <article
              key={order.order_number || order.id}
              className={`card ${styles.orderCard}`}
            >
              <div className={styles.orderTop}>
                <div className={styles.orderIdent}>
                  <div className={`${styles.orderId} mono`}>{order.order_number || order.id}</div>
                  <div className={`${styles.orderDate} tabular-nums`}>
                    {new Date(order.date || order.created_at).toLocaleDateString('es-DO', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                <div className={styles.orderRight}>
                  <span className={`badge ${cfg.cls}`}>
                    <StatusIcon size={12} />
                    <span>{order.status}</span>
                  </span>

                  <span className={styles.paymentChip}>
                    {paymentMethod === 'card' ? <IconCreditCard size={13} /> : <IconBanknote size={13} />}
                    <span>{paymentMethod === 'card' ? 'Tarjeta' : paymentMethod === 'transfer' ? 'Transferencia' : 'Efectivo'}</span>
                  </span>

                  {API_URL ? (
                    <button
                      type="button"
                      onClick={() => handleDownloadInvoice(order)}
                      disabled={downloadingId === order.id}
                      className={styles.invoiceBtn}
                    >
                      <IconFileText size={13} />
                      <span>{downloadingId === order.id ? 'Generando...' : 'Factura PDF'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        showToast('Preparando factura para impresión...', 'blue')
                        window.print()
                      }}
                      className={styles.invoiceBtn}
                    >
                      <IconFileText size={13} />
                      <span>Factura PDF</span>
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.orderBody}>
                {order.prescriptionRef && (
                  <div className={styles.rxBanner}>
                    <IconShield size={14} />
                    <span>
                      Receta médica verificada:{' '}
                      <strong className={`${styles.rxCode} mono`}>{order.prescriptionRef}</strong>
                    </span>
                  </div>
                )}

                <div className={styles.itemsGrid}>
                  {visibleItems.map((item, i) => {
                    const thumb = resolveProductImage(item, products)
                    return (
                      <div key={i} className={styles.itemRow}>
                        <div className={styles.itemLeft}>
                          <div className={styles.itemThumb}>
                            {thumb ? (
                              <img src={thumb} alt={item.name} referrerPolicy="no-referrer" />
                            ) : (
                              <IconPill size={13} />
                            )}
                          </div>
                          <span className={`${styles.itemName} tabular-nums`}>
                            {item.name}{' '}
                            <span className={styles.itemQty}>× {item.qty}</span>
                          </span>
                        </div>
                        <span className={`${styles.itemAmount} tabular-nums`}>
                          {formatCurrencyRD(item.price * item.qty)}
                        </span>
                      </div>
                    )
                  })}
                  {hiddenCount > 0 && (
                    <div className={`${styles.moreItems} tabular-nums`}>
                      +{hiddenCount} producto{hiddenCount > 1 ? 's' : ''} adicional{hiddenCount > 1 ? 'es' : ''}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.orderFooter}>
                <div className={styles.deliveryInfo}>
                  <IconMapPin size={14} />
                  <span>
                    {order.delivery_address || order.address?.address || 'Mostrador POS'},{' '}
                    {order.delivery_sector || order.address?.sector || 'Botica Central'},{' '}
                    {order.delivery_city || order.address?.city || 'Santo Domingo'}
                  </span>
                </div>
                <div className={styles.totalBlock}>
                  <span className={styles.totalLabel}>Total</span>
                  <span className={`${styles.totalAmt} tabular-nums`}>
                    {formatCurrencyRD(order.total || 0)}
                  </span>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
