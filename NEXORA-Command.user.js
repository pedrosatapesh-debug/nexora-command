// ==UserScript==
// @name         NEXORA Command — OpenFront
// @namespace    local.openfront.max-spend
// @version      1.0.5
// @description  Advanced command tools for OpenFront featuring missile queues, hydrogen follow-ups, warship construction, building upgrades, and a customizable command panel.
// @author       pedrosatapesh-debug
// @license      MIT
// @icon         https://raw.githubusercontent.com/pedrosatapesh-debug/nexora-command/main/assets/icon-32.png
// @icon64       https://raw.githubusercontent.com/pedrosatapesh-debug/nexora-command/main/assets/icon-64.png
// @homepageURL  https://github.com/pedrosatapesh-debug/nexora-command
// @supportURL   https://github.com/pedrosatapesh-debug/nexora-command/issues
// @updateURL    https://raw.githubusercontent.com/pedrosatapesh-debug/nexora-command/main/NEXORA-Command.user.js
// @downloadURL  https://raw.githubusercontent.com/pedrosatapesh-debug/nexora-command/main/NEXORA-Command.user.js
// @match        https://openfront.io/*
// @match        https://www.openfront.io/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==


(() => {
  'use strict';

  const SCRIPT_VERSION =
    typeof GM_info !== 'undefined'
      ? GM_info.script.version
      : '1.0.5';

  const MENU_KEY = 'KeyM';
  const POWER_KEY = 'F8';
  const PANEL_ID = 'of-local-max-spend'; // Also prevents double installation with Assist v3.
  const STORAGE_KEY = `${PANEL_ID}:options`;
  const NATIVE_CAP = 50;
  const WARSHIPS_PER_CLICK = 100;
  const WARSHIP_CONFIRM_MS = 12_000;
  const MANUAL_QUEUE_CAP = 200;
  const MAX_CUSTOM_SALVO = Number.MAX_SAFE_INTEGER;
  const SOLO_MISSILE_WAVE = 100; // Native orders, not individual missiles.
  const ONLINE_BURST = 8;
  const ONLINE_BURST_MS = 1100;
  const ONLINE_MINUTE_CAP = 120;
  const RELOAD_IDLE_MS = 60_000;
  const QUOTE_MS = 3500;
  const HYDROGEN = 'Hydrogen Bomb';
  const MISSILES = new Set(['Atom Bomb', HYDROGEN, 'MIRV']);
  const STRUCTURES = ['City', 'Factory', 'Port', 'Missile Silo', 'SAM Launcher', 'Defense Post'];
  const UPGRADE_PRESETS = [5, 10, 20, 30, 40, 50];
  const SALVO_PRESETS = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
  if (document.getElementById(PANEL_ID)) return;

  const fmt = (n) => n.toLocaleString('en-US');
  const levels = (n) => `${fmt(n)} ${n === 1 ? 'level' : 'levels'}`;
  const smaller = (a, b) => a < b ? a : b;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const chips = (values, input) => values.map((n) =>
    `<button type="button" data-input="${input}" data-count="${n}" dir="ltr">${fmt(n)}</button>`).join('');
  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  const ui = panel.attachShadow({ mode: 'open' });
  ui.innerHTML = `
    <style>
      :host { all:initial; position:fixed; top:min(68px,8vh); right:14px; width:max-content;
        max-width:calc(100vw - 28px); pointer-events:none!important; z-index:2147483647; }
      *,*::before,*::after { box-sizing:border-box; }
      [hidden] { display:none!important; }
      main { color-scheme:dark; direction:ltr; text-align:left; font:13px/1.55 system-ui,sans-serif; color:#edf7f6;
        --accent:#73f1cb; --muted:#adc4c9; --line:#324951; --base:#0b161f; }
      #deck,#launcher { pointer-events:auto; box-shadow:0 16px 50px #0008; }
      #deck { width:min(375px,calc(100vw - 28px)); max-height:88vh; max-height:88dvh; overflow:auto;
        overscroll-behavior:contain; scrollbar-width:thin; padding:14px; border:1px solid #446166; border-radius:18px;
        background:radial-gradient(ellipse at top left,#173f42 0,transparent 46%),#0d1b25; }
      #launcher { display:flex; align-items:center; gap:7px; padding:6px 10px; border-radius:12px;
        color:var(--accent); background:#10242bea; font:bold 12px/1.5 system-ui; letter-spacing:.06em; }
      #lamp { display:inline-block; width:7px; height:7px; border-radius:50%; background:#80959c; }
      #lamp.on { background:var(--accent); box-shadow:0 0 8px #73f1cba6; }
      #lamp.busy { background:#ffc574; box-shadow:0 0 8px #ffba64aa; }
      header,.row { display:flex; align-items:center; justify-content:space-between; gap:9px; }
      header { padding:1px 2px 5px; }
      h2,p { margin:0; }
      h2 { font:bold 21px/1.3 system-ui; letter-spacing:.05em; }
      h2 span { font-weight:430; letter-spacing:-.025em; }
      .mark { font:800 10px/1.6 system-ui; color:var(--accent); letter-spacing:.23em; }
      .hint,footer,.state { font-size:11px; color:var(--muted); overflow-wrap:anywhere; }
      .hint { margin-top:5px; }
      .stack { margin-top:10px; }
      .card { margin-top:9px; border:1px solid var(--line); background:#142631; border-radius:12px; }
      .power { padding:10px 12px; background:#173238; }
      .power-key { display:grid; justify-items:center; gap:4px; }
      .power-key kbd { font-size:10px; color:var(--muted); border-color:#425f65; }
      button, input, select { font:inherit; color:inherit; accent-color:var(--accent); }
      button, input[type=number], input[type=text], select { padding:4px 8px; border:1px solid #425f69;
        background:var(--base); border-radius:8px; }
      button,summary,label[for],.check,.toggle,.segment,select { cursor:pointer; }
      button:hover:enabled, button[aria-pressed=true],.segment input:checked + span { background:#20473f; color:#bcffe9; border-color:#66c7ad; }
      button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible,
      .toggle input:focus-visible + span,.segment input:focus-visible + span { outline:2px solid var(--accent); outline-offset:2px; }
      #close { font-size:19px; line-height:1; width:31px; height:31px; }
      kbd { color:#d3efeb; border:1px solid #50676d; border-radius:5px; font:11px system-ui; padding:1px 6px; }
      .toggle,.segment { position:relative; }
      .toggle input,.segment input { position:absolute; width:1px; height:1px; opacity:0; }
      .toggle span { display:block; width:42px; height:24px; background:#435c67; border-radius:99px; padding:4px; }
      .toggle span::after { content:''; display:block; width:16px; height:16px; border-radius:50%; background:#d7e4e4; }
      .toggle input:checked + span { background:var(--accent); }
      .toggle input:checked + span::after { transform:translateX(18px); background:#13302d; }
      summary { display:flex; align-items:center; gap:8px; font-weight:bold; list-style:none; padding:10px 12px; }
      summary::-webkit-details-marker { display:none; }
      summary::after { content:''; width:7px; height:7px; border:solid var(--accent); border-width:0 2px 2px 0; transform:rotate(45deg); margin:0 1px; }
      details[open] > summary::after { transform:rotate(225deg); }
      .state { margin-inline-start:auto; text-align:right; font-weight:normal; }
      fieldset { min-width:0; margin:0; padding:0 11px 12px; border:none; }
      fieldset:disabled { opacity:.65; }
      .segments { display:grid; grid-template-columns:1fr 1fr; gap:4px; background:var(--base); border-radius:10px; padding:3px; }
      .segment span { display:grid; place-items:center; height:100%; padding:4px; text-align:center; border:1px solid transparent; border-radius:8px; }
      input[type=number],input[type=text] { direction:ltr; font:13px/1.5 system-ui; font-variant-numeric:tabular-nums; }
      input[type=number] { width:85px; } #auto-count { width:132px; max-width:50%; }
      input[type=text],input[type=range] { width:100%; margin:5px 0 0; }
      input[aria-invalid=true] { border-color:#ff987f; }
      .chips { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; margin-top:7px; direction:ltr; }
      .chips button { padding:4px 1px; font:12px/1.6 system-ui; }
      .check { display:flex; gap:6px; align-items:center; }
      .check input { flex:none; width:15px; height:15px; }
      .divider { margin-top:10px; padding-top:8px; border-top:1px solid var(--line); }
      #hydrogen-options { padding:0; }
      footer { margin-top:11px; background:#09151d; border-radius:10px; padding:10px 12px; }
      #status { color:#ddf8ee; } #progress-text { margin-top:4px; }
      progress { display:block; direction:ltr; margin-top:8px; height:7px; width:100%; accent-color:var(--accent); }
      #cancel { margin-top:7px; width:100%; color:#ffd3bb; border-color:#86594a; background:#372829; }
    </style>
    <main lang="en" dir="ltr">
      <button id="launcher" dir="ltr" aria-label="Open NEXORA Command" title="NEXORA Command · M" aria-expanded="false" aria-controls="deck"><span id="lamp"></span>NX</button>
      <section id="deck" aria-labelledby="title" hidden>
        <header dir="ltr">
          <div><div class="mark">OPENFRONT · v${SCRIPT_VERSION}</div><h2 id="title">NEXORA <span>Command</span></h2></div>
          <div class="row"><kbd>M</kbd><button id="close" aria-label="Close panel">×</button></div>
        </header>
        <div class="card row power">
          <div><label for="enabled"><b>Enable assistant</b></label><p class="hint" id="power-state">Off · Standard game controls are active.</p></div>
          <div class="power-key">
            <label class="toggle" dir="ltr"><input id="enabled" type="checkbox" role="switch" autocomplete="off" aria-label="Enable assistant" aria-keyshortcuts="${POWER_KEY}"><span></span></label>
            <kbd title="Toggle assistant">${POWER_KEY}</kbd>
          </div>
        </div>
        <details class="card" id="upgrade-fold">
          <summary>Building upgrades <span class="state" id="upgrade-mode-state"></span></summary>
          <fieldset id="upgrade-settings" disabled>
            <div class="segments">
              <label class="segment"><input type="radio" name="upgrade-mode" id="full-upgrades" checked><span>Up to 50</span></label>
              <label class="segment"><input type="radio" name="upgrade-mode" id="custom-upgrades"><span>Custom</span></label>
            </div>
            <div id="custom-upgrade-body" class="stack" hidden>
              <div class="row"><label for="upgrade-number">Levels per click</label><input id="upgrade-number" type="number" min="1" max="50" step="1" value="10"></div>
              <input id="upgrade-slider" type="range" min="1" max="50" step="1" value="10" dir="ltr" aria-label="Upgrade levels">
              <div class="chips" id="upgrade-presets">${chips(UPGRADE_PRESETS, 'upgrade-number')}</div>
            </div>
            <p class="hint">The assistant uses the total cost shown by the game to order only the levels you can afford.</p>
          </fieldset>
        </details>
        <details class="card" id="missile-fold">
          <summary>Missiles <span class="state" id="missile-mode-state"></span></summary>
          <fieldset id="missile-settings" disabled>
            <div class="segments">
              <label class="segment"><input id="manual-missiles" type="radio" name="missile-mode" checked><span>Manual</span></label>
              <label class="segment"><input id="auto-missiles" type="radio" name="missile-mode"><span>Quick salvo</span></label>
            </div>
            <div class="stack" id="manual-body">
              <div class="row"><label for="manual-count">Missiles per click</label><input id="manual-count" type="number" min="1" max="50" step="1" value="50"></div>
              <p class="hint">Each click queues up to 50 missiles at the target you select.</p>
            </div>
            <div class="stack" id="auto-body" hidden>
              <div class="segments">
                <label class="segment"><input id="custom-salvo" type="radio" name="size" checked><span>Custom count</span></label>
                <label class="segment"><input id="all-salvo" type="radio" name="size"><span>All ready</span></label>
              </div>
              <div class="stack" id="custom-salvo-body">
                <div class="row"><label for="auto-count">Primary missiles</label><input id="auto-count" type="number" min="1" max="${MAX_CUSTOM_SALVO}" step="1" value="5000"></div>
                <div class="chips" id="salvo-presets">${chips(SALVO_PRESETS, 'auto-count')}</div>
                <label class="check stack"><input type="checkbox" id="reload">Resume when silos reload</label>
                <p class="hint">Only gold available when you click counts toward the budget. The queue stops if no silo is ready within 60 seconds.</p>
              </div>
              <p class="hint" id="all-salvo-hint" hidden>Use only ready silos and current gold. Do not wait for reloads or new income.</p>
              <div class="row stack"><label for="solo-wave">Single-player wave size</label><select id="solo-wave" dir="ltr"><option value="20">1,000</option><option value="50">2,500</option><option value="100" selected>5,000</option></select></div>
              <p class="hint">Atom and hydrogen bombs are ordered in batches of up to 50. MIRVs are ordered one at a time. Choose a smaller wave to reduce lag.</p>
              <div class="divider">
                <label class="check"><input id="hydrogen-enabled" type="checkbox" aria-controls="hydrogen-options">Hydrogen follow-ups at the same target</label>
                <fieldset id="hydrogen-options" hidden disabled>
                  <label class="check stack"><input id="hydrogen-final" type="checkbox">Reserve bombs for a final strike</label>
                  <div class="row stack"><label for="hydrogen-count">Bombs per follow-up</label><input id="hydrogen-count" type="number" min="1" max="50" step="1" value="1"></div>
                  <label for="hydrogen-intervals">Follow-up intervals (optional)</label>
                  <input id="hydrogen-intervals" type="text" maxlength="120" placeholder="200, 300" aria-describedby="interval-help">
                  <p class="hint" id="interval-help">Enter 200, 300 to follow up after 200 primary missiles and again after 500. Follow-ups count separately. The assistant checks the blast radius for allied structures and territory.</p>
                </fieldset>
              </div>
            </div>
          </fieldset>
        </details>
        <details class="card" id="warship-fold">
          <summary>Warships <span class="state" id="warship-state"></span></summary>
          <fieldset id="warship-settings" disabled>
            <div class="row"><label for="ship-count">Warships per click</label><input id="ship-count" type="number" min="1" max="${WARSHIPS_PER_CLICK}" step="1" value="100"></div>
            <div class="chips">${chips([1, 5, 10, 25, 50, 100], 'ship-count')}</div>
            <p class="hint">Each ship is priced and confirmed before the next order. Lost ships are not replaced.</p>
          </fieldset>
        </details>
        <footer>
          <p id="status" role="status">Assistant is off.</p>
          <div id="progress-body" hidden><progress id="progress" max="1" value="0" aria-label="Confirmed orders"></progress><p id="progress-text"></p></div>
          <button id="cancel" hidden>Stop queue · Esc</button>
        </footer>
      </section>
    </main>`;
  document.body.append(panel);
  const $ = (id) => ui.getElementById(id);
  const checked = (id) => $(id).checked;
  const enabled = $('enabled');
  enabled.checked = false;
  const status = $('status');
  const READY = 'Ready. Select an order and a target in the game.';
  const WAITING = 'Waiting for the game to connect…';
  const STOPPED = 'Queue stopped.';
  const NO_QUOTE = 'The game did not return a valid price. No further orders were sent.';
  const NO_GOLD = 'Not enough gold in the budget for the next order.';
  const NO_STOCK = 'No ready silos left.';
  const RESERVED = 'The remaining resources are reserved for hydrogen bombs.';
  const INCOMPLETE = 'Some orders were not confirmed. The queue stopped to avoid duplicates.';
  const BLOCKED = 'The game does not allow this order at this location right now.';
  let active = null;
  let poll;
  let binding = null;
  const onlinePacer = makeOrderPacer();

  // Keep Assist v3 options, but never persist the master switch or a live job.
  const numberOptions = { levels: 'upgrade-number', manual: 'manual-count', salvo: 'auto-count', bombs: 'hydrogen-count', ships: 'ship-count' };
  const switches = { custom: 'custom-upgrades', auto: 'auto-missiles', all: 'all-salvo', hydrogen: 'hydrogen-enabled', final: 'hydrogen-final', reload: 'reload' };
  function count(id) {
    const el = $(id);
    const n = el.valueAsNumber;
    return Number.isFinite(n) ? Math.min(Number(el.max), Math.max(1, Math.round(n))) : Number(el.defaultValue);
  }
  // Keep numeric settings from earlier versions readable in the English UI.
  function normalizeNumbers(text) {
    return text.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06F0))
      .replace(/\u060C/g, ',');
  }
  function readIntervals() {
    const text = normalizeNumbers($('hydrogen-intervals').value.trim());
    if (!text) return [];
    const parts = text.split(/\s*,\s*/);
    return parts.every((p) => /^\d+$/.test(p) && Number.isSafeInteger(+p) && +p > 0) ? parts.map(Number) : null;
  }
  function paintOptions(save = false) {
    const data = {};
    for (const [key, id] of Object.entries(numberOptions)) {
      data[key] = count(id);
      if (save) $(id).value = data[key];
    }
    for (const [key, id] of Object.entries(switches)) data[key] = checked(id);
    data.intervals = normalizeNumbers($('hydrogen-intervals').value);
    if (save) $('hydrogen-intervals').value = data.intervals;
    data.wave = Number($('solo-wave').value);
    $('upgrade-slider').value = data.levels;
    $('custom-upgrade-body').hidden = !data.custom;
    $('manual-body').hidden = data.auto;
    $('auto-body').hidden = !data.auto;
    $('custom-salvo-body').hidden = data.all;
    $('all-salvo-hint').hidden = !data.all;
    $('hydrogen-options').hidden = $('hydrogen-options').disabled = !data.hydrogen;
    $('hydrogen-intervals').setAttribute('aria-invalid', String(data.hydrogen && readIntervals() === null));
    $('missile-mode-state').textContent = data.auto
      ? `Quick salvo · ${data.all ? 'All ready' : fmt(data.salvo)}${data.reload && !data.all ? ' + reload' : ''}`
      : `Manual · ${fmt(data.manual)}`;
    $('warship-state').textContent = `${fmt(data.ships)} per click`;
    $('upgrade-mode-state').textContent = `Up to ${levels(data.custom ? data.levels : NATIVE_CAP)}`;
    for (const b of ui.querySelectorAll('[data-count]')) b.setAttribute('aria-pressed', String(count(b.dataset.input) === +b.dataset.count));
    if (save) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Storage is optional. */ }
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === 'object') {
      for (const [key, id] of Object.entries(numberOptions)) {
        if (Number.isSafeInteger(saved[key]) && saved[key] > 0) $(id).value = Math.min(saved[key], Number($(id).max));
      }
      for (const [key, id] of Object.entries(switches)) $(id).checked = saved[key] === true;
      $('full-upgrades').checked = !checked('custom-upgrades');
      $('manual-missiles').checked = !checked('auto-missiles');
      $('custom-salvo').checked = !checked('all-salvo');
      if (typeof saved.intervals === 'string') $('hydrogen-intervals').value = normalizeNumbers(saved.intervals.slice(0, 120));
      if ([20, 50, 100].includes(saved.wave)) $('solo-wave').value = String(saved.wave);
    }
  } catch { /* Use defaults if storage is disabled or corrupt. */ }
  paintOptions();
  function showPanel(show) {
    ui.activeElement?.blur();
    if (show) for (const fold of ui.querySelectorAll('details')) fold.open = false;
    $('launcher').hidden = show;
    $('deck').hidden = !show;
    $('launcher').setAttribute('aria-expanded', String(show));
  }
  $('launcher').addEventListener('click', () => showPanel(true));
  $('close').addEventListener('click', () => showPanel(false));
  $('cancel').addEventListener('click', () => cancelRun());
  for (const b of ui.querySelectorAll('[data-count]')) {
    b.addEventListener('click', () => {
      $(b.dataset.input).value = b.dataset.count;
      if (active?.missiles && b.dataset.input === 'auto-count') cancelRun();
      paintOptions(true);
    });
  }
  ui.addEventListener('input', (e) => {
    if (e.target === enabled) return;
    if (e.target === $('upgrade-slider')) $('upgrade-number').value = e.target.value;
    paintOptions();
  });
  ui.addEventListener('change', (e) => {
    if (e.target === enabled) return;
    if (active?.missiles && $('missile-settings').contains(e.target)) cancelRun();
    paintOptions(true);
  });
  window.addEventListener('pointerdown', (e) => {
    if (ui.activeElement && !e.composedPath().includes(panel)) ui.activeElement.blur();
  }, true);
  const panelKeys = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && active) {
      e.preventDefault();
      e.stopImmediatePropagation();
      panelKeys.add(e.code);
      cancelRun();
      return;
    }
    if ((e.code !== MENU_KEY && e.code !== POWER_KEY) || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.isComposing) return;
    const path = e.composedPath();
    if (!path.includes(panel) && path.some((n) => n instanceof HTMLElement &&
      (n.isContentEditable || n.matches('input,textarea,select,[role=textbox]')))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) {
      panelKeys.add(e.code);
      if (e.code === POWER_KEY) enabled.click();
      else showPanel($('deck').hidden);
    }
  }, true);
  panel.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') return;
    if (!e.repeat) panelKeys.add(e.code);
    e.stopPropagation();
  });
  window.addEventListener('keyup', (e) => { if (panelKeys.delete(e.code)) e.stopImmediatePropagation(); }, true);
  window.addEventListener('blur', () => panelKeys.clear());
  for (const type of ['pointerdown', 'mousedown', 'click', 'wheel', 'contextmenu']) {
    panel.addEventListener(type, (e) => e.stopPropagation());
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelRun(); });
  window.addEventListener('pagehide', () => cancelRun());

  function paintActivity() {
    $('cancel').hidden = !active;
    $('lamp').className = active ? 'busy' : enabled.checked ? 'on' : '';
  }
  function paintProgress(p) {
    $('progress-body').hidden = !p;
    if (!p) return;
    const bar = $('progress');
    bar.hidden = p.all;
    bar.max = Math.max(1, p.goal);
    bar.value = p.main;
    const done = p.all ? fmt(p.main) : `${fmt(p.main)} of ${fmt(p.goal)}`;
    const extra = p.ships ? ` · ${fmt(p.remaining)} active at last check`
      : p.hydrogenSent ? ` · Hydrogen follow-ups: ${fmt(p.hydrogen)} of ${fmt(p.hydrogenSent)} confirmed` : '';
    $('progress-text').textContent = `${p.ships ? 'Warships' : 'Primary missiles'}: ${fmt(p.sent)} sent · ${done} confirmed${extra}`;
  }
  function cancelRun(message = 'Queue canceled. Orders already sent cannot be undone.') {
    if (!active) return;
    active = null;
    status.textContent = message;
    paintActivity();
  }
  enabled.addEventListener('change', () => {
    cancelRun();
    paintProgress();
    paintActivity();
    const on = enabled.checked;
    for (const id of ['upgrade-settings', 'missile-settings', 'warship-settings']) $(id).disabled = !on;
    $('power-state').textContent = on ? 'On · Press Esc to stop the queue.' : 'Off · Standard game controls are active.';
    clearInterval(poll);
    if (on) {
      status.textContent = WAITING;
      attach();
      poll = setInterval(attach, 350);
    } else {
      detach();
      status.textContent = 'Assistant is off.';
    }
  });

  // Only adapt build/upgrade events from the game's current UI. All real
  // submissions go through the original bus, including its normal intent gate.
  function detach() {
    if (!binding) return;
    const { bus, wrapper, original } = binding;
    binding = null;
    if (bus.emit === wrapper) bus.emit = original;
  }
  function attach() {
    const menu = document.querySelector('build-menu');
    const bus = menu?.eventBus;
    if (!bus || bus.ended || typeof bus.emit !== 'function' || typeof menu.game?.myPlayer !== 'function') {
      cancelRun();
      detach();
      status.textContent = WAITING;
      return;
    }
    if (binding?.bus === bus && binding.menu === menu && binding.game === menu.game) return;
    cancelRun();
    detach();
    const original = bus.emit;
    const game = menu.game;
    const wrapper = function (event, ...rest) {
      const send = (order) => original.call(this, order, ...rest);
      if (binding?.wrapper !== wrapper || !enabled.checked || this !== bus || bus.ended ||
          !menu.isConnected || menu.eventBus !== bus || menu.game !== game) return send(event);
      const action = readNativeAction(event);
      if (!action) return send(event);
      const missiles = !action.upgrade && MISSILES.has(action.type);
      if (active) {
        if (missiles && active.addMissile && active.live()) {
          active.addMissile(action, event);
          return;
        }
        cancelRun();
        // No overlapping assisted waves: a second target cancels the auto run.
        if (missiles) {
          status.textContent = 'Previous queue stopped. Select the target again to start a new salvo.';
          return;
        }
        return send(event);
      }
      const supported = action.upgrade ? STRUCTURES.includes(action.type) : missiles || action.type === 'Warship';
      if (!supported || (action.upgrade && menu.uiState?.preventStacking)) return send(event);
      const player = game.myPlayer();
      const playable = () => !document.hidden && !bus.ended && binding?.wrapper === wrapper && menu.isConnected &&
        menu.eventBus === bus && menu.game === game && game.myPlayer() === player && player?.isAlive?.() &&
        !game.isPaused?.() && !game.inSpawnPhase?.() && !game.gameOver?.() && !game.isSpectator?.();
      if (!playable() || typeof player.buildables !== 'function' || typeof player.gold !== 'function' ||
          (!action.upgrade && typeof player.units !== 'function') || (missiles && typeof player.readyMissileCount !== 'function')) return send(event);
      const solo = game.config?.()?.gameConfig?.()?.gameType === 'Singleplayer';
      const job = { missiles };
      const live = job.live = () => active === job && enabled.checked && playable();
      const report = (text) => { if (active === job) status.textContent = text; };
      const update = (p) => { if (active === job) paintProgress(p); };
      active = job;
      paintProgress();
      paintActivity();
      report('Checking prices and game conditions…');
      const args = { menu, game, player, action, event, job, live, report, update, send, pacer: solo ? null : onlinePacer };
      const task = missiles ? launchMissiles(args) : action.upgrade ? upgradeOnce(args) : buildWarships(args);
      void task.then(report, (err) => {
        report('An error stopped the queue. See the browser console for details.');
        console.warn('[NEXORA Command]', err);
      }).finally(() => {
        if (active === job) { active = null; paintActivity(); }
      });
    };
    try {
      bus.emit = wrapper;
      binding = { menu, game, bus, wrapper, original };
      status.textContent = READY;
    } catch { status.textContent = 'This version of the game interface is not supported.'; }
  }
  function readNativeAction(e) {
    if (!e || typeof e !== 'object' || !Object.hasOwn(e, 'amount')) return null;
    if (typeof e.unit === 'string' && Number.isSafeInteger(e.tile) && Object.hasOwn(e, 'rocketDirectionUp')) {
      return { type: e.unit, tile: e.tile };
    }
    if (typeof e.unitType === 'string' && Number.isSafeInteger(e.unitId) && Number.isSafeInteger(e.amount)) {
      return { type: e.unitType, unitId: e.unitId, upgrade: true };
    }
    return null;
  }
  // Dispatch depends on the original event constructor. Do not mutate the click.
  function withAmount(event, amount, type) {
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > NATIVE_CAP) throw new RangeError('Invalid native amount');
    const props = Object.getOwnPropertyDescriptors(event);
    props.amount = { value: amount, enumerable: true };
    if (type !== undefined) props.unit = { value: type, enumerable: true };
    if (MISSILES.has(type)) props.allowBetrayal = { value: false, enumerable: true };
    return Object.create(Object.getPrototypeOf(event), props);
  }
  async function quote(player, tile, type) {
    let timer;
    try {
      const choices = await Promise.race([player.buildables(tile, [type]), new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), QUOTE_MS);
      })]);
      const choice = choices?.find((item) => item.type === type);
      return typeof choice?.cost === 'bigint' && choice.cost >= 0n ? choice : null;
    } catch { return null; } finally { clearTimeout(timer); }
  }
  function affordable(cap, gold, cost) {
    if (gold < 0n || cap < 1) return 0;
    return cost === 0n ? cap : Number(smaller(BigInt(cap), gold / cost));
  }
  // A single conservative sliding window covers every assisted online order.
  function makeOrderPacer() {
    const times = [];
    function read() {
      const now = performance.now();
      while (times.length && now - times[0] >= 60_000) times.shift();
      const recent = times.findIndex((time) => now - time < ONLINE_BURST_MS);
      const shortCount = recent < 0 ? 0 : times.length - recent;
      const available = Math.max(0, Math.min(ONLINE_BURST - shortCount, ONLINE_MINUTE_CAP - times.length));
      const shortWait = shortCount >= ONLINE_BURST ? times[recent] + ONLINE_BURST_MS - now : 0;
      const longWait = times.length >= ONLINE_MINUTE_CAP ? times[0] + 60_000 - now : 0;
      return { available, waitMs: Math.max(1, Math.ceil(shortWait), Math.ceil(longWait)) };
    }
    return { read, spend: () => times.push(performance.now()) };
  }
  async function orderWindow({ live, pacer, report }) {
    while (live() && pacer) {
      const { available, waitMs } = pacer.read();
      if (available) break;
      report(`Online rate limit · Resuming in ${fmt(Math.ceil(waitMs / 1000))} s`);
      await delay(Math.min(180, waitMs));
    }
    return live();
  }
  // Match new unit IDs at the requested destination; a gold change alone
  // is not confirmation. Never replay a missing or partially accepted wave.
  async function confirmWave({ live, player }, type, tile, seen, sent) {
    const deadline = performance.now() + (sent > 500 ? 16000 : 8000);
    let confirmed = 0;
    while (live()) {
      for (const unit of player.units(type)) {
        const id = unit.id();
        if (seen.has(id) || !unit.isActive()) continue;
        if (unit.targetTile?.() !== tile) continue;
        seen.add(id);
        if (++confirmed === sent) return confirmed;
      }
      if (performance.now() >= deadline) break;
      await delay(25);
    }
    return confirmed;
  }

  async function upgradeOnce(ctx) {
    const { menu, game, player, action, event, send, live, pacer } = ctx;
    const { type, unitId } = action;
    const limit = checked('custom-upgrades') ? count('upgrade-number') : NATIVE_CAP;
    const target = () => {
      const u = game.unit?.(unitId);
      if (!menu.uiState?.preventStacking && u?.isActive?.() && u.owner() === player && u.type() === type &&
          !u.isUnderConstruction?.() && (u.markedForDeletion?.() ?? false) === false) return u;
    };
    const unit = target();
    const tile = unit?.tile();
    if (!Number.isSafeInteger(tile)) return BLOCKED;
    const startingGold = player.gold();
    if (!await orderWindow(ctx)) return STOPPED;
    const choice = await quote(player, tile, type);
    if (!live() || target() !== unit) return STOPPED;
    if (!choice) return NO_QUOTE;
    const budget = smaller(startingGold, player.gold());
    if (choice.cost > budget) return NO_GOLD;
    if (choice.canUpgrade !== unitId || !Array.isArray(choice.upgradeCosts)) return BLOCKED;
    let amount = 0;
    for (const cost of choice.upgradeCosts.slice(0, limit)) {
      if (typeof cost !== 'bigint' || cost < 0n || cost > budget) break;
      amount++;
    }
    if (!amount) return NO_GOLD;
    pacer?.spend();
    send(withAmount(event, amount));
    return `Upgrade order sent for ${levels(amount)}.`;
  }

  async function buildWarships(ctx) {
    const { player, action, event, live, update, report, pacer, send } = ctx;
    const { type, tile } = action;
    let goldLeft = player.gold();
    const p = { ships: true, goal: count('ship-count'), sent: 0, main: 0, remaining: 0 };
    const confirmed = new Set();
    const seen = new Set();
    update(p);
    // One native order per ship. Never retry an uncertain order or replace losses.
    while (p.sent < p.goal) {
      if (!await orderWindow(ctx)) return STOPPED;
      const choice = await quote(player, tile, type);
      if (!live()) return STOPPED;
      if (!choice) return NO_QUOTE;
      const budget = smaller(goldLeft, player.gold());
      const cost = choice.cost;
      if (cost > budget) return NO_GOLD;
      if (!Number.isSafeInteger(choice.canBuild)) return BLOCKED;
      // canBuild is the spawn port, while patrolTile is the clicked destination.
      for (const ship of player.units(type)) seen.add(ship.id());
      pacer?.spend();
      send(withAmount(event, 1, type));
      p.sent++;
      update(p);
      report(`Waiting for warship ${fmt(p.sent)} of ${fmt(p.goal)}…`);
      const deadline = performance.now() + WARSHIP_CONFIRM_MS;
      while (live()) {
        const fleet = player.units(type).filter((ship) => ship.isActive());
        const built = fleet.find((ship) => !seen.has(ship.id()) && ship.warshipState?.()?.patrolTile === tile);
        if (built) {
          seen.add(built.id());
          confirmed.add(built.id());
          p.main = confirmed.size;
          goldLeft -= cost;
        }
        const timedOut = performance.now() >= deadline;
        if (built || timedOut) {
          p.remaining = fleet.filter((ship) => confirmed.has(ship.id())).length;
          update(p);
          if (!built) return `Warship ${fmt(p.sent)} not confirmed. Queue stopped without retrying.`;
          break;
        }
        await delay(25);
      }
      if (!live()) return STOPPED;
    }
    return `Warships confirmed: ${fmt(p.main)}.`;
  }

  // An alliance by itself does not prohibit a launch. Re-read current allies,
  // structures and weighted tiles for the ACTUAL weapon before each wave.
  // The simulation also gets allowBetrayal=false, even for one missile/MIRV.
  function allianceWarning(game, player, type, tile) {
    const unknown = 'Could not verify alliance data. Queue stopped.';
    try {
      const allies = player.allies?.() ?? player.alliances?.().map((a) => game.player(a.other));
      if (!Array.isArray(allies)) return unknown;
      if (!allies.length) return null;
      const ids = new Set(allies.map((a) => a.smallID()));
      for (const id of ids) if (!Number.isSafeInteger(id) || id <= 0) return unknown;
      if (ids.has(game.ownerID(tile))) return `${type}: An ally owns this tile. Choose another target.`;
      if (type === 'MIRV') return null;
      const config = game.config();
      const { inner, outer } = config.nukeMagnitudes(type);
      const threshold = config.nukeAllianceBreakThreshold(type);
      if (![inner, outer, threshold].every(Number.isFinite) || inner < 0 || outer < inner || threshold < 0) return unknown;
      const structure = game.anyUnitNearby(tile, outer, STRUCTURES, (u) => {
        const owner = u.owner();
        return owner.isPlayer() && ids.has(owner.smallID());
      });
      if (structure) return `${type}: An allied building is within the blast radius. Choose another target.`;
      const weights = new Map();
      const inner2 = inner * inner;
      let unsafe = false;
      game.forEachTileInCircle(tile, outer, (ref, d2) => {
        const id = game.ownerID(ref);
        if (!ids.has(id)) return;
        const weight = (weights.get(id) ?? 0) + (d2 <= inner2 ? 1 : 0.5);
        if (weight > threshold) { unsafe = true; return false; }
        weights.set(id, weight);
      });
      return unsafe ? `${type}: Damage to allied territory would break the alliance. Choose another target.` : null;
    } catch { return unknown; }
  }

  async function launchMissiles(ctx) {
    const { game, player, job, action, event, pacer, update, report, send, live } = ctx;
    const auto = checked('auto-missiles');
    const all = auto && checked('all-salvo');
    const reload = auto && !all && checked('reload');
    const useHydrogen = auto && checked('hydrogen-enabled');
    const intervals = useHydrogen ? readIntervals() : [];
    if (intervals === null) return 'Enter positive whole numbers separated by commas for the follow-up intervals.';
    const final = useHydrogen && checked('hydrogen-final');
    const bombs = count('hydrogen-count');
    const soloLimit = auto ? Math.min(SOLO_MISSILE_WAVE, Number($('solo-wave').value) || 20) : SOLO_MISSILE_WAVE;
    let goldLeft = player.gold();
    let slotsLeft = player.readyMissileCount();
    if (!Number.isSafeInteger(slotsLeft) || slotsLeft < 0) return NO_STOCK;
    const getGold = () => smaller(goldLeft, player.gold());
    const getSlots = () => {
      const current = player.readyMissileCount();
      if (!Number.isSafeInteger(current) || current < 0) return 0;
      return reload ? current : Math.min(slotsLeft, current);
    };
    const noReserve = { slots: 0, gold: 0n };
    const resourceStop = (reason) => [NO_STOCK, NO_GOLD, RESERVED].includes(reason);
    const p = { goal: auto ? count('auto-count') : 0, all, main: 0, sent: 0, hydrogen: 0, hydrogenSent: 0 };
    const finish = (reason) => {
      const total = p.main + p.hydrogen;
      return total ? `Launches confirmed: ${fmt(total)}. ${reason}` : reason;
    };
    // Only explicit, finite custom salvos may consume reloaded tubes. New
    // income never increases the budget. No requests are emitted while idle.
    async function waitForStock() {
      if (getSlots() > 0) return null;
      if (!reload) return NO_STOCK;
      const deadline = performance.now() + RELOAD_IDLE_MS;
      report('Waiting for silos to reload… Press Esc to stop.');
      while (live()) {
        if (getSlots() > 0) return null;
        if (!player.units('Missile Silo').some((u) => u.isActive() && !u.isUnderConstruction?.())) return NO_STOCK;
        if (performance.now() >= deadline) return 'No silo was ready within 60 seconds. Queue stopped.';
        await delay(120);
      }
      return STOPPED;
    }
    // A group contains a single type and tile. Each item retains the click's
    // rocket direction. MIRV has a changing price, so it's always re-quoted.
    async function drain(queue, reserve = noReserve, followup = false) {
      while (queue.length) {
        if (!live()) return STOPPED;
        const { type, tile } = queue[0].action;
        const bulk = type !== 'MIRV';
        if (getGold() < reserve.gold) return RESERVED;
        const stockStop = await waitForStock();
        if (stockStop) return stockStop;
        if (!await orderWindow(ctx)) return STOPPED;
        const choice = await quote(player, tile, type);
        if (!live()) return STOPPED;
        if (!choice) return NO_QUOTE;
        const slots = getSlots();
        if (!slots) {
          if (reload) continue;
          return NO_STOCK;
        }
        // With reloading, the reserve is a gold earmark, not a permanently
        // locked tube. Even one tube can serve both main and final strikes.
        let ready = slots - (reload ? 0 : reserve.slots);
        if (ready < 1) return RESERVED;
        const gold = getGold();
        let budget = gold - reserve.gold;
        const cost = choice.cost;
        if (cost > gold) return NO_GOLD;
        if (cost > budget) return RESERVED;
        if (!Number.isSafeInteger(choice.canBuild)) return BLOCKED;
        const warning = allianceWarning(game, player, type, tile);
        if (warning) return warning;
        const limit = bulk ? (pacer?.read().available ?? soloLimit) : 1;
        const seen = new Set(player.units(type).map((unit) => unit.id()));
        let sent = 0;
        for (let i = 0; i < limit && ready > 0 && cost <= budget; i++) {
          if (!live()) return STOPPED;
          const next = queue[0];
          if (next?.action.type !== type || next.action.tile !== tile) break;
          const cap = Math.min(bulk ? NATIVE_CAP : 1, next.remaining, ready);
          const amount = affordable(cap, budget, cost);
          if (amount < 1) break;
          const charge = cost * BigInt(amount);
          const order = withAmount(next.event, amount, type);
          pacer?.spend();
          send(order);
          goldLeft -= charge;
          budget -= charge;
          if (!reload) slotsLeft -= amount;
          ready -= amount;
          sent += amount;
          next.remaining -= amount;
          if (next.remaining === 0) queue.shift();
        }
        if (!sent) return STOPPED;
        if (followup) p.hydrogenSent += sent;
        else p.sent += sent;
        update(p);
        report(followup ? 'Waiting for hydrogen follow-up confirmation…' : 'Waiting for missile wave confirmation…');
        const accepted = await confirmWave(ctx, type, tile, seen, sent);
        if (followup) p.hydrogen += accepted;
        else p.main += accepted;
        update(p);
        if (!live()) return STOPPED;
        if (accepted < sent) return INCOMPLETE;
      }
      return null;
    }

    if (!auto) {
      const requests = [];
      const amount = count('manual-count');
      job.addMissile = (action, event) => {
        if (requests.length >= MANUAL_QUEUE_CAP) { report('Manual queue full. The new target was not added.'); return; }
        requests.push({ action, event, remaining: amount });
        p.goal += amount;
        update(p);
      };
      job.addMissile(action, event);
      return finish((await drain(requests)) ?? 'Manual queue complete.');
    }

    // "All" is a snapshot, not an unbounded loop or a wire value.
    if (all) p.goal = Math.max(0, slotsLeft - (final ? bombs : 0));
    update(p);
    if (!p.goal) return slotsLeft ? 'Not enough ready silos for both the primary salvo and the final strike.' : NO_STOCK;
    const milestones = [];
    let total = 0;
    for (const gap of intervals) {
      if (gap > p.goal - total) break;
      total += gap;
      if (total === p.goal && final) break; // Coalesce the last two strikes.
      milestones.push(total);
    }
    let strike = noReserve;
    let skipped = false;
    if (final || milestones.length) {
      const stockStop = await waitForStock();
      if (stockStop || !live()) return stockStop ?? STOPPED;
      const choice = await quote(player, action.tile, HYDROGEN);
      if (!live()) return STOPPED;
      if (!choice) return NO_QUOTE;
      strike = { slots: bombs, gold: choice.cost * BigInt(bombs) };
      if ((!reload && getSlots() < strike.slots) || getGold() < strike.gold) {
        if (final) return 'Not enough gold or silo capacity to reserve the final hydrogen strike.';
        milestones.length = 0;
        skipped = true;
      } else {
        if (!Number.isSafeInteger(choice.canBuild)) return 'The game does not allow hydrogen bombs at this target.';
        const warning = allianceWarning(game, player, HYDROGEN, action.tile);
        if (warning) return warning;
      }
    }
    const finalReserve = final ? strike : noReserve;
    const milestoneReserve = { slots: strike.slots + finalReserve.slots, gold: strike.gold + finalReserve.gold };
    const regular = (n, reserve) => n > 0 ? drain([{ action, event, remaining: n }], reserve) : null;
    const hydrogen = (reserve) => drain([{ action: { type: HYDROGEN, tile: action.tile }, event, remaining: bombs }], reserve, true);
    let lastStrikeAfter = -1;
    for (const milestone of milestones) {
      const reason = await regular(milestone - p.main, milestoneReserve);
      if (reason) {
        if (!resourceStop(reason)) return finish(reason);
        skipped = true;
        break;
      }
      const stop = await hydrogen(finalReserve);
      if (stop) return finish(`Hydrogen follow-up stopped. ${stop}`);
      lastStrikeAfter = p.main;
    }
    const reason = await regular(p.goal - p.main, finalReserve);
    if (reason && !resourceStop(reason)) return finish(reason);
    if (final && p.main > 0 && lastStrikeAfter !== p.main) {
      const stop = await hydrogen(noReserve);
      if (stop) return finish(`Final hydrogen strike stopped. ${stop}`);
    }
    const result = reason ?? (all ? 'All ready missiles launched.' : 'Queue complete.');
    return finish(result + (skipped ? ' Some hydrogen follow-ups were skipped due to limited resources.' : ''));
  }
})();
