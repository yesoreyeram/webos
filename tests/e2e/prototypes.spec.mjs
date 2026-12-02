import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { extractMermaidBlocks, listMarkdownFiles } from '../../scripts/lib/docs.mjs';

const require = createRequire(import.meta.url);
const screens = JSON.parse(readFileSync(new URL('../../docs/prototypes/src/screens.json', import.meta.url), 'utf8'));

function trackErrors(page) {
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('requestfailed', (req) => errors.push(`Request failed: ${req.url()}`));
  return errors;
}

/** Popup content or backdrops that are closed but still rendered. Runs in the page. */
function visibleClosedPopups() {
  return [...document.querySelectorAll('[data-slot$="-content"], [data-slot$="-backdrop"]')]
    .filter((el) => !el.hasAttribute('data-open') && el.checkVisibility())
    .map((el) => `${el.dataset.slot}.${el.className}`);
}

test.describe('prototype gallery', () => {
  test('lists every screen with a loaded image and a link to its interactive version', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/index.html');
    await page.waitForFunction(() => window.__galleryReady === true);

    const figures = page.locator('figure');
    await expect(figures).toHaveCount(screens.length);
    for (const [i, s] of screens.entries()) {
      const fig = figures.nth(i);
      await expect(fig.locator('b')).toHaveText(s.title);
      await expect(fig.getByRole('link', { name: 'Open interactive' })).toHaveAttribute('href', `src/${s.file}${s.query || ''}`);
      const img = fig.locator('img');
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth)).toBe(1440);
    }
    expect(errors).toEqual([]);
  });
});

