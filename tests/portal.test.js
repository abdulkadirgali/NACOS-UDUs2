import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAdmissionNumber } from '../js/data/admission.js';
import { createQuestionDrafts } from '../js/data/pdfQuestions.js';
import { isPortalFeatureVisible, PORTAL_FEATURES, PORTAL_ROLES } from '../js/data/portal.js';

test('core learning and Super Admin workflows are available in the portal menu', () => {
  const activeSlugs = new Set(PORTAL_FEATURES.filter((feature) => feature.status === 'available').map((feature) => feature.slug));
  for (const slug of [
    'academy',
    'resources',
    'cbt',
    'notifications',
    'forum',
    'leaderboard',
    'competitions',
    'calendar',
    'careers',
    'timetable',
    'academic-forecast',
    'membership',
    'lost-found',
    'complaints',
    'marketplace',
    'archive',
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

test('unimplemented portal menus remain hidden and Super Admin visibility overrides are respected', () => {
  const active = PORTAL_FEATURES.find((feature) => feature.slug === 'academy');
  const unfinished = PORTAL_FEATURES.find((feature) => feature.slug === 'certificates');
  assert.equal(isPortalFeatureVisible(active), true);
  assert.equal(isPortalFeatureVisible(unfinished), false);
  assert.equal(isPortalFeatureVisible(unfinished, new Map([['certificates', true]])), true);
  assert.equal(isPortalFeatureVisible(active, new Map([['academy', false]])), false);
});

test('admission numbers must contain a supported department code and derive matching identity details', () => {
  assert.deepEqual(parseAdmissionNumber('2512106001'), {
    admissionNumber: '2512106001',
    department: 'Software Engineering',
    entryYear: 2025,
  });
  assert.equal(parseAdmissionNumber('2512345001'), null);
  assert.equal(parseAdmissionNumber('251210600'), null);
});

test('PDF question drafts have four choices and retain the correct answer index for review', () => {
  const drafts = createQuestionDrafts(
    'Database systems organize structured records and support reliable retrieval. ' +
    'Network protocols coordinate communication between computers and devices. ' +
    'Software testing identifies defects before applications are released.',
  );
  assert.ok(drafts.length > 0);
  for (const draft of drafts) {
    assert.equal(draft.options.length, 4);
    assert.ok(draft.correctOption >= 0 && draft.correctOption < 4);
    assert.equal(draft.options[draft.correctOption].length > 0, true);
    assert.ok(draft.sourceExcerpt.length > 0);
  }
});
