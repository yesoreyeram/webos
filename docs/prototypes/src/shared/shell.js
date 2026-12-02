/*
 * Shared helpers for WebOS prototypes: icons, app tiles and the shell chrome
 * (top bar, dock, control center, command palette, launcher, window controls).
 *
 * Every interactive part is a ui-sdk web component (https://ui-sdk.dev): ui-sdk
 * supplies behavior, focus and ARIA; proto.css supplies the look. The browser
 * build is self-hosted from ../../vendor/ui-sdk, copied from node_modules by
 * `npm run prototypes:vendor`, and defines each <ui-*> tag the first time it
 * appears on the page.
 */
(function () {
  const params = new URLSearchParams(location.search);
  if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

  const loader = document.createElement('script');
  loader.type = 'module';
  loader.src = new URL('../../vendor/ui-sdk/web.js', document.currentScript.src).href;
  loader.onerror = () => console.error('ui-sdk is missing: run `npm run prototypes:vendor` first.');
  document.head.append(loader);

  const APPS = {
    files: { name: 'Files', icon: 'folder', g: ['#60a5fa', '#2563eb'] },
    editor: { name: 'Text Editor', icon: 'notebook-pen', g: ['#a78bfa', '#6d28d9'] },
    terminal: { name: 'Terminal', icon: 'square-terminal', g: ['#475569', '#0f172a'] },
    calendar: { name: 'Calendar', icon: 'calendar-days', g: ['#fb7185', '#e11d48'] },
    clock: { name: 'Clock', icon: 'clock', g: ['#5eead4', '#0f766e'] },
    media: { name: 'Media Viewer', icon: 'image', g: ['#f0abfc', '#c026d3'] },
    calculator: { name: 'Calculator', icon: 'calculator', g: ['#fdba74', '#ea580c'] },
    settings: { name: 'Settings', icon: 'settings', g: ['#cbd5e1', '#64748b'] },
    trash: { name: 'Trash', icon: 'trash-2', g: ['#e2e8f0', '#94a3b8'] },
  };

  function icon(name, cls = '', style = '') {
    const body = window.ICONS && window.ICONS[name];
    if (!body) {
      console.error(`Missing icon: ${name}`);
      return '';
    }
    return `<svg class="i ${cls}" style="${style}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  /** An app's gradient tile. Decorative tiles sit inside a control that is named another way. */
  function tile(id, size = 44, decorative = false) {
    const app = APPS[id];
    if (!app) {
      console.error(`Unknown app: ${id}`);
      return '';
    }
    const a11y = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${app.name}"`;
    return `<span class="app-tile" style="--s:${size}px;--g1:${app.g[0]};--g2:${app.g[1]}" ${a11y}>${icon(app.icon)}</span>`;
  }

  function avatar(initials, { size = 24, cls = '', hidden = false } = {}) {
    return `<ui-avatar class="avatar ${cls}" style="--size:${size}px"${hidden ? ' aria-hidden="true"' : ''}><ui-avatar-fallback>${initials}</ui-avatar-fallback></ui-avatar>`;
  }

  /** <ui-button> around a native button. `label` names icon-only buttons. */
  function button(content, { cls = 'btn', label = '' } = {}) {
    return `<ui-button><button class="${cls}"${label ? ` aria-label="${label}"` : ''}>${content}</button></ui-button>`;
  }

  /** Wraps a trigger (a native button, or a part around one) in a tooltip that names or describes it. */
  function tooltip(trigger, text, { side = 'top', offset = 8, shortcut = '', open = false } = {}) {
    const keys = shortcut ? `<ui-tooltip-shortcut></ui-tooltip-shortcut>` : '';
    return `<ui-tooltip${shortcut ? ` shortcut="${shortcut}"` : ''}${open ? ' default-open' : ''}><ui-tooltip-trigger>${trigger}</ui-tooltip-trigger><ui-tooltip-content class="tooltip" side="${side}" side-offset="${offset}">${text}${keys}</ui-tooltip-content></ui-tooltip>`;
  }

  function menuItem(value, iconName, label, shortcut = '') {
    const keys = shortcut ? `<ui-menu-shortcut></ui-menu-shortcut>` : '';
    return `<ui-menu-item value="${value}"${shortcut ? ` shortcut="${shortcut}"` : ''}>${icon(iconName)}${label}${keys}</ui-menu-item>`;
  }

  const brandSvg =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="13" height="10" rx="2.5" fill="#fff" fill-opacity=".55"/><rect x="8" y="9" width="13" height="11" rx="2.5" fill="#fff"/><rect x="8" y="9" width="13" height="3" rx="1.5" fill="#6366f1" fill-opacity=".35"/></svg>';

  const googleG =
    '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  /* ---------- Top bar ---------- */

  function topbar(o = {}) {
    const names = o.workspaces || ['Main', 'Research'];
    const workspaces = names
      .map((w, i) => `<ui-segmented-control-item class="ws" value="ws-${i}">${w}${o.wsCounts ? `<span class="count">${o.wsCounts[i]}</span>` : ''}</ui-segmented-control-item>`)
      .join('');
    const notif = o.notifications ?? 3;
    return `
    <header class="topbar">
      <div class="tb-left">
        <ui-menu>
          <ui-menu-trigger><button class="tb-btn icon" aria-label="WebOS menu"><span class="brand">${brandSvg}</span></button></ui-menu-trigger>
          <ui-menu-content class="menu" side-offset="6" hidden>
            ${menuItem('about', 'info', 'About WebOS')}
            ${menuItem('settings', 'settings', 'Settings')}
            ${menuItem('shortcuts', 'keyboard', 'Keyboard shortcuts', 'ctrl+/')}
            <ui-menu-separator></ui-menu-separator>
            ${menuItem('lock', 'lock', 'Lock profile', 'ctrl+alt+l')}
            ${menuItem('sign-out', 'log-out', 'Sign out')}
          </ui-menu-content>
        </ui-menu>
        <div class="ws-switch">
          <ui-segmented-control class="ws-group" aria-label="Workspaces" default-value="ws-${o.activeWs || 0}">
            <ui-segmented-control-indicator></ui-segmented-control-indicator>${workspaces}
          </ui-segmented-control>
          ${tooltip(`<button class="ws add">${icon('plus', '', 'width:13px;height:13px')}</button>`, 'New workspace', { side: 'bottom' })}
        </div>
      </div>
      <div class="tb-center">
        <ui-dialog-trigger for="palette" shortcut="mod+k"><button class="tb-search">${icon('search', '', 'width:14px;height:14px')}<span>Search apps, files, and actions</span><ui-dialog-shortcut class="kbd"></ui-dialog-shortcut></button></ui-dialog-trigger>
      </div>
      <div class="tb-right">
        <span class="tb-btn icon" role="img" aria-label="All changes saved on this device">${icon('cloud-check', '', 'color:var(--success)')}</span>
        <ui-popover-trigger for="control-center"><button class="tb-btn icon" aria-label="Notifications, ${notif} unread">${icon('bell')}${notif ? `<span class="badge-dot" aria-hidden="true">${notif}</span>` : ''}</button></ui-popover-trigger>
        <ui-popover-trigger for="control-center"><button class="tb-btn icon" aria-label="Quick settings">${icon('sliders-horizontal')}</button></ui-popover-trigger>
        <span class="tb-sep"></span>
        ${button('<span class="date">Mon 26 Oct</span>10:42', { cls: 'tb-btn tb-clock' })}
        <ui-menu>
          <ui-menu-trigger><button class="tb-btn tb-profile">${avatar('JD', { hidden: true })}<span>${o.profile || 'Work'}</span>${icon('chevron-down', '', 'width:14px;height:14px;color:var(--text-3)')}</button></ui-menu-trigger>
          <ui-menu-content class="menu" align="end" side-offset="6" hidden>
            <ui-menu-group>
              <ui-menu-group-label>Jordan Diaz · ${o.profile || 'Work'}</ui-menu-group-label>
              ${menuItem('switch-profile', 'users', 'Switch profile')}
              ${menuItem('lock', 'lock', 'Lock', 'ctrl+alt+l')}
              ${menuItem('settings', 'settings', 'Settings')}
            </ui-menu-group>
            <ui-menu-separator></ui-menu-separator>
            ${menuItem('sign-out', 'log-out', 'Sign out')}
          </ui-menu-content>
        </ui-menu>
      </div>
    </header>
    ${controlCenter(o.open === 'quick')}
    ${palette(o.open === 'palette')}`;
  }

  /* Quick settings and notifications: one popover, opened from the bell or the sliders button. */
  function controlCenter(open) {
    const qt = (value, iconName, title, sub, pressed) =>
      `<ui-toggle value="${value}"${pressed ? ' default-pressed' : ''}><button class="qt"><span class="ic">${icon(iconName)}</span><span><b>${title}</b><span class="s">${sub}</span></span></button></ui-toggle>`;
    const swatch = (value, color, label) => `<ui-radio class="swatch" value="${value}" aria-label="${label}" style="background:${color}"></ui-radio>`;
    const note = (app, source, when, title, detail, actions = '') =>
      `<article class="n" aria-label="${title}">${tile(app, 30, true)}<div class="body"><div class="top">${source}<span class="spacer">${when}</span></div><b>${title}</b><div class="d">${detail}</div>${actions ? `<div class="acts">${actions}</div>` : ''}</div></article>`;
    return `
    <ui-popover id="control-center"${open ? ' default-open' : ''}>
      <ui-popover-content class="cc" anchor=".tb-right" align="end" side-offset="8" hidden>
        <ui-popover-title class="sr-only">Quick settings and notifications</ui-popover-title>
        <section class="box glass" aria-label="Quick settings">
          <div class="tiles">
            ${qt('dark', 'moon', 'Dark mode', 'Off', false)}
            ${qt('dnd', 'bell-off', 'Do not disturb', 'Until 11:00', true)}
            ${qt('focus', 'timer', 'Focus timer', '18:24 left', true)}
            ${qt('motion', 'accessibility', 'Reduce motion', 'Off', false)}
          </div>
          <ui-slider class="slider" default-value="100" min="80" max="130" step="10" aria-label="Text size">
            ${icon('type', '', 'color:var(--text-3);width:14px;height:14px')}
            <ui-slider-control><ui-slider-track><ui-slider-indicator></ui-slider-indicator><ui-slider-thumb aria-label="Text size"></ui-slider-thumb></ui-slider-track></ui-slider-control>
            ${icon('type', '', 'color:var(--text-2)')}
            <span class="t-xs muted" style="width:34px;text-align:right">100%</span>
          </ui-slider>
          <div class="row gap-10" style="margin-top:14px"><span class="t-sm medium muted" style="width:56px" id="cc-accent">Accent</span>
            <ui-radio-group class="swatches" aria-labelledby="cc-accent" default-value="blue">
              ${swatch('blue', '#2563eb', 'Blue')}${swatch('violet', '#7c3aed', 'Violet')}${swatch('teal', '#0d9488', 'Teal')}${swatch('green', '#16a34a', 'Green')}${swatch('orange', '#ea580c', 'Orange')}${swatch('rose', '#e11d48', 'Rose')}${swatch('slate', '#475467', 'Slate')}
            </ui-radio-group>
          </div>
          <div class="storage">${icon('hard-drive', '', 'color:var(--text-2)')}<div class="grow"><div class="row"><span class="medium grow">Storage</span><span class="t-xs muted">362 MB of 2 GB</span></div>
            <ui-meter class="meter success" value="18" aria-label="Storage used" style="margin-top:6px"><ui-meter-track><ui-meter-indicator></ui-meter-indicator></ui-meter-track></ui-meter></div></div>
          <div class="who">
            ${avatar('JD', { size: 32 })}
            <div class="grow"><b>Jordan Diaz</b><div class="t-xs muted">Work · jordan.diaz@example.com</div></div>
            ${button(icon('settings'), { cls: 'btn sm icon', label: 'Settings' })}
            ${button(icon('lock'), { cls: 'btn sm icon', label: 'Lock' })}
            ${button(icon('log-out'), { cls: 'btn sm icon', label: 'Sign out' })}
          </div>
        </section>
        <section class="box glass" aria-labelledby="cc-notifications">
          <div class="nhead"><b class="grow" id="cc-notifications">Notifications</b>${button('Clear all', { cls: 'btn ghost sm' })}</div>
          ${note('calendar', 'Calendar', 'in 15 min', 'Design review', '11:00 – 11:45 · Prototype sign-off', button('Snooze 5 min', { cls: 'btn sm' }) + button('Open', { cls: 'btn sm primary' }))}
          ${note('files', 'Files', '8 min ago', '3 files imported', 'Added to ~/Downloads from your computer')}
          ${note('settings', 'System', '1 h ago', 'Update ready: v1.0.1', 'Reload to get the latest version. Your work is saved.', button(`${icon('refresh-cw', '', 'width:13px;height:13px')}Reload now`, { cls: 'btn sm' }))}
        </section>
      </ui-popover-content>
    </ui-popover>`;
  }

  /* Command palette: a ui-command inside a modal ui-dialog, opened with Ctrl+K. */
  function palette(open) {
    const chip = (value, label, iconName) =>
      `<ui-toggle value="${value}"><button class="chip">${iconName ? icon(iconName, '', 'width:13px;height:13px') : ''}${label}</button></ui-toggle>`;
    const item = (value, lead, title, rest = '', shortcut = '') =>
      `<ui-command-item class="res" value="${value}"${shortcut ? ` shortcut="${shortcut}"` : ''}>${lead}<span class="r-title">${title}</span>${rest}${shortcut ? '<span class="right"><ui-command-shortcut></ui-command-shortcut></span>' : ''}</ui-command-item>`;
    const ic = (name) => `<span class="ic">${icon(name)}</span>`;
    const file = (kind, name) => `<span class="ficon ${kind}">${icon(name)}</span>`;
    return `
    <ui-dialog id="palette"${open ? ' default-open' : ''}>
      <ui-dialog-backdrop class="scrim" hidden></ui-dialog-backdrop>
      <ui-dialog-content class="panel palette" hidden>
        <ui-dialog-title class="sr-only">Command palette</ui-dialog-title>
        <ui-command filter="false" default-query="q4 plan">
          <div class="pinput">${icon('search', '', 'width:20px;height:20px;color:var(--text-3)')}
            <ui-command-input><input aria-label="Search apps, files and actions" placeholder="Search apps, files and actions" /></ui-command-input>
            <ui-dialog-close><button class="kbd">Esc</button></ui-dialog-close>
          </div>
          <ui-toggle-group class="chips scope" aria-label="Search in" default-value="all" deselectable="false">
            ${chip('all', 'All')}${chip('apps', 'Apps', 'app-window')}${chip('files', 'Files', 'file-text')}${chip('actions', 'Actions', 'zap')}${chip('settings', 'Settings', 'settings')}${chip('run', '<span class="mono" style="font-size:12px">&gt;_</span>Run')}
          </ui-toggle-group>
          <ui-command-list>
            <ui-command-group class="pgroup"><ui-command-group-label>Best match</ui-command-group-label>
              ${item('open:q4-plan', file('md', 'file-text'), '<mark>Q4-plan</mark>.md', `<span class="r-sub">~/Documents · edited 1 min ago</span><span class="right">Open in Text Editor <span class="kbd">${icon('corner-down-left')}</span></span>`)}
            </ui-command-group>
            <ui-command-group class="pgroup"><ui-command-group-label>Files</ui-command-group-label>
              ${item('open:q4-retro', file('md', 'file-text'), '<mark>q4</mark>-retro-<mark>plan</mark>ning.md', '<span class="r-sub">~/Documents/Meeting notes</span>')}
              ${item('open:q4-budget', file('code', 'file-code'), '<mark>Q4</mark>-budget.csv', '<span class="r-sub">~/Documents</span>')}
            </ui-command-group>
            <ui-command-group class="pgroup"><ui-command-group-label>Actions</ui-command-group-label>
              ${item('new-note', ic('file-plus'), 'New note from template "<mark>Plan</mark>"', '', 'ctrl+alt+n')}
              ${item('new-event', ic('calendar-days'), 'Create event "<mark>Q4 plan</mark>ning review"', '<span class="right">Calendar</span>')}
              ${item('dark-theme', ic('moon'), 'Switch to dark theme', '', 'ctrl+alt+d')}
            </ui-command-group>
          </ui-command-list>
        </ui-command>
        <div class="pfoot"><span><span class="kbd">↑</span><span class="kbd">↓</span>Navigate</span><span><span class="kbd">${icon('corner-down-left')}</span>Open</span><span><span class="kbd">Tab</span>More actions</span><span><span class="kbd">&gt;</span>Run a command</span><span class="spacer">Searching 214 items in <b style="color:var(--text-2)">Work</b></span></div>
      </ui-dialog-content>
    </ui-dialog>`;
  }

  /* ---------- Dock ---------- */

  function dock(o = {}) {
    const pinned = o.pinned || ['files', 'editor', 'terminal', 'calendar', 'media', 'calculator', 'settings'];
    const running = new Set(o.running || []);
    const app = (id, shortcut) => {
      const on = running.has(id);
      const dot = on ? `<span class="dot ${o.active === id ? 'active' : ''}" aria-hidden="true"></span>` : '';
      const label = on ? ` aria-label="${APPS[id].name}, running"` : '';
      // A tooltip shown in a still screenshot implies the pointer is over that item, so draw its hover state too.
      const hover = o.tooltip === id ? ' hover' : '';
      const trigger = `<ui-toolbar-button><button class="dock-item${hover}"${label}>${tile(id, 44, true)}${dot}</button></ui-toolbar-button>`;
      return tooltip(trigger, APPS[id].name, { offset: 10, shortcut, open: o.tooltip === id });
    };
    const launcherTrigger = `<ui-toolbar-button><ui-dialog-trigger for="launcher" shortcut="ctrl+space"><button class="dock-item"><span class="dock-launcher">${icon('layout-grid')}</span></button></ui-dialog-trigger></ui-toolbar-button>`;
    const sep = '<ui-toolbar-separator class="dock-sep"></ui-toolbar-separator>';
    const extra = (o.extra || []).map((id) => app(id)).join('');
    return `
    <ui-toolbar class="dock glass" aria-label="Dock">
      ${tooltip(launcherTrigger, 'All apps', { offset: 10, shortcut: 'ctrl+space' })}
      ${sep}
      ${pinned.map((id, i) => app(id, `alt+${i + 1}`)).join('')}
      ${extra ? sep + extra : ''}
      ${sep}
      ${app('trash')}
    </ui-toolbar>
    ${launcher(o.open === 'launcher')}`;
  }

  /* App launcher: a modal ui-dialog opened from the dock or with Ctrl+Space. */
  function launcher(open) {
    const appButton = (id, hover) => button(`${tile(id, 52, true)}${APPS[id].name}`, { cls: `app${hover ? ' hover' : ''}` });
    const chip = (value, label) => `<ui-toggle value="${value}"><button class="chip">${label}</button></ui-toggle>`;
    const recent = (kind, iconName, name, when, hover) =>
      button(`<span class="ficon ${kind}">${icon(iconName)}</span><span class="grow"><span class="medium" style="display:block">${name}</span><span class="t-xs subtle" style="display:block">${when}</span></span>`, { cls: `rf${hover ? ' hover' : ''}` });
    const quick = (iconName, label) => button(`${icon(iconName)}${label}`, { cls: 'q' });
    return `
    <ui-dialog id="launcher"${open ? ' default-open' : ''}>
      <ui-dialog-backdrop class="scrim" hidden></ui-dialog-backdrop>
      <ui-dialog-content class="panel launcher" hidden>
        <div class="main">
          <ui-dialog-title class="sr-only">All apps</ui-dialog-title>
          <label class="input lg">${icon('search', '', 'width:18px;height:18px')}<ui-input><input aria-label="Search apps, files and settings" placeholder="Search apps, files and settings" /></ui-input><span class="kbd">Ctrl+K</span></label>
          <ui-toggle-group class="chips" aria-label="Categories" default-value="all" deselectable="false">
            ${chip('all', 'All apps')}${chip('productivity', 'Productivity')}${chip('utilities', 'Utilities')}${chip('media', 'Media')}${chip('system', 'System')}
          </ui-toggle-group>
          <div class="sect"><span class="label grow" id="launcher-pinned">Pinned</span>${button('Edit', { cls: 'btn ghost sm' })}</div>
          <div class="apps" role="group" aria-labelledby="launcher-pinned">${['files', 'editor', 'terminal', 'calendar', 'media'].map((id) => appButton(id, id === 'editor')).join('')}</div>
          <div class="sect" style="margin-top:14px"><span class="label grow" id="launcher-more">More apps</span><span class="t-xs subtle">9 apps installed</span></div>
          <div class="apps" role="group" aria-labelledby="launcher-more">${['calculator', 'clock', 'settings', 'trash'].map((id) => appButton(id)).join('')}</div>
          <div class="sect" style="margin-top:14px"><span class="label grow" id="launcher-quick">Quick actions</span></div>
          <div class="qa" role="group" aria-labelledby="launcher-quick">${quick('file-plus', 'New text file')}${quick('folder-plus', 'New folder')}${quick('upload', 'Upload files')}${quick('calendar-days', 'New event')}</div>
          <div class="foot">
            ${avatar('JD', { size: 30 })}
            <div class="col grow"><b>Jordan Diaz</b><span class="t-xs muted">Work profile</span></div>
            ${button(`${icon('lock', '', 'width:14px;height:14px')}Lock`, { cls: 'btn sm' })}
            ${button(`${icon('users', '', 'width:14px;height:14px')}Switch profile`, { cls: 'btn sm' })}
            ${button(icon('power'), { cls: 'btn sm icon', label: 'Power options' })}
          </div>
        </div>
        <aside class="side" aria-labelledby="launcher-recent">
          <div class="label" style="margin-bottom:8px" id="launcher-recent">Recent</div>
          ${recent('md', 'file-text', 'Q4-plan.md', '10:41', true)}
          ${recent('txt', 'file-pen-line', 'notes.txt', 'Yesterday')}
          ${recent('img', 'file-image', 'architecture.png', '20 Oct')}
          ${recent('code', 'file-code', 'budget.csv', '18 Oct')}
          ${recent('md', 'book-open', 'Welcome.md', '12 Oct')}
          <div class="tipbox">${icon('sparkles', '', 'width:15px;height:15px')}<span>Tip: press <b>Alt+1–7</b> to open dock apps without the mouse.</span></div>
        </aside>
      </ui-dialog-content>
    </ui-dialog>`;
  }

  /* ---------- Window controls ---------- */

  let snapCount = 0;
  const SNAP_LAYOUTS = [
    ['Left and right halves', 'grid-template-columns:1fr 1fr', '<span></span><span class="hot"></span>'],
    ['Two thirds and one third', 'grid-template-columns:2fr 1fr', '<span></span><span></span>'],
    ['Three columns', 'grid-template-columns:1fr 1fr 1fr', '<span></span><span></span><span></span>'],
    ['Four quarters', 'grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr', '<span></span><span></span><span></span><span></span>'],
  ];

  /**
   * Window buttons for <i data-win-controls="min,max,close">. data-max="restore" shows the restore icon
   * (a snapped window); data-snap adds the snap layout flyout, open on hover ("open" renders it open).
   */
  function winControls({ winControls: list = 'min,max,close', max = 'maximize', snap } = {}) {
    const parts = list.split(',').map((kind) => {
      if (kind === 'new') return button(icon('plus'), { cls: 'wc', label: 'New tab' });
      if (kind === 'min') return button(icon('minus'), { cls: 'wc', label: 'Minimize' });
      if (kind === 'close') return button(icon('x'), { cls: 'wc close', label: 'Close' });
      const label = max === 'restore' ? 'Restore' : 'Maximize';
      const glyph = icon(max === 'restore' ? 'copy' : 'square');
      if (snap === undefined) return button(glyph, { cls: 'wc', label });
      const layouts = SNAP_LAYOUTS.map(
        ([name, grid, cells]) => `<ui-popover-close><button class="snap-layout" style="${grid}" aria-label="${name}">${cells}</button></ui-popover-close>`,
      ).join('');
      return `<ui-popover id="snap-${++snapCount}" open-on-hover${snap === 'open' ? ' default-open' : ''}>
        <ui-popover-trigger><button class="wc" aria-label="${label}">${glyph}</button></ui-popover-trigger>
        <ui-popover-content class="snap-flyout" side="bottom" align="end" side-offset="8" hidden><ui-popover-title class="title">Snap layouts</ui-popover-title>${layouts}</ui-popover-content>
      </ui-popover>`;
    });
    return `<div class="win-controls" role="group" aria-label="Window">${parts.join('')}</div>`;
  }

  /* ---------- Hydration and readiness ---------- */

  function replace(el, html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    el.replaceWith(tpl.content);
  }

  function hydrate(root = document) {
    root.querySelectorAll('i[data-win-controls]').forEach((el) => replace(el, winControls(el.dataset)));
    root.querySelectorAll('i[data-icon]').forEach((el) => replace(el, icon(el.dataset.icon, el.className, el.getAttribute('style') || '')));
    root.querySelectorAll('i[data-tile]').forEach((el) => replace(el, tile(el.dataset.tile, Number(el.dataset.size || 44), 'decorative' in el.dataset)));
    root.querySelectorAll('[data-brand]').forEach((el) => (el.innerHTML = brandSvg));
    root.querySelectorAll('[data-google]').forEach((el) => (el.innerHTML = googleG));
  }

  /** Resolves once every <ui-*> tag on the page is defined, fonts are loaded and images decoded. */
  async function ready() {
    const tags = () => [...new Set([...document.querySelectorAll('*')].map((el) => el.localName).filter((n) => n.startsWith('ui-')))];
    const timer = setTimeout(() => {
      const missing = tags().filter((t) => !customElements.get(t));
      console.error(`ui-sdk elements still undefined after 8 s: ${missing.join(', ') || '(none)'}`);
    }, 8000);
    await Promise.all(tags().map((t) => customElements.whenDefined(t)));
    clearTimeout(timer);
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode().catch(() => console.error(`Broken image: ${img.src}`))));
    // Two frames: popups opened with default-open measure their anchors after upgrade.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    window.__protoReady = true;
  }

  function init(o = {}) {
    const screen = document.getElementById('screen');
    if (o.topbar !== false) screen.insertAdjacentHTML('afterbegin', topbar(o.topbar));
    if (o.dock !== false) screen.insertAdjacentHTML('beforeend', dock(o.dock));
    hydrate();
    return ready();
  }

  window.Shell = { APPS, icon, tile, avatar, button, tooltip, topbar, dock, winControls, hydrate, init, brandSvg, googleG };
})();
