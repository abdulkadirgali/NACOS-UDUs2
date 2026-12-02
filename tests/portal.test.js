import assert from 'node:assert/strict';
import test from 'node:test';
import { isPortalFeatureVisible, PORTAL_FEATURES, PORTAL_ROLES } from '../js/data/portal.js';

test('core learning and Super Admin workflows are available in the portal menu', () => {
  const activeSlugs = new Set(PORTAL_FEATURES.filter((feature) => feature.status === 'available').map((feature) => feature.slug));
  for (const slug of [
    'academy',
    'academy-admin',
    'academy-course-builder',
    'student-provisioning',
    'student-promotions',
    'user-management',
    'executive-positions',
    'class-representatives',
    'class-groups',
    'academy-invitations',
    'content-management',
    'audit-logs',
    'portal-menu-settings',
  ]) {
    assert.ok(activeSlugs.has(slug), `${slug} should be available`);
  }
  assert.equal(PORTAL_FEATURES.find((feature) => feature.slug === 'audit-logs').status, 'available');
  assert.ok(PORTAL_ROLES.includes('Super Admin'));
});

test('class attendance and polls are not offered as portal services', () => {
  const slugs = new Set(PORTAL_FEATURES.map((feature) => feature.slug));
  assert.ok(!slugs.has('attendance'));
  assert.ok(!slugs.has('polls'));
});

test('unfinished portal menus are hidden by default and Super Admin visibility overrides are respected', () => {
  const active = PORTAL_FEATURES.find((feature) => feature.slug === 'academy');
  const unfinished = PORTAL_FEATURES.find((feature) => feature.slug === 'resources');
  assert.equal(isPortalFeatureVisible(active), true);
  assert.equal(isPortalFeatureVisible(unfinished), false);
  assert.equal(isPortalFeatureVisible(unfinished, new Map([['resources', true]])), true);
  assert.equal(isPortalFeatureVisible(active, new Map([['academy', false]])), false);
});
