/*
 * dash-runtime.js — the small runtime the dashboard runs on.
 *
 * The dashboard code (calcs.js, draw.js) talks to a global `dash` object:
 *   dash.calc(id, { inputs, fn })   register a calculation over datasets / other calculations
 *   dash.data(id)                   -> { status: 'loading' | 'ok' | 'error', data }
 *   dash.draw(name, fn | {mount, update})  register a drawing for every element with data-draw="name"
 *   dash.draw(name)                 redraw that drawing now
 *   dash.params() / dash.setParams({...})  filter state (dates, period); setting it recomputes and redraws
 *   dash.onData(fn)                 called after every redraw pass
 *   dash.setLink(id)                put a section id in the address bar
 * Datasets are static JSON files at data/<id>.json (an array of row objects).
 * No server, database or environment variables are needed.
 */
(function () {
  'use strict';
  const datasets = new Map();          // id -> { status, data }
  const calcs = new Map();             // id -> { inputs, fn }
  const draws = new Map();             // name -> fn | { mount, update }
  const mounted = new WeakMap();       // element -> Set(name)
  const dataHooks = [];
  let cache = new Map();               // calc id -> { status, data }
  let params = {};
  try { params = JSON.parse(sessionStorage.getItem('isc-params') || '{}') || {}; } catch (e) { params = {}; }

  function data(id) {
    if (datasets.has(id)) return datasets.get(id);
    if (!calcs.has(id)) return { status: 'error', data: null, error: 'Unknown source: ' + id };
    if (cache.has(id)) return cache.get(id);
    const c = calcs.get(id);
    const ins = c.inputs.map(data);
    let out;
    if (ins.some((x) => x.status === 'loading')) out = { status: 'loading', data: null };
    else if (ins.some((x) => x.status !== 'ok')) out = { status: 'error', data: null };
    else {
      try { out = { status: 'ok', data: c.fn(...ins.map((x) => x.data)) }; }
      catch (err) { console.error('[dash] calculation failed:', id, err); out = { status: 'error', data: null, error: String(err) }; }
    }
    if (out.status !== 'loading') cache.set(id, out);
    return out;
  }

  function runDraw(name, el) {
    const d = draws.get(name);
    if (!d) return;
    try {
      if (typeof d === 'function') { d(el); return; }
      let set = mounted.get(el);
      if (!set) { set = new Set(); mounted.set(el, set); }
      if (!set.has(name)) { set.add(name); if (d.mount) d.mount(el); }
      if (d.update) d.update(el);
    } catch (err) { console.error('[dash] drawing failed:', name, err); }
  }

  function drawName(name) {
    document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => runDraw(name, el));
  }

  // Only drawings in the visible tab (plus anything outside tabs) are drawn; hidden tabs are drawn when opened,
  // so charts are measured at their real width.
  function visible(el) { const p = el.closest('[data-tabpanel]'); return !p || !p.hidden; }
  function drawAll() {
    for (const name of draws.keys()) {
      document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => { if (visible(el)) runDraw(name, el); });
    }
    for (const fn of dataHooks) { try { fn(); } catch (err) { console.error('[dash] onData failed:', err); } }
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; drawAll(); });
  }

  window.dash = {
    calc(id, def) { calcs.set(id, { inputs: def.inputs || [], fn: def.fn }); cache.delete(id); },
    data,
    draw(name, def) {
      if (def === undefined) { drawName(name); return; }
      draws.set(name, def);
    },
    params() { return { ...params }; },
    setParams(patch) {
      params = { ...params, ...patch };
      try { sessionStorage.setItem('isc-params', JSON.stringify(params)); } catch (e) { /* storage unavailable */ }
      cache = new Map();
      schedule();
    },
    onData(fn) { dataHooks.push(fn); },
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) { location.hash = id; } },
    redraw: schedule,
  };

  // Redraw when a tab becomes visible and when the window is resized (charts size to their container).
  // (Only the tab panels are watched: drawings toggle `hidden` on their own tooltips.)
  const watchTabs = () => {
    const mo = new MutationObserver(schedule);
    document.querySelectorAll('[data-tabpanel]').forEach((p) => mo.observe(p, { attributes: true, attributeFilter: ['hidden'] }));
  };
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(schedule, 150); });

  // Load every dataset once: each school's roster, submissions and validation findings (see calcs.js).
  function load() {
    const DATASETS = window.DASH_DATASETS || Object.values(window.ISC_SCHOOLS || {}).flatMap((S) => [S.students, S.submissions, S.validation]);
    for (const id of DATASETS) datasets.set(id, { status: 'loading', data: null });
    watchTabs();
    schedule();
    DATASETS.forEach((id) => {
      fetch(`data/${id}.json`, { cache: 'no-cache' })
        .then((r) => { if (!r.ok) throw new Error(r.status + ' ' + r.statusText); return r.json(); })
        .then((rows) => { datasets.set(id, { status: 'ok', data: rows }); cache = new Map(); schedule(); })
        .catch((err) => { console.error('[dash] could not load dataset', id, err); datasets.set(id, { status: 'error', data: null }); cache = new Map(); schedule(); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else setTimeout(load, 0);
})();
