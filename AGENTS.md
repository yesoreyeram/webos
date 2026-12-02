# Notes for coding agents

Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers setup, scripts, and what every pull request needs (screenshots, unit and e2e results, deployment notes).

## ui-sdk

All frontend components are built on [ui-sdk](https://ui-sdk.dev) ([ADR-0007](docs/adr/0007-ui-sdk-component-behaviors.md)).

Before using ui-sdk, follow the ui-sdk skill if it's installed, and read the docs that ship with the installed version:

- **App (React):** `node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading, and read `rendering.md` next to it.
- **Prototypes (custom elements):** `node_modules/@ui-sdk/web/docs/llms.txt`, then `docs/components/<name>.md`.

Rules that matter most here:

- Import `@ui-sdk/*` only inside `src/ui`; everything else uses the WebOS components from `src/ui`.
- Style `data-slot` and state attributes (`[data-open]`, `[data-selected]`, …). Set `display` on popup content only under `[data-open]`.
- Keep the CSP strict: no `'unsafe-inline'`. ui-sdk picks up `<meta property="csp-nonce">` and uses constructed style sheets.
- Run `npm test`, `npm run e2e` and `npm run check:docs` before pushing.
