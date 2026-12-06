'use strict';

// Entrada CommonJS espejo para apps/api (Node Express)
const USER_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  FARMACEUTICO: 'farmaceutico',
  EMPLEADO: 'empleado',
  USER: 'user',
});

const STAFF_ROLES = Object.freeze([
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.FARMACEUTICO,
  USER_ROLES.EMPLEADO,
]);

const ORDER_STATUSES = Object.freeze([
  'Borrador',
  'Pendiente',
  'Confirmado',
  'En preparación',
  'Enviado',
  'Entregado',
  'Cancelado',
  'Devuelto',
]);

const PAYMENT_METHODS = Object.freeze(['card', 'cash', 'transfer', 'check', 'credit']);
const PAYMENT_STATUSES = Object.freeze(['pending', 'paid', 'failed', 'refunded', 'partial']);
const ALERT_TYPES = Object.freeze([
  'low_stock',
  'out_of_stock',
  'expiry_soon',
  'expired',
  'reorder_point',
]);

const CATEGORY_ICON_KEYS = Object.freeze({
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

function isStaffRole(role) {
  return typeof role === 'string' && STAFF_ROLES.includes(role);
}

function canDispenseRx(role) {
  return (
    role === USER_ROLES.SUPER_ADMIN ||
    role === USER_ROLES.ADMIN ||
    role === USER_ROLES.FARMACEUTICO
  );
}

function computeFefoStatus(expiryDate, referenceDate = new Date()) {
  if (!expiryDate) return { status: 'unknown', daysRemaining: null, label: 'Sin fecha de lote' };
  const parsed = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) {
    return { status: 'unknown', daysRemaining: null, label: 'Fecha inválida' };
  }
  const daysRemaining = Math.ceil((parsed.getTime() - referenceDate.getTime()) / 86_400_000);
  if (daysRemaining <= 0) return { status: 'expired', daysRemaining, label: 'Vencido' };
  if (daysRemaining <= 30) return { status: 'critical', daysRemaining, label: `Vence en ${daysRemaining}d` };
  if (daysRemaining <= 90) return { status: 'warning', daysRemaining, label: `Vence en ${daysRemaining}d` };
  return { status: 'safe', daysRemaining, label: 'Vigente' };
}

module.exports = {
  USER_ROLES,
  STAFF_ROLES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  ALERT_TYPES,
  CATEGORY_ICON_KEYS,
  isStaffRole,
  canDispenseRx,
  computeFefoStatus,
};
