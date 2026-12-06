/**
 * Contratos de dominio compartidos 1:1 entre apps/api (PostgreSQL 18 tablas) y apps/web.
 * Fuente única de verdad para roles, estados, semáforo FEFO e iconografía clínica sin emojis.
 */

export const USER_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  FARMACEUTICO: 'farmaceutico',
  EMPLEADO: 'empleado',
  USER: 'user',
});

export const STAFF_ROLES = Object.freeze([
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.FARMACEUTICO,
  USER_ROLES.EMPLEADO,
]);

export const ORDER_STATUSES = Object.freeze([
  'Borrador',
  'Pendiente',
  'Confirmado',
  'En preparación',
  'Enviado',
  'Entregado',
  'Cancelado',
  'Devuelto',
]);

export const PAYMENT_METHODS = Object.freeze([
  'card',
  'cash',
  'transfer',
  'check',
  'credit',
]);

export const PAYMENT_STATUSES = Object.freeze([
  'pending',
  'paid',
  'failed',
  'refunded',
  'partial',
]);

export const ALERT_TYPES = Object.freeze([
  'low_stock',
  'out_of_stock',
  'expiry_soon',
  'expired',
  'reorder_point',
]);

/**
 * Claves vectoriales clínicas por categoría (reemplaza los antiguos emojis '💊').
 */
export const CATEGORY_ICON_KEYS = Object.freeze({
  analgesicos: 'capsule',
  antibioticos: 'shield-plus',
  vitaminas: 'sun-vitality',
  dermocosmetica: 'droplet',
  respiratorio: 'wind',
  digestivo: 'activity',
  cardiovascular: 'heart-pulse',
  pediatria: 'baby-care',
  primeros_auxilios: 'cross-kit',
  cuidado_personal: 'sparkles-clean',
  default: 'prescription-bottle',
});

export function isStaffRole(role) {
  return typeof role === 'string' && STAFF_ROLES.includes(role);
}

export function canDispenseRx(role) {
  return (
    role === USER_ROLES.SUPER_ADMIN ||
    role === USER_ROLES.ADMIN ||
    role === USER_ROLES.FARMACEUTICO
  );
}

export function resolveCategoryIconKey(slugOrName) {
  if (typeof slugOrName !== 'string' || !slugOrName.trim()) {
    return CATEGORY_ICON_KEYS.default;
  }
  const normalized = slugOrName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  if (CATEGORY_ICON_KEYS[normalized]) return CATEGORY_ICON_KEYS[normalized];
  if (normalized.includes('analges') || normalized.includes('dolor')) return CATEGORY_ICON_KEYS.analgesicos;
  if (normalized.includes('antibiot')) return CATEGORY_ICON_KEYS.antibioticos;
  if (normalized.includes('vitamin') || normalized.includes('suplem')) return CATEGORY_ICON_KEYS.vitaminas;
  if (normalized.includes('dermo') || normalized.includes('piel')) return CATEGORY_ICON_KEYS.dermocosmetica;
  if (normalized.includes('respir') || normalized.includes('gripe')) return CATEGORY_ICON_KEYS.respiratorio;
  if (normalized.includes('digest') || normalized.includes('gastr')) return CATEGORY_ICON_KEYS.digestivo;
  if (normalized.includes('cardio') || normalized.includes('presion')) return CATEGORY_ICON_KEYS.cardiovascular;
  if (normalized.includes('pediat') || normalized.includes('bebe')) return CATEGORY_ICON_KEYS.pediatria;
  if (normalized.includes('auxil') || normalized.includes('botiq')) return CATEGORY_ICON_KEYS.primeros_auxilios;
  return CATEGORY_ICON_KEYS.default;
}

/**
 * Calcula estado FEFO (First Expired, First Out) para trazabilidad de lotes farmacéuticos.
 * @param {string|Date|null|undefined} expiryDate
 * @param {Date} [referenceDate]
 * @returns {{ status: 'unknown'|'expired'|'critical'|'warning'|'safe', daysRemaining: number|null, label: string }}
 */
export function computeFefoStatus(expiryDate, referenceDate = new Date()) {
  if (!expiryDate) {
    return { status: 'unknown', daysRemaining: null, label: 'Sin fecha de lote' };
  }
  const parsed = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) {
    return { status: 'unknown', daysRemaining: null, label: 'Fecha inválida' };
  }
  const msPerDay = 86_400_000;
  const daysRemaining = Math.ceil((parsed.getTime() - referenceDate.getTime()) / msPerDay);

  if (daysRemaining <= 0) {
    return { status: 'expired', daysRemaining, label: 'Vencido' };
  }
  if (daysRemaining <= 30) {
    return { status: 'critical', daysRemaining, label: `Vence en ${daysRemaining}d` };
  }
  if (daysRemaining <= 90) {
    return { status: 'warning', daysRemaining, label: `Vence en ${daysRemaining}d` };
  }
  return { status: 'safe', daysRemaining, label: 'Vigente' };
}

export function formatCurrency(amount, currency = 'USD', locale = 'es-DO') {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}
