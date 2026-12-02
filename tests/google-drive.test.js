import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { normalizeGoogleDriveShareUrl } from '../js/data/googleDrive.js';

const migrationUrl = new URL('../supabase/migrations/20261202110000_google_drive_resource_links.sql', import.meta.url);

test('accepts supported HTTPS Drive and Google Workspace share links', () => {
  const links = [
    'https://drive.google.com/file/d/file_123-abc/view?usp=sharing',
    'https://drive.google.com/open?id=file_123-abc&usp=sharing',
    'https://docs.google.com/document/d/file_123-abc/edit?usp=sharing',
    'https://docs.google.com/spreadsheets/d/file_123-abc/edit',
    'https://docs.google.com/presentation/d/file_123-abc/edit',
    'https://docs.google.com/forms/d/file_123-abc/viewform',
    'https://docs.google.com/forms/d/e/file_123-abc/viewform?usp=sf_link',
  ];

  for (const link of links) assert.equal(normalizeGoogleDriveShareUrl(link), link);
});

test('rejects insecure, malformed, and non-Google document URLs', () => {
  for (const link of [
    'http://drive.google.com/file/d/file123/view',
    'https://drive.google.com.evil.example/file/d/file123/view',
    'https://drive.google.com/drive/my-drive',
    'https://docs.google.com/document/d/file123',
    'https://example.com/file/d/file123/view',
    'https://user:pass@drive.google.com/file/d/file123/view',
  ]) {
    assert.equal(normalizeGoogleDriveShareUrl(link), null, link);
  }
});

test('resource records retain legacy storage files and validate Google Drive links', async () => {
  const migration = await readFile(migrationUrl, 'utf8');
  assert.match(migration, /add column if not exists drive_url text/i);
  assert.match(migration, /alter column storage_path drop not null/i);
  assert.match(migration, /storage_path is not null and drive_url is null/i);
  assert.match(migration, /drive_url ~ '\^https:\/\/\(drive\[.\]google/i);
});
