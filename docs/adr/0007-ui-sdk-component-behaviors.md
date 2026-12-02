# ADR-0007: ui-sdk for component behavior

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The shell and the apps need about 30 interactive components: dialogs, menus, popovers, tooltips, tabs, listboxes, toolbars, toggles, switches, radios, sliders, meters, a command palette and segmented controls ([UX § 4](../UX.md#4-components-ui-kit)). Every one of them needs:

- the right ARIA roles, states and relationships;
- the WAI-ARIA keyboard pattern, with roving focus, typeahead, focus traps and focus return;
- popup placement, outside-press and Escape dismissal, and top-layer stacking;
- the WebOS look, light and dark, from our own tokens.

Writing these behaviors by hand is the largest source of accessibility bugs in a UI kit, and NFR-A11Y-01/02 make them release blockers. A styled kit (Material, Fluent, Chakra) would bring its own look and a large CSS payload, against the Focus Shell design and the bundle budgets in [ARCHITECTURE § 12](../ARCHITECTURE.md#12-performance-design).

[ui-sdk](https://ui-sdk.dev) (`@ui-sdk/*`, Apache-2.0) is a headless component library. Its framework-free core implements the behaviors. Thin bindings render them as React components (`@ui-sdk/react`) or as custom elements (`@ui-sdk/web`). It ships no styles: each part exposes `data-slot` and state attributes (`data-open`, `data-selected`, `data-pressed`, `data-checked`, `data-highlighted`, …) for our CSS to target. Its docs ship inside each package (`node_modules/@ui-sdk/*/docs/llms.txt`).

## Decision

- **Every interactive frontend component is built on ui-sdk.** We write markup and CSS; ui-sdk owns focus, keyboard, ARIA and dismissal. A hand-rolled behavior needs a note in the PR explaining which ui-sdk part was missing.
- **The app uses `@ui-sdk/react` and `@ui-sdk/core`** (React 19). `src/ui` wraps the parts it uses in WebOS components (for example `ui/Button` around `Button`, `ui/Menu` around the menu parts) that add our class names and tokens. Apps and the shell import from `src/ui`, never from `@ui-sdk/*` directly, so an upgrade touches one folder.
- **The prototypes use `@ui-sdk/web`**, the custom-element build of the same core, so prototypes and app share behaviors and the same `data-slot` styling contract. The browser build is copied from `node_modules` by `npm run prototypes:vendor`; it's never loaded from a CDN.
- **Styling targets state attributes, not classes we toggle.** For example `.nav-item[data-selected]`, `.menu[data-open]`, `.chip[data-pressed]`. Popup content sets `display` only under `[data-open]`, so closed popups stay hidden by the browser's popover rules.
- **CSP stays strict.** ui-sdk injects its small base CSS into `@layer ui-sdk`. GitHub Pages can't issue nonces, so `index.html` carries `<meta property="csp-nonce">` without a nonce. ui-sdk then uses constructed style sheets, which `style-src 'self'` allows without `'unsafe-inline'` ([SECURITY § 5](../SECURITY.md#5-content-security-policy-and-browser-hardening)).
- **Versions are pinned exactly** (`0.1.0-beta.23` today) and upgraded only through reviewed PRs.

## Consequences

- ✅ One tested implementation of each WAI-ARIA pattern. Keyboard support, focus traps and labelling come with the part instead of being re-derived per component.
- ✅ Full control of the look. The Focus Shell tokens and CSS stay ours; nothing to override or fight.
- ✅ Shared behavior and styling contract between prototypes (`@ui-sdk/web`) and app (`@ui-sdk/react`).
- ✅ Small footprint: no styles, no providers, no portals, no runtime dependencies. Components load per import.
- ⚠️ **Pre-1.0.** APIs can change between betas. The exact pin, the `src/ui` wrapper layer, the e2e and axe suites, and reading the release notes in the bundled docs keep upgrades contained.
- ⚠️ **Young project.** If it's abandoned, the wrappers in `src/ui` are the only code that changes. React Aria is the fallback with the closest model (headless, ARIA-first).
- ⚠️ Popups render in the top layer (the `popover` attribute, available in every browser NFR-COMP-01 lists in [REQUIREMENTS § 5](../REQUIREMENTS.md#5-non-functional-requirements)). ui-sdk places them with CSS anchor positioning where the browser supports it and measures in script elsewhere, so placement can differ by a pixel between engines; the cross-browser nightly e2e covers it.
