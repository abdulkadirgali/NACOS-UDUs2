import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const migrationUrl = new URL('../supabase/migrations/20261202090000_executive_council_and_21day_academy.sql', import.meta.url);
const appUrl = new URL('../js/app.js', import.meta.url);

test('migration seeds the 16 council offices in rank order and is safe to rerun', async () => {
  const migration = await readFile(migrationUrl, 'utf8');
  const seed = migration.match(/insert into public\.executive_positions[\s\S]*?\nvalues([\s\S]*?)\non conflict/i)?.[1];
  assert.ok(seed, 'expected an idempotent executive-position seed');

  const offices = [...seed.matchAll(/^\s*\('([^']+)', '([^']+)', (\d+), (\d+), (true|false), (true|false), (true|false)\)(?:,)?\s*$/gm)]
    .map(([, title, duties, rank, displayOrder, homepage, invite, appoint]) => ({
      title,
      duties,
      rank: Number(rank),
      displayOrder: Number(displayOrder),
      homepage,
      invite,
      appoint,
    }));

  assert.equal(offices.length, 16);
  assert.deepEqual(offices.map((office) => office.title), [
    'President',
    'Vice President',
    'Secretary General',
    'Assistant Secretary General',
    'Financial Secretary',
    'Treasurer',
    'Auditor General',
    'Public Relations Officer I (P.R.O. I)',
    'Public Relations Officer II (P.R.O. II)',
    'Director of Software / Technical Director',
    'Director of Academic Affairs / Research & Innovation',
    'Director of Welfare',
    'Social Director I',
    'Social Director II',
    'Director of Sports',
    'Special Adviser to the President',
  ]);
  assert.deepEqual(offices.map((office) => office.rank), Array.from({ length: 16 }, (_, index) => index + 1));
  assert.deepEqual(offices.map((office) => office.displayOrder), offices.map((office) => office.rank));
  assert.ok(offices.every((office) => office.duties.length >= 20));
  assert.match(migration, /on conflict \(lower\(trim\(title\)\)\) where is_active\s+do update/i);
});

test('council Academy grants use existing permission keys and require an active office holder', async () => {
  const migration = await readFile(migrationUrl, 'utf8');
  assert.match(migration, /'academy\.courses\.manage'/);
  assert.match(migration, /'academy\.enrollments\.review'/);
  assert.match(migration, /profile\.account_status = 'active'/);
  assert.match(migration, /profile\.account_status = 'active'[\s\S]*?public\.has_executive_capability\(requested_permission\)/);
  assert.match(migration, /ep\.title in \([\s\S]*?'Director of Software \/ Technical Director'[\s\S]*?'Director of Academic Affairs \/ Research & Innovation'/);
  assert.match(migration, /sum\(\(module_data->>'estimatedMinutes'\)::integer\)[\s\S]*?not between 1260 and 1800/);
  assert.doesNotMatch(migration, /\b(?:create|drop)\s+policy\b/i);
});

test('public directory and admin assignment queries sort by ascending rank and include duties', async () => {
  const [migration, app] = await Promise.all([
    readFile(migrationUrl, 'utf8'),
    readFile(appUrl, 'utf8'),
  ]);
  assert.match(migration, /select id, title, holder_full_name, photo_path, display_order, duties, rank_order/i);
  assert.equal((app.match(/\.order\('rank_order', \{ ascending: true \}\)/g) || []).length, 2);
  assert.match(app, /executive\.duties/);
  assert.match(app, /position\?\.duties/);
});