test.describe('prototype screens', () => {
  for (const s of screens) {
    test(`${s.id} renders cleanly and passes accessibility checks`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(`/src/${s.file}${s.query || ''}`);
      await page.waitForFunction(() => window.__protoReady === true);

      // All icon, tile and window-control placeholders were hydrated and every image decoded.
      await expect(page.locator('i[data-icon], i[data-tile], i[data-win-controls]')).toHaveCount(0);
      const broken = await page.$$eval('img', (imgs) => imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
      expect(broken).toEqual([]);

      // The 1440×900 canvas never overflows horizontally.
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(1440);

      // Every interactive control is a ui-sdk element, and each one is defined (upgraded).
      const tags = await page.evaluate(() => [...new Set([...document.querySelectorAll('*')].map((el) => el.localName))]);
      const uiTags = tags.filter((t) => t.startsWith('ui-'));
      expect(uiTags.length).toBeGreaterThan(0);
      expect(await page.evaluate((list) => list.filter((t) => !customElements.get(t)), uiTags)).toEqual([]);

      // Closed popups (menus, tooltips, dialogs, popovers) take up no space on screen.
      expect(await page.evaluate(visibleClosedPopups)).toEqual([]);

      if (s.query?.includes('theme=dark')) {
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      }

      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 5).join(', ')}`);
      expect(serious).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('ui-sdk behavior in the prototypes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/src/04-desktop-empty.html');
    await page.waitForFunction(() => window.__protoReady === true);
  });

  test('Ctrl+K opens the command palette; Escape clears the query, then closes and returns focus', async ({ page }) => {
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    const search = page.getByRole('button', { name: /Search apps, files, and actions/ });
    await expect(palette).toBeHidden();
    await expect(search).toHaveAttribute('aria-keyshortcuts', /K/);

    await search.focus();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(palette).toBeVisible();
    const query = page.getByRole('combobox', { name: 'Search apps, files and actions' });
    await expect(query).toBeFocused();
    await expect(query).toHaveValue('q4 plan');
    await expect(palette.getByRole('option')).toHaveCount(6);

    await page.keyboard.press('Escape');
    await expect(query).toHaveValue('');
    await expect(palette).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
    await expect(search).toBeFocused();
  });

  test('Ctrl+Space opens the launcher', async ({ page }) => {
    const launcher = page.getByRole('dialog', { name: 'All apps' });
    await page.keyboard.press('Control+Space');
    await expect(launcher).toBeVisible();
    await expect(launcher.getByRole('textbox', { name: 'Search apps, files and settings' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(launcher).toBeHidden();
  });

  test('the profile menu works from the keyboard', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'Work', exact: true });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: /Switch profile/ })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: /Lock/ })).toBeFocused();
    await expect(menu.getByRole('menuitem', { name: /Lock/ })).toHaveAttribute('aria-keyshortcuts', /L/);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('dock tooltips name each app and its shortcut', async ({ page }) => {
    await page.getByRole('button', { name: 'Text Editor' }).hover();
    const tip = page.getByRole('tooltip').filter({ hasText: 'Text Editor' });
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Alt+2');
  });
});

test.describe('ui-sdk under the app Content Security Policy', () => {
  // The policy planned for index.html (SECURITY § 5) without the optional Google origins: no 'unsafe-inline'.
  const CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

  // No inline style attributes or scripts here: the policy would block them, and the test is about ui-sdk.
  const html = (nonceMeta) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
${nonceMeta ? '<meta property="csp-nonce">' : ''}
<title>CSP check</title>
<script type="module" src="/vendor/ui-sdk/web.js"></script>
</head><body><main>
<ui-dialog><ui-dialog-trigger><button>Open dialog</button></ui-dialog-trigger><ui-dialog-backdrop hidden></ui-dialog-backdrop>
  <ui-dialog-content hidden><ui-dialog-title>Share</ui-dialog-title><ui-dialog-close><button>Close</button></ui-dialog-close></ui-dialog-content></ui-dialog>
<ui-menu><ui-menu-trigger><button>Profile</button></ui-menu-trigger>
  <ui-menu-content hidden><ui-menu-item value="lock" shortcut="ctrl+alt+l">Lock <ui-menu-shortcut></ui-menu-shortcut></ui-menu-item></ui-menu-content></ui-menu>
<ui-tooltip><ui-tooltip-trigger><button>Help</button></ui-tooltip-trigger><ui-tooltip-content hidden>Get help</ui-tooltip-content></ui-tooltip>
<ui-segmented-control aria-label="View" default-value="month"><ui-segmented-control-indicator></ui-segmented-control-indicator>
  <ui-segmented-control-item value="month">Month</ui-segmented-control-item><ui-segmented-control-item value="week">Week</ui-segmented-control-item></ui-segmented-control>
<ui-slider default-value="40" aria-label="Volume"><ui-slider-control><ui-slider-track><ui-slider-indicator></ui-slider-indicator><ui-slider-thumb aria-label="Volume"></ui-slider-thumb></ui-slider-track></ui-slider-control></ui-slider>
<label>Wi-Fi <ui-switch default-checked><ui-switch-thumb></ui-switch-thumb></ui-switch></label>
</main></body></html>`;

  async function load(page, nonceMeta) {
    const errors = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (err) => errors.push(err.message));
    await page.addInitScript(() => {
      window.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`));
    });
    await page.route('**/csp-check.html', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html(nonceMeta) }));
    await page.goto('/csp-check.html');
    await page.waitForFunction(() => ['ui-dialog', 'ui-menu', 'ui-tooltip', 'ui-segmented-control', 'ui-slider', 'ui-switch'].every((t) => customElements.get(t)));
    return errors;
  }

  test('loads, styles and runs with <meta property="csp-nonce"> and no unsafe-inline', async ({ page }) => {
    const errors = await load(page, true);

    // ui-sdk's base CSS arrives as constructed style sheets in @layer ui-sdk, not as <style> tags.
    const css = await page.evaluate(() => ({
      styleTags: document.querySelectorAll('style').length,
      layered: document.adoptedStyleSheets.some((sheet) => [...sheet.cssRules].some((r) => r.cssText.startsWith('@layer ui-sdk'))),
    }));
    expect(css).toEqual({ styleTags: 0, layered: true });
    expect(await page.evaluate(visibleClosedPopups)).toEqual([]);

    await page.getByRole('button', { name: 'Open dialog' }).click();
    await expect(page.getByRole('dialog', { name: 'Share' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Share' })).toBeHidden();

    await page.getByRole('button', { name: 'Profile' }).click();
    await expect(page.getByRole('menuitem', { name: /Lock/ })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('radio', { name: 'Week' }).click();
    await expect(page.getByRole('radio', { name: 'Week' })).toBeChecked();
    // The bare switch has no size without WebOS styles, so press its label like a user would.
    await page.getByText('Wi-Fi').click();
    await expect(page.getByRole('switch', { name: 'Wi-Fi' })).not.toBeChecked();

    expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('without the meta tag the same policy blocks ui-sdk styles (so the check above is meaningful)', async ({ page }) => {
    await load(page, false);
    await expect.poll(() => page.evaluate(() => window.__cspViolations.length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__cspViolations.every((v) => v.startsWith('style-src')))).toBe(true);
  });
});

test.describe('architecture diagrams', () => {
  const root = new URL('../..', import.meta.url).pathname;
  const blocks = listMarkdownFiles(root).flatMap((file) =>
    extractMermaidBlocks(readFileSync(file, 'utf8')).map((b) => ({ ...b, file: file.slice(root.length) })),
  );

  test('documentation contains Mermaid diagrams', () => {
    expect(blocks.length).toBeGreaterThanOrEqual(8);
  });

  test('every Mermaid diagram parses', async ({ page }) => {
    await page.goto('about:blank');
    await page.addScriptTag({ path: require.resolve('mermaid/dist/mermaid.min.js') });
    const failures = await page.evaluate(async (items) => {
      window.mermaid.initialize({ startOnLoad: false });
      const out = [];
      for (const { code, file, line } of items) {
        try {
          await window.mermaid.parse(code);
        } catch (err) {
          out.push(`${file}:${line} ${String(err.message || err).split('\n')[0]}`);
        }
      }
      return out;
    }, blocks);
    expect(failures).toEqual([]);
  });
});
