import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PORTAL_FEATURES } from '../js/data/portal.js';

const appUrl = new URL('../js/app.js', import.meta.url);
const migrationUrl = new URL('../supabase/migrations/20261202100000_delegated_admin_tool_access.sql', import.meta.url);

test('admin tool access is grouped and only delegates implemented capabilities', () => {
  const toolAccess = PORTAL_FEATURES.find((feature) => feature.slug === 'roles-permissions');
  assert.equal(toolAccess.status, 'available');
  assert.equal(toolAccess.group, 'People & Access');

  const permissions = PORTAL_FEATURES.filter((feature) => feature.permission).map((feature) => feature.permission);
  assert.deepEqual(permissions, [
    'academy.enrollments.review',
    'academy.courses.manage',
    'invite_academy_learners',
    'students.promote',
    'appoint_class_reps',
    'manage_homepage',
  ]);
});

test('Academy application is a single action using saved applicant details', async () => {
  const app = await readFile(appUrl, 'utf8');
  const form = app.match(/function academyApplicationForm\(session\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(form, 'expected a profile-backed application form');
  assert.match(form, /name="fullName" value=/);
  assert.match(form, /name="statement" value=/);
  assert.match(form, />Apply now<\/button>/);
  assert.doesNotMatch(form, /<textarea|<select/);
});

test('delegated access is server-authorized and grant/revoke changes are audited', async () => {
  const migration = await readFile(migrationUrl, 'utf8');
  assert.match(migration, /delegation\.permission = requested_capability/);
  assert.match(migration, /delegation\.expires_at is null or delegation\.expires_at > now\(\)/);
  assert.match(migration, /and target\.account_status = 'active'/);
  assert.match(migration, /'500', 'Not applicable'\s*\)/);
  assert.match(migration, /admin\.tool_access_granted/);
  assert.match(migration, /admin\.tool_access_removed/);
  assert.match(migration, /after insert or delete on public\.role_delegations/);
});
