import test from 'node:test';
import assert from 'node:assert/strict';
import {
  USER_ROLES,
  ORDER_STATUSES,
  isStaffRole,
  canDispenseRx,
  computeFefoStatus,
  resolveCategoryIconKey,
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
