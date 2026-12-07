import test from 'node:test';
import assert from 'node:assert/strict';
import {
  USER_ROLES,
  ORDER_STATUSES,
  isStaffRole,
  canDispenseRx,
  computeFefoStatus,
  resolveCategoryIconKey,
  generateClinicalCatalog,
  getCatalogStats,
  CLINICAL_CATEGORIES,
  DOSAGE_FORMS,
} from './index.mjs';

test('roles de personal y dispensación Rx respetan jerarquía clínica', () => {
  assert.equal(isStaffRole(USER_ROLES.SUPER_ADMIN), true);
  assert.equal(isStaffRole(USER_ROLES.FARMACEUTICO), true);
  assert.equal(isStaffRole(USER_ROLES.EMPLEADO), true);
  assert.equal(isStaffRole(USER_ROLES.USER), false);

  assert.equal(canDispenseRx(USER_ROLES.FARMACEUTICO), true);
  assert.equal(canDispenseRx(USER_ROLES.EMPLEADO), false);
  assert.equal(canDispenseRx(USER_ROLES.USER), false);
});

test('semáforo FEFO clasifica vencido, crítico (<=30d), alerta (<=90d) y vigente', () => {
  const ref = new Date('2026-06-01T00:00:00Z');
  assert.equal(computeFefoStatus('2026-05-01T00:00:00Z', ref).status, 'expired');
  assert.equal(computeFefoStatus('2026-06-20T00:00:00Z', ref).status, 'critical');
  assert.equal(computeFefoStatus('2026-08-15T00:00:00Z', ref).status, 'warning');
  assert.equal(computeFefoStatus('2027-01-01T00:00:00Z', ref).status, 'safe');
  assert.equal(computeFefoStatus(null, ref).status, 'unknown');
});

test('categorías resuelven claves vectoriales clínicas (cero emojis)', () => {
  assert.equal(resolveCategoryIconKey('Analgésicos'), 'capsule');
  assert.equal(resolveCategoryIconKey('Antibióticos'), 'shield-plus');
  assert.equal(resolveCategoryIconKey('Dermocosmética'), 'droplet');
  assert.equal(resolveCategoryIconKey('Desconocida'), 'prescription-bottle');
  assert.equal(ORDER_STATUSES.includes('Entregado'), true);
});

test('catálogo clínico completo genera >= 1,000 SKUs únicos con múltiples formas farmacéuticas por DCI', () => {
  const catalog = generateClinicalCatalog();
  const stats = getCatalogStats(catalog);
  assert.ok(catalog.length >= 1000, `Esperaba >= 1000 SKUs y obtuvo ${catalog.length}`);
  assert.equal(CLINICAL_CATEGORIES.length, 13); // Todos + 12 categorías
  assert.ok(DOSAGE_FORMS.length >= 10);
  assert.ok(stats.totalDcis >= 200, `Esperaba >= 200 DCIs y obtuvo ${stats.totalDcis}`);

  const skus = new Set(catalog.map(p => p.sku));
  assert.equal(skus.size, catalog.length, 'Todos los SKUs deben ser únicos');

  const amox = catalog.filter(p => p.dciId === 'amoxicilina');
  const amoxForms = new Set(amox.map(p => p.dosageForm));
  assert.ok(amoxForms.has('Cápsulas'));
  assert.ok(amoxForms.has('Jarabe / Líquido'));
  assert.ok(amoxForms.has('Inyectable'));
});
