import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { EDITORIAL_DISPENSARY_IMAGE, FREE_SHIPPING_THRESHOLD } from '../data/datos.js'
import { formatCurrencyRD } from '../utils/format.js'
import {
  IconMapPin,
  IconPhone,
  IconMail,
  IconClock,
  IconStethoscope,
  IconLock,
  IconCheck,
  IconArrowRight,
  IconShield,
} from '../components/Icons.jsx'
import styles from './Contact.module.css'

const INFO_ITEMS = [
  { Icon: IconMapPin, label: 'Sede principal', value: 'Av. Independencia 123, Santo Domingo', tone: 'accent', tabular: true },
  { Icon: IconPhone,  label: 'Atención farmacéutica', value: '(809) 555-0100', tone: 'rx', mono: true },
  { Icon: IconMail,   label: 'Correo clínico', value: 'hola@tufarmacia.com', tone: 'accent' },
  { Icon: IconClock,  label: 'Horario de despacho', value: 'Lun–Sáb 8:00–20:00 · Dom 10:00–18:00', tone: 'rx', mono: true },
]

const SUBJECTS = [
  'Consulta farmacológica sobre medicamento',
  'Estado y seguimiento de mi pedido',
  'Validación de receta médica (Rx)',
  'Facturación y comprobantes',
  'Inconveniente con producto recibido',
  'Otro',
]

