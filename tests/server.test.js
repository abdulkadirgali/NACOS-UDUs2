import assert from 'node:assert/strict';
import test from 'node:test';
import { createStaticServer } from '../server.mjs';

test('static server serves app assets without exposing project files', async (context) => {
  const server = createStaticServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const [home, appScript, logo, pdfModule, privateConfig, databaseSchema, escapedPath] = await Promise.all([
    fetch(baseUrl),
    fetch(`${baseUrl}/js/app.js`),
    fetch(`${baseUrl}/public/nacos-logo.png`),
    fetch(`${baseUrl}/public/vendor/pdfjs/pdf.min.mjs`, { method: 'HEAD' }),
    fetch(`${baseUrl}/.env.local`),
    fetch(`${baseUrl}/supabase_schema.sql`),
    fetch(`${baseUrl}/js/../.env.local`),
  ]);

  assert.equal(home.status, 200);
  assert.match(await home.text(), /NACOS UDUS Digital Campus/);
  assert.equal(appScript.status, 200);
  assert.equal(logo.status, 200);
  assert.match(logo.headers.get('content-type'), /image\/png/);
  assert.equal(pdfModule.status, 200);
  assert.match(pdfModule.headers.get('content-type'), /javascript/);
  assert.equal(privateConfig.status, 404);
  assert.equal(databaseSchema.status, 404);
  assert.equal(escapedPath.status, 404);
});
