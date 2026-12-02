import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { serveStatic } from '../../scripts/serve-static.mjs';
import { VENDOR_FILES, packageDir, vendorUiSdk } from '../../scripts/vendor-ui-sdk.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkgJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));

/** Builds a fake @ui-sdk/web package with the layout of the real one. */
function fakePackage(dir, { version = '9.9.9-test', omit } = {}) {
  mkdirSync(join(dir, 'browser', 'web', 'chunks'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@ui-sdk/web', version }));
  if (omit !== 'web.js') writeFileSync(join(dir, 'browser', 'web.js'), '// loader');
  writeFileSync(join(dir, 'browser', 'web', 'dialog.js'), '// dialog');
  writeFileSync(join(dir, 'browser', 'web', 'chunks', 'a.js'), '// chunk');
  if (omit !== 'LICENSE') writeFileSync(join(dir, 'LICENSE'), 'Apache License 2.0');
  if (omit === 'web') rmSync(join(dir, 'browser', 'web'), { recursive: true });
  return dir;
}

describe('vendorUiSdk', () => {
  let tmp;
  beforeEach(() => (tmp = mkdtempSync(join(tmpdir(), 'webos-vendor-'))));
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  it('copies the loader, the component modules and the license, and records the version', () => {
    const pkg = fakePackage(join(tmp, 'pkg'));
    const dest = join(tmp, 'out');
    expect(vendorUiSdk(dest, pkg)).toBe('9.9.9-test');
    expect(readdirSync(dest).sort()).toEqual([...VENDOR_FILES, 'VERSION'].sort());
    expect(readFileSync(join(dest, 'web.js'), 'utf8')).toBe('// loader');
    expect(readFileSync(join(dest, 'web', 'dialog.js'), 'utf8')).toBe('// dialog');
    expect(readFileSync(join(dest, 'web', 'chunks', 'a.js'), 'utf8')).toBe('// chunk');
    expect(readFileSync(join(dest, 'LICENSE'), 'utf8')).toBe('Apache License 2.0');
    expect(readFileSync(join(dest, 'VERSION'), 'utf8')).toBe('@ui-sdk/web@9.9.9-test\n');
  });

  it('replaces an earlier copy instead of merging into it', () => {
    const dest = join(tmp, 'out');
    mkdirSync(join(dest, 'web'), { recursive: true });
    writeFileSync(join(dest, 'web', 'stale.js'), '// from an older version');
    vendorUiSdk(dest, fakePackage(join(tmp, 'pkg')));
    expect(existsSync(join(dest, 'web', 'stale.js'))).toBe(false);
  });

  it.each(['web.js', 'web', 'LICENSE'])('fails without touching the destination when %s is missing', (missing) => {
    const dest = join(tmp, 'out');
    mkdirSync(dest);
    writeFileSync(join(dest, 'keep.txt'), 'previous copy');
    expect(() => vendorUiSdk(dest, fakePackage(join(tmp, 'pkg'), { omit: missing }))).toThrow(`has no ${missing}`);
    expect(readFileSync(join(dest, 'keep.txt'), 'utf8')).toBe('previous copy');
  });

  it('resolves the installed package, which carries the browser build the prototypes load', () => {
    const dir = packageDir();
    const installed = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    expect(installed.name).toBe('@ui-sdk/web');
    expect(installed.license).toBe('Apache-2.0');
    for (const file of ['browser/web.js', 'browser/web/dialog.js', 'LICENSE', 'docs/llms.txt']) {
      expect(existsSync(join(dir, file)), file).toBe(true);
    }
  });
});

describe('ui-sdk dependency', () => {
  const deps = { ...pkgJson.dependencies, ...pkgJson.devDependencies };
  const uiSdk = Object.keys(deps).filter((name) => name.startsWith('@ui-sdk/'));

  it('pins every @ui-sdk package to one exact version', () => {
    expect(uiSdk.sort()).toEqual(['@ui-sdk/core', '@ui-sdk/web']);
    for (const name of uiSdk) expect(deps[name], name).toMatch(/^\d+\.\d+\.\d+(-[\w.]+)?$/);
    expect(new Set(uiSdk.map((name) => deps[name])).size).toBe(1);
  });

  it('matches the lockfile and the installed copy', () => {
    for (const name of uiSdk) {
      expect(lock.packages[`node_modules/${name}`].version, name).toBe(deps[name]);
    }
    const installed = JSON.parse(readFileSync(join(packageDir(), 'package.json'), 'utf8'));
    expect(installed.version).toBe(deps['@ui-sdk/web']);
  });

  it('defines every ui-* element the prototypes use', () => {
    const modules = readdirSync(join(packageDir(), 'browser', 'web'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => f.slice(0, -3));
    const srcDir = join(root, 'docs', 'prototypes', 'src');
    const files = readdirSync(srcDir).filter((f) => f.endsWith('.html')).map((f) => join(srcDir, f));
    files.push(join(srcDir, 'shared', 'shell.js'));
    const tags = new Set(files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<(ui-[a-z-]+)/g)].map((m) => m[1])));
    expect(tags.size).toBeGreaterThan(40);
    // ui-sdk names each part after its component: <ui-toolbar-button> comes from toolbar.js.
    const unknown = [...tags].filter((tag) => !modules.some((m) => tag === `ui-${m}` || tag.startsWith(`ui-${m}-`)));
    expect(unknown).toEqual([]);
  });

  it('is never loaded from a CDN by the prototypes', () => {
    const srcDir = join(root, 'docs', 'prototypes', 'src');
    const files = readdirSync(srcDir).filter((f) => f.endsWith('.html')).map((f) => join(srcDir, f));
    files.push(join(srcDir, 'shared', 'shell.js'), join(root, 'docs', 'prototypes', 'index.html'));
    const remote = files.filter((f) => /<script[^>]+src=["']https?:|import\s*\(?\s*["']https?:/i.test(readFileSync(f, 'utf8')));
    expect(remote).toEqual([]);
  });
});

describe('serveStatic', () => {
  let tmp;
  let server;
  let port;

  const get = (path) =>
    new Promise((resolve, reject) => {
      // Raw request so paths like /../ reach the server unnormalized.
      const req = request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      });
      req.on('error', reject);
      req.end();
    });

  beforeAll(async () => {
    tmp = mkdtempSync(join(tmpdir(), 'webos-serve-'));
    mkdirSync(join(tmp, 'site', 'sub'), { recursive: true });
    writeFileSync(join(tmp, 'site', 'index.html'), '<h1>home</h1>');
    writeFileSync(join(tmp, 'site', 'app.js'), 'export {}');
    writeFileSync(join(tmp, 'site', 'sub', 'index.html'), '<h1>sub</h1>');
    writeFileSync(join(tmp, 'secret.txt'), 'outside the root');
    server = await serveStatic(join(tmp, 'site'), 0);
    port = server.address().port;
  });
  afterAll(() => {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  });

  it('serves module scripts with a JavaScript type and nosniff', async () => {
    const res = await get('/app.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/javascript; charset=utf-8');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body).toBe('export {}');
  });

  it('serves index.html for a directory', async () => {
    expect((await get('/')).body).toBe('<h1>home</h1>');
    expect((await get('/sub/')).body).toBe('<h1>sub</h1>');
  });

  it('returns 404 for a missing file', async () => {
    expect((await get('/nope.js')).status).toBe(404);
  });

  it('refuses paths outside the root', async () => {
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/sub/..%2f..%2fsecret.txt']) {
      const res = await get(path);
      expect(res.status, path).not.toBe(200);
      expect(res.body, path).not.toContain('outside the root');
    }
  });

  it('answers 400 to a malformed URL and keeps serving', async () => {
    expect((await get('/%E0%A4%A')).status).toBe(400);
    expect((await get('/app.js')).status).toBe(200);
  });
});
