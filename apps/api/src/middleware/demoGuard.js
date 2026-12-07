// ── Entorno Demo Controlado (Recruiter Showcase Sandbox) ──────────────────────
// Protege las cuentas públicas de evaluación (admin@tufarmacia.com y cliente@demo.com)
// para que cualquier reclutador pueda auditar la arquitectura completa sin poder
// vandalizar el catálogo, secuestrar contraseñas ni exponer PII de usuarios reales.

const DEFAULT_DEMO_EMAILS = ['admin@tufarmacia.com', 'cliente@demo.com']

const DEMO_EMAIL_SET = new Set(
  (process.env.DEMO_ACCOUNTS || DEFAULT_DEMO_EMAILS.join(','))
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
)

const isDemoEmail = (email) =>
  typeof email === 'string' && DEMO_EMAIL_SET.has(email.trim().toLowerCase())

const isDemoUser = (user) => Boolean(user && isDemoEmail(user.email))

const blockDemoMutation = (actionLabel = 'Esta operación') => (req, res, next) => {
  if (isDemoUser(req.user)) {
    return res.status(403).json({
      code: 'DEMO_SANDBOX_PROTECTED',
      error: `Entorno demo controlado: ${actionLabel} está protegida para preservar los datos de evaluación.`,
    })
  }
  return next()
}

// Enmascara correos y teléfonos de usuarios reales cuando el observador usa la cuenta demo admin
const maskEmail = (email) => {
  if (!email || typeof email !== 'string' || isDemoEmail(email)) return email
  const [local, domain] = email.split('@')
  if (!domain) return '***'
  const visible = local.slice(0, Math.min(2, local.length))
  return `${visible}***@${domain}`
}

const maskPhone = (phone) => {
  if (!phone || typeof phone !== 'string') return phone
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return '***'
  return `***-***-${digits.slice(-4)}`
}

module.exports = {
  DEMO_EMAIL_SET,
  isDemoEmail,
  isDemoUser,
  blockDemoMutation,
  maskEmail,
  maskPhone,
}
