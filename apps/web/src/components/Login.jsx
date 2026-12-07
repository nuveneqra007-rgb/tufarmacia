import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { isStaffRole } from '@tufarmacia/shared'
import { useApp } from '../context/AppContext.jsx'
import { DEMO_USERS, HERO_SLIDES } from '../data/datos.js'
import {
  IconCrossBrand,
  IconAlert,
  IconCheck,
  IconEye,
  IconShield,
  IconUser,
  IconLock,
  IconArrowRight,
} from './Icons.jsx'
import styles from './Login.module.css'

const SLIDE_INTERVAL_MS = 4600

export default function Login({ mode = 'login' }) {
  const { login, register, showToast } = useApp()
  const navigate = useNavigate()
  const [prevMode, setPrevMode] = useState(mode)
  const [isLogin, setIsLogin] = useState(mode === 'login')

  const [form, setForm] = useState({ name: '', lastName: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [alertMsg, setAlertMsg] = useState(null)
  const [showPass, setShowPass] = useState(false)

  // Carrusel silencioso de las 3 fotografías de la farmacéutica (HERO_SLIDES)
  const [slideIdx, setSlideIdx] = useState(0)
  const [sliderPaused, setSliderPaused] = useState(false)

  if (mode !== prevMode) {
    setPrevMode(mode)
    setIsLogin(mode === 'login')
    setAlertMsg(null)
    setErrors({})
  }

  useEffect(() => {
    if (sliderPaused || HERO_SLIDES.length <= 1) return undefined
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return undefined
    const id = window.setInterval(() => {
      setSlideIdx(prev => (prev + 1) % HERO_SLIDES.length)
    }, SLIDE_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [sliderPaused])

  const set = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.value }))
    if (errors[field]) setErrors(er => ({ ...er, [field]: null }))
  }

  const validate = () => {
    const errs = {}
    if (!isLogin && !form.name.trim()) errs.name = 'Ingresa tu nombre'
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Correo inválido'
    if (!form.password || form.password.length < 6) errs.password = 'Mínimo 6 caracteres'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    if (e) e.preventDefault()
    setAlertMsg(null)
    if (!validate()) return
    setLoading(true)
    try {
      await new Promise(r => setTimeout(r, 350))
      if (isLogin) {
        const result = await login(form.email.trim(), form.password)
        if (result?.success) {
          showToast(`Bienvenido/a, ${result.user.name.split(' ')[0]}`, 'green')
          navigate(isStaffRole(result.user.role) ? '/admin' : '/')
        } else {
          setAlertMsg({ type: 'error', text: result?.error || 'Credenciales incorrectas' })
        }
      } else {
        const fullName = `${form.name.trim()} ${form.lastName.trim()}`.trim()
        const result = await register(fullName, form.email.trim(), form.password)
        if (result?.success) {
          showToast(`Cuenta creada. Bienvenido/a, ${result.user.name.split(' ')[0]}`, 'green')
          navigate('/')
        } else {
          setAlertMsg({ type: 'error', text: result?.error || 'No se pudo crear la cuenta' })
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (demo) => {
    setForm(f => ({ ...f, email: demo.email, password: demo.password }))
    setAlertMsg(null)
    setErrors({})
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.shell}>
        {/* Mitad izquierda (50%): Galería Editorial Silenciosa — 100% fotografía limpia */}
        <div
          className={styles.galleryCol}
          onMouseEnter={() => setSliderPaused(true)}
          onMouseLeave={() => setSliderPaused(false)}
          aria-label="Galería fotográfica de TuFarmacia"
        >
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              className={`${styles.galleryImg} ${idx === slideIdx ? styles.galleryImgActive : ''}`}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          ))}
          <div className={styles.galleryBottomScrim} aria-hidden="true" />
          <div className={styles.galleryDots} role="group" aria-label="Cambiar fotografía de galería">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.src}
                type="button"
                className={styles.dotBtn}
                onClick={() => setSlideIdx(idx)}
                aria-label={`Ver fotografía ${idx + 1} de ${HERO_SLIDES.length}`}
                aria-pressed={idx === slideIdx}
              >
                <span className={`${styles.dotBar} ${idx === slideIdx ? styles.dotBarActive : ''}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Mitad derecha (50%): Superficie de autenticación quirúrgica */}
        <div className={styles.formCol}>
          <div className={styles.formInner}>
            <div className={styles.brandRow}>
              <span className={styles.brandMark}>
                <IconCrossBrand size={15} />
              </span>
              <span className={styles.brandName}>TuFarmacia</span>
            </div>

            <div className={styles.tabs} role="group" aria-label="Seleccionar modo de acceso">
              <button
                type="button"
                aria-pressed={isLogin}
                className={`${styles.tab} ${isLogin ? styles.tabActive : ''}`}
                onClick={() => { setIsLogin(true); setAlertMsg(null); setErrors({}) }}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                aria-pressed={!isLogin}
                className={`${styles.tab} ${!isLogin ? styles.tabActive : ''}`}
                onClick={() => { setIsLogin(false); setAlertMsg(null); setErrors({}) }}
              >
                Crear cuenta
              </button>
            </div>

            <h1 className={styles.title}>
              {isLogin ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}
            </h1>
            <p className={styles.sub}>
              {isLogin
                ? 'Ingresa tus credenciales para acceder a tu botica o Consola.'
                : 'Regístrate para comprar con seguimiento farmacéutico.'}
            </p>

            {alertMsg && (
              <div
                role="alert"
                className={`${styles.alert} ${alertMsg.type === 'error' ? styles.alertError : styles.alertSuccess}`}
              >
                {alertMsg.type === 'error' ? <IconAlert size={16} /> : <IconCheck size={16} />}
                <span>{alertMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              {!isLogin && (
                <div className={styles.grid2}>
                  <div className="form-group">
                    <label htmlFor="auth-name" className="form-label">Nombre *</label>
                    <input
                      id="auth-name"
                      className={`form-input ${errors.name ? 'error' : ''}`}
                      placeholder="María"
                      value={form.name}
                      onChange={set('name')}
                      aria-invalid={Boolean(errors.name)}
                    />
                    {errors.name && <div className="form-error">{errors.name}</div>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="auth-lastname" className="form-label">Apellido</label>
                    <input
                      id="auth-lastname"
                      className="form-input"
                      placeholder="García"
                      value={form.lastName}
                      onChange={set('lastName')}
                    />
                  </div>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="auth-email" className="form-label">Correo electrónico</label>
                <input
                  id="auth-email"
                  className={`form-input ${errors.email ? 'error' : ''}`}
                  type="email"
                  placeholder="nombre@correo.com"
                  value={form.email}
                  onChange={set('email')}
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                />
                {errors.email && <div className="form-error">{errors.email}</div>}
              </div>

              <div className="form-group">
                <label htmlFor="auth-password" className="form-label">Contraseña</label>
                <div className={styles.passWrap}>
                  <input
                    id="auth-password"
                    className={`form-input ${styles.passInput} ${errors.password ? 'error' : ''}`}
                    type={showPass ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={set('password')}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    aria-invalid={Boolean(errors.password)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(p => !p)}
                    aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className={styles.eyeBtn}
                  >
                    <IconEye size={16} off={showPass} />
                  </button>
                </div>
                {errors.password && <div className="form-error">{errors.password}</div>}
              </div>

              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {loading ? <span className="spinner" /> : null}
                <span>{loading ? 'Procesando...' : isLogin ? 'Ingresar' : 'Crear cuenta'}</span>
                {!loading && <IconArrowRight size={15} />}
              </button>
            </form>

            {isLogin && (
              <div className={styles.demo}>
                <div className={styles.demoTitle}>
                  <IconLock size={12} />
                  <span>Accesos de demostración</span>
                </div>
                {DEMO_USERS.map(d => (
                  <button
                    key={d.email}
                    type="button"
                    className={styles.demoRow}
                    onClick={() => fillDemo(d)}
                  >
                    <div className={styles.demoRowIcon}>
                      {isStaffRole(d.role) ? <IconShield size={15} /> : <IconUser size={15} />}
                    </div>
                    <div className={styles.demoRowInfo}>
                      <div className={styles.demoRowLabel}>
                        {isStaffRole(d.role) ? 'Consola ERP · Administrador' : 'Paciente · Cliente'}
                      </div>
                      <div className={`${styles.demoRowCreds} mono`}>{d.email}</div>
                    </div>
                    <span className={styles.demoUseTip}>Usar</span>
                  </button>
                ))}
              </div>
            )}

            <div className={styles.footer}>
              {isLogin ? (
                <>
                  ¿No tienes cuenta?{' '}
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => { setIsLogin(false); setAlertMsg(null) }}
                  >
                    Crear cuenta
                  </button>
                </>
              ) : (
                <>
                  ¿Ya tienes cuenta?{' '}
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => { setIsLogin(true); setAlertMsg(null) }}
                  >
                    Iniciar sesión
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
