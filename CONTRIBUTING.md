# Contributing to WebOS

Thanks for helping build WebOS! This guide covers setup, conventions and what every pull request needs.

## Setup

```bash
git clone https://github.com/yesoreyeram/webos.git
cd webos
npm ci
npx playwright install chromium   # first time only, for e2e tests
```

| Script | Purpose |
|---|---|
| `npm test` | Unit tests (Vitest) |
| `npm run e2e` | End-to-end tests (Playwright, Chromium) |
| `npm run check:docs` | Validate relative links in Markdown docs |
| `npm run prototypes:serve` | Copy ui-sdk into the prototypes and serve them at `http://localhost:4321/` |
| `npm run prototypes:render` | Re-render prototype PNGs from `docs/prototypes/src` |
| `npm run prototypes:vendor` | Copy ui-sdk's browser build from `node_modules` into `docs/prototypes/vendor/` (git-ignored) |
| `npm run prototypes:icons` | Regenerate the prototype icon sprite |

App scripts (`dev`, `build`, `preview`, `lint`, `typecheck`) are added with the application scaffold.

## Workflow

1. Create a branch from `main`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`.
2. Keep changes focused. One concern per PR.
3. Write or update tests with the change.
4. Run the checks locally (`npm test && npm run e2e && npm run check:docs`).
5. Open a PR using the template and fill in **every** section.

### Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat(files): add grid view`, `fix(vfs): restore from trash on name conflict`, `docs: update deployment guide`.

## Pull request requirements

Every PR description must include:

- **Summary:** what changed and why.
- **Screenshots** of every UI change (light and dark where relevant, and 390 px mobile when layout changes). Commit them under `docs/screenshots/<pr-topic>/` or `docs/prototypes/` and embed them.
- **Unit tests:** what's covered, the command and its result (pass counts, coverage for touched modules).
- **E2E tests:** specs added or updated, the command and its result.
- **Deployment notes:** GitHub Pages impact, new configuration (variables), migrations, rollback considerations.

## Frontend components: use ui-sdk

Every interactive frontend component is built on [ui-sdk](https://ui-sdk.dev) ([ADR-0007](docs/adr/0007-ui-sdk-component-behaviors.md)). ui-sdk handles focus, keyboard, ARIA and dismissal; we write the markup and CSS.

- **Read the docs that ship with the installed version** before using a part: `node_modules/@ui-sdk/react/docs/llms.txt` for the app, `node_modules/@ui-sdk/web/docs/llms.txt` for the prototypes, then the component's page under `docs/components/`. They match the pinned release; the website may describe a newer one.
- **App:** import ui-sdk only inside `src/ui`, and use the WebOS components it exports everywhere else. **Prototypes:** use the `ui-*` custom elements; `shared/shell.js` has helpers for buttons, tooltips, menus and window controls.
- **Style state attributes** (`[data-open]`, `[data-selected]`, `[data-pressed]`, `[data-checked]`, `[data-highlighted]`), never classes you toggle yourself. Give popup content a `display` only under `[data-open]`.
- **Name every control.** Icon-only buttons, listboxes, toolbars and groups need `aria-label` or `aria-labelledby`.
- **No hand-rolled behavior** (focus traps, roving tabindex, popup positioning) when a ui-sdk part covers it. If none does, say so in the PR.
- **Upgrades** keep the exact pin (`"0.1.0-beta.23"`, no `^`) and need green unit, e2e, axe and CSP tests.

## Code standards

- TypeScript strict mode; no `any` without justification.
- Respect layer boundaries (see [ARCHITECTURE § 3.1](docs/ARCHITECTURE.md#31-dependency-rules)). Apps only use `src/sdk`.
- Accessibility is part of "done": keyboard support, labels, focus management, contrast.
- No new third-party network requests without a security review (CSP).
- User-facing strings go through `t()`.

## Reporting bugs and security issues

- Bugs and feature requests: GitHub Issues.
- Vulnerabilities: **don't open a public issue.** Follow [SECURITY.md](SECURITY.md).
