// Copies the self-hosted browser build of ui-sdk (https://ui-sdk.dev) into the
// prototypes, so they load it from the same origin with no CDN and no build step.
// The version comes from package-lock.json; the output folder is git-ignored.
// Usage: node scripts/vendor-ui-sdk.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
export const VENDOR_DIR = join(repoRoot, 'docs', 'prototypes', 'vendor', 'ui-sdk');

/** Files the prototypes need from the package: the lazy loader, its component modules, and the license. */
export const VENDOR_FILES = ['web.js', 'web', 'LICENSE'];

export function packageDir() {
  const require = createRequire(import.meta.url);
  return dirname(require.resolve('@ui-sdk/web/package.json'));
}

export function vendorUiSdk(dest = VENDOR_DIR, pkgDir = packageDir()) {
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  const browser = join(pkgDir, 'browser');
  const sources = { 'web.js': join(browser, 'web.js'), web: join(browser, 'web'), LICENSE: join(pkgDir, 'LICENSE') };
  for (const [name, path] of Object.entries(sources)) {
    if (!existsSync(path)) throw new Error(`@ui-sdk/web ${pkg.version} has no ${name} at ${path}`);
  }
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const name of VENDOR_FILES) cpSync(sources[name], join(dest, name), { recursive: true });
  writeFileSync(join(dest, 'VERSION'), `${pkg.name}@${pkg.version}\n`);
  return pkg.version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = vendorUiSdk();
  console.log(`✓ ui-sdk ${version} copied to ${VENDOR_DIR.slice(repoRoot.length + 1)}`);
}