export default function Contact() {
  const { showToast, TAX_RATE } = useApp()
  const taxPct = Math.round((TAX_RATE || 0.18) * 100)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)

  const set = field => e => {
    setForm(f => ({ ...f, [field]: e.target.value }))
    if (errors[field]) setErrors(er => ({ ...er, [field]: null }))
  }

  const validate = () => {
    const errs = {}
    if (!form.name.trim()) errs.name = 'Ingresa tu nombre completo'
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Correo electrónico inválido'
    if (!form.message.trim() || form.message.length < 10) errs.message = 'Mínimo 10 caracteres'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSend = async (e) => {
    if (e) e.preventDefault()
    if (!validate()) return
    setSending(true)
    await new Promise(r => setTimeout(r, 550))
    setForm({ name: '', email: '', subject: '', message: '' })
    setSent(true)
    setSending(false)
    showToast('Consulta enviada. Nuestro equipo farmacéutico responderá pronto.', 'green')
    setTimeout(() => setSent(false), 6000)
  }

  return (
    <div className="page-wrapper">
      <header className={styles.pageHeader}>
        <div className={styles.eyebrow}>BOTICA EDITORIAL · REGENCIA COLEGIADA</div>
        <h1 className={styles.pageTitle}>
          Atención <em>farmacéutica</em> y contacto
        </h1>
        <p className={styles.headerSub}>
          Resolvemos dudas sobre dosificación, interacciones, recetas médicas Rx y entregas en menos de 1 hora.
        </p>
      </header>

      <div className={styles.layout}>
        {/* Columna informativa editorial con fotografía de Google Flow */}
        <aside className={styles.infoCol} aria-label="Canales de atención farmacéutica">
          <figure className={styles.photoCard}>
            <img
              src={EDITORIAL_DISPENSARY_IMAGE}
              alt="Preparados y frascos ámbar del laboratorio de TuFarmacia"
            />
            <figcaption className={styles.photoCaption}>
              <span className="mono">BOTICA CENTRAL · SANTO DOMINGO</span>
              <span className="badge badge-green tabular-nums">Respuesta &lt; 1 h</span>
            </figcaption>
          </figure>

          <div className={`card ${styles.infoIntro}`}>
            <div className={styles.introHeader}>
              <div className={styles.introIcon}>
                <IconStethoscope size={19} />
              </div>
              <h2 className={styles.infoTitle}>Orientación farmacéutica</h2>
            </div>
            <p className={styles.infoDesc}>
              Nuestro equipo de farmacéuticos colegiados está disponible para asesorarte sobre medicamentos,
              presentaciones, conservación en cadena de frío y validación de prescripciones.
            </p>
            <div className={styles.tagRow}>
              <span className="badge badge-green">
                <IconCheck size={12} />
                <span>Farmacia autorizada</span>
              </span>
              <span className="badge badge-blue">
                <IconShield size={12} />
                <span>Confidencialidad clínica</span>
              </span>
            </div>
          </div>

          <div className={`card ${styles.infoItemsCard}`}>
            {INFO_ITEMS.map(item => {
              const ItemIcon = item.Icon
              return (
                <div key={item.label} className={styles.infoItem}>
                  <div className={`${styles.infoIcon} ${item.tone === 'accent' ? styles.infoIconAccent : styles.infoIconRx}`}>
                    <ItemIcon size={17} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.infoLabel}>{item.label}</div>
                    <div className={`${styles.infoValue} ${item.mono ? 'mono' : item.tabular ? 'tabular-nums' : ''}`}>{item.value}</div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className={styles.coverageCard}>
            <div className={styles.coverageHeader}>
              <IconShield size={16} />
              <span>Cobertura de entregas</span>
            </div>
            <p className={styles.coverageDesc}>
              Despacho express el mismo día en Gran Santo Domingo (Piantini, Naco, Bella Vista, Gazcue y zonas aledañas).
              Envíos nacionales en 24–48 h.
            </p>
          </div>
        </aside>

        {/* Formulario de consulta */}
        <section className={`card ${styles.formCard}`} aria-label="Formulario de consulta farmacéutica">
          <h2 className={styles.formTitle}>Envíanos tu consulta</h2>
          <p className={styles.formSub}>Completa el formulario y un regente te responderá directamente a tu correo.</p>

          {sent && (
            <div className={styles.successAlert} role="status">
              <IconCheck size={16} />
              <span>Mensaje enviado correctamente. Revisa tu bandeja en las próximas horas.</span>
            </div>
          )}

          <form onSubmit={handleSend} noValidate>
            <div className={styles.formGrid2}>
              <div className="form-group">
                <label htmlFor="cnt-name" className="form-label">Nombre completo *</label>
                <input
                  id="cnt-name"
                  className={`form-input ${errors.name ? 'error' : ''}`}
                  placeholder="Tu nombre completo"
                  value={form.name}
                  onChange={set('name')}
                  aria-invalid={Boolean(errors.name)}
                />
                {errors.name && <div className="form-error">{errors.name}</div>}
              </div>
              <div className="form-group">
                <label htmlFor="cnt-email" className="form-label">Correo electrónico *</label>
                <input
                  id="cnt-email"
                  className={`form-input ${errors.email ? 'error' : ''}`}
                  type="email"
                  placeholder="tu@correo.com"
                  value={form.email}
                  onChange={set('email')}
                  aria-invalid={Boolean(errors.email)}
                />
                {errors.email && <div className="form-error">{errors.email}</div>}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="cnt-subject" className="form-label">Asunto</label>
              <select
                id="cnt-subject"
                className={`form-input ${styles.selectField}`}
                value={form.subject}
                onChange={set('subject')}
              >
                <option value="">Selecciona un asunto...</option>
                {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="cnt-message" className="form-label">Mensaje *</label>
              <textarea
                id="cnt-message"
                className={`form-input ${errors.message ? 'error' : ''}`}
                style={{ minHeight: 140, resize: 'vertical' }}
                placeholder="Describe tu consulta aquí (mínimo 10 caracteres)..."
                value={form.message}
                onChange={set('message')}
                aria-invalid={Boolean(errors.message)}
              />
              <div className={styles.messageFoot}>
                {errors.message ? <div className="form-error">{errors.message}</div> : <div />}
                <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)' }}>
                  {form.message.length} caracteres
                </span>
              </div>
            </div>

            <div className={styles.formFooter}>
              <p className={styles.privacyNote}>
                <IconLock size={14} />
                <span>Confidencialidad clínica garantizada</span>
              </p>
              <button type="submit" className={styles.sendBtn} disabled={sending}>
                {sending ? <span className="spinner" /> : null}
                <span>{sending ? 'Enviando...' : 'Enviar consulta'}</span>
                {!sending && <IconArrowRight size={15} />}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Preguntas frecuentes */}
      <section className={styles.faqSection} aria-label="Preguntas frecuentes">
        <div className={styles.faqHeader}>
          <div className={styles.eyebrow}>INFORMACIÓN AL PACIENTE</div>
          <h2 className={styles.faqTitle}>Preguntas frecuentes</h2>
        </div>
        <div className={styles.faqGrid}>
          {[
            { q: '¿Necesito receta médica para comprar?', a: 'Solo para antibióticos y medicamentos identificados con etiqueta Rx. El resto del catálogo OTC y suplementos se adquiere libremente.' },
            { q: '¿Cuánto tarda la entrega a domicilio?', a: 'Despachamos en 2 a 4 horas el mismo día para órdenes antes de las 3:00 p.m. en Santo Domingo. Otras provincias: 24–48 horas.' },
            { q: '¿Cómo funcionan las devoluciones?', a: 'Dispones de 7 días para devolver productos sellados en su empaque original. Reembolso procesado en 3–5 días hábiles.' },
            { q: '¿Los precios incluyen ITBIS?', a: `Sí, todos los precios y cálculos de checkout desglosan el ${taxPct}% de ITBIS conforme a la normativa fiscal vigente.` },
            { q: '¿Puedo cancelar o modificar mi pedido?', a: 'Puedes solicitar cambios dentro de los 30 minutos posteriores a la confirmación llamando a nuestra línea de atención.' },
            { q: '¿Tienen envío gratuito?', a: `Sí, todas las compras desde ${formatCurrencyRD(FREE_SHIPPING_THRESHOLD)} califican automáticamente para entrega estándar sin costo adicional.` },
          ].map(item => (
            <div key={item.q} className={`card ${styles.faqCard}`}>
              <h3 className={styles.faqQ}>{item.q}</h3>
              <p className={`${styles.faqA} tabular-nums`}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
