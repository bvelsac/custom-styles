/*!
 * viewmaster.js 1.0.0 — draaiwiel-keuzelijst voor invoervelden
 * https://github.com/bvelsac/custom-styles/tree/main/viewmaster-wiel
 *
 * Gebruik:  <link rel="stylesheet" href="viewmaster.css">
 *           <script src="viewmaster.js" defer></script>
 *           <input class="viewmaster" data-vm="spreker">
 * Zie README.md voor configuratie, opties, events en API.
 */
(function (global, doc) {
  'use strict';
  if (global.Viewmaster) return;

  const VERSION = '1.0.0';
  const SCRIPT = doc.currentScript;

  /* ---------- Standaardopties ---------- */

  const DEFAULTS = {
    wrap: false,            // schijf draait door: na de laatste waarde volgt de eerste
    step: 'auto',           // graden tussen twee waarden; 'auto' = afgeleid van lettergrootte en straal
    visible: 72,            // maximale hoek (graden) boven/onder 21 uur die nog getoond wordt
    radius: 190,            // straal van de schijf in px
    inset: 26,              // afstand van de waarden tot de rand van de schijf in px
    decor: true,            // Memphis-confetti op de schijf
    fold: true,             // accentongevoelig zoeken (Noel vindt Noël)
    clearable: true,        // Backspace/Delete in een leeg, open veld maakt het veld leeg
    locale: null,           // opmaak van getallen bij range; standaard de lang van de pagina
    grouping: false,        // duizendtallen groeperen bij range
    items: null,            // bron: array van strings of {label, value}
    range: null,            // bron: [min, max, stap] of "min max stap"
    src: null,              // bron: URL die JSON teruggeeft
    valueTarget: null,      // CSS-selector van een veld dat item.value krijgt (bv. een hidden input)
    emptyText: 'geen overeenkomst',
    loadingText: 'laden…'
  };

  const SOURCE_KEYS = ['items', 'range', 'src'];

  const ATTR_TYPES = {
    wrap: 'bool', step: 'step', visible: 'num', radius: 'num', inset: 'num',
    decor: 'bool', fold: 'bool', clearable: 'bool', locale: 'str', grouping: 'bool',
    items: 'items', range: 'str', src: 'str', valueTarget: 'str',
    emptyText: 'str', loadingText: 'str'
  };

  const DECOR =
    '<circle cx="262" cy="70" r="7" style="fill:var(--vm-c3)"/>' +
    '<circle cx="300" cy="128" r="4" style="fill:var(--vm-c2)"/>' +
    '<polygon points="330,182 344,208 316,208" style="fill:var(--vm-c4)"/>' +
    '<rect x="236" y="238" width="14" height="14" style="fill:var(--vm-c5)" transform="rotate(22 243 245)"/>' +
    '<circle cx="318" cy="268" r="6" style="fill:var(--vm-c1)"/>' +
    '<path d="M252 316 q12 -14 24 0 q12 14 24 0" style="fill:none;stroke:var(--vm-c2);stroke-width:4"/>' +
    '<circle cx="196" cy="336" r="5" style="fill:var(--vm-c4)"/>' +
    '<rect x="286" y="88" width="9" height="9" style="fill:var(--vm-c1)"/>' +
    '<polygon points="212,44 224,66 200,66" style="fill:var(--vm-c2)"/>' +
    '<circle cx="168" cy="52" r="4" style="fill:var(--vm-c5)"/>' +
    '<path d="M330 96 q14 10 0 20" style="fill:none;stroke:var(--vm-c3);stroke-width:4"/>' +
    '<circle cx="352" cy="240" r="4" style="fill:var(--vm-c3)"/>' +
    '<rect x="150" y="316" width="11" height="11" style="fill:var(--vm-c2)" transform="rotate(30 155 321)"/>' +
    '<circle cx="238" cy="150" r="3" style="fill:var(--vm-c4)"/>' +
    '<circle cx="190" cy="190" r="150" style="fill:none;stroke:var(--vm-c1);stroke-width:2"/>' +
    '<circle cx="190" cy="190" r="96" style="fill:none;stroke:var(--vm-c3);stroke-width:2"/>' +
    '<circle cx="190" cy="190" r="9" style="fill:var(--vm-c5)"/>';

  /* ---------- Gedeelde toestand ---------- */

  const config = { defaults: {}, lists: {} };
  const controllers = new Map();
  const jsonCache = new Map();
  let selector = '.viewmaster';
  let observer = null;
  const reduceMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- Hulpfuncties ---------- */

  const warn = (...a) => console.warn('[viewmaster]', ...a);
  const mod = (i, n) => ((i % n) + n) % n;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const attrName = k => 'data-vm-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
  const isFalse = v => /^(false|0|no|nee|off)$/i.test(String(v).trim());
  const foldText = (s, on) => {
    s = String(s).toLowerCase();
    return on ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s;
  };
  const pick = o => {
    const r = {};
    if (o) for (const k in o) if (o[k] !== undefined) r[k] = o[k];
    return r;
  };
  const el = (tag, cls) => { const e = doc.createElement(tag); if (cls) e.className = cls; return e; };

  function fetchJSON(url) {
    if (!jsonCache.has(url)) {
      const p = fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then(r => { if (!r.ok) throw new Error(r.status + ' ' + r.statusText); return r.json(); });
      p.catch(() => jsonCache.delete(url));
      jsonCache.set(url, p);
    }
    return jsonCache.get(url);
  }

  function decimals(x) {
    const s = String(x), p = s.indexOf('.');
    return p < 0 ? 0 : s.length - p - 1;
  }

  function normItems(list) {
    if (list && !Array.isArray(list) && Array.isArray(list.items)) list = list.items;
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const x of list) {
      if (x == null) continue;
      if (typeof x === 'object') {
        const label = x.label != null ? x.label : x.value;
        if (label == null) continue;
        out.push({ label: String(label), value: String(x.value != null ? x.value : label), data: x });
      } else {
        out.push({ label: String(x), value: String(x), data: x });
      }
    }
    return out;
  }

  function rangeItems(r, locale, grouping) {
    if (typeof r === 'string') r = r.trim().split(/[\s:;]+/).map(Number);
    const min = +r[0], max = +r[1], st = +(r[2] == null ? 1 : r[2]);
    if (!(st > 0) || isNaN(min) || isNaN(max) || max < min) { warn('ongeldige range', r); return []; }
    const dec = Math.max(decimals(st), decimals(min));
    const n = Math.round((max - min) / st);
    const fmt = new Intl.NumberFormat(locale || doc.documentElement.lang || undefined,
      { minimumFractionDigits: 0, maximumFractionDigits: dec, useGrouping: !!grouping });
    const out = [];
    for (let i = 0; i <= n; i++) {
      const v = +(min + i * st).toFixed(dec);
      out.push({ label: fmt.format(v), value: String(v), data: v });
    }
    return out;
  }

  function fromAttrs(input) {
    const o = {};
    for (const k in ATTR_TYPES) {
      const n = attrName(k);
      if (!input.hasAttribute(n)) continue;
      const v = input.getAttribute(n).trim(), t = ATTR_TYPES[k];
      if (t === 'bool') o[k] = !isFalse(v);
      else if (t === 'num') { const f = parseFloat(v); if (!isNaN(f)) o[k] = f; }
      else if (t === 'step') o[k] = (v === '' || v === 'auto') ? 'auto' : parseFloat(v);
      else if (t === 'items') {
        if (v.charAt(0) === '[') {
          try { o[k] = JSON.parse(v); } catch (e) { warn('data-vm-items is geen geldige JSON', input); }
        } else o[k] = v.split('|').map(s => s.trim()).filter(Boolean);
      } else o[k] = v;
    }
    return o;
  }

  /* Volgorde van voorrang (laag → hoog):
     standaard < config.defaults < config.lists[naam] < data-vm-*-attributen < JS-opties.
     De bron (items / range / src) komt in zijn geheel uit de hoogste laag die er een opgeeft;
     zonder bron wordt een gekoppelde <datalist> gebruikt. */
  function resolve(input, js) {
    const name = input.getAttribute('data-vm');
    let named = null;
    if (name) {
      named = config.lists[name] || null;
      if (!named) warn('lijst "' + name + '" staat niet in de configuratie', input);
    }
    const attrs = fromAttrs(input);
    const o = Object.assign({}, DEFAULTS, pick(config.defaults), pick(named), pick(attrs), pick(js));
    SOURCE_KEYS.forEach(k => { o[k] = null; });
    o.base = null;
    for (const L of [js, attrs, named, config.defaults]) {
      if (L && SOURCE_KEYS.some(k => L[k] != null)) {
        SOURCE_KEYS.forEach(k => { o[k] = L[k] != null ? L[k] : null; });
        o.base = L.base || null;
        break;
      }
    }
    o.name = name;
    return o;
  }

  /* ---------- Eén wiel per invoerveld ---------- */

  function create(input, jsOpts) {
    let js = Object.assign({}, jsOpts);
    let o = null;
    let items = [];
    let datalist = null;
    let ov = null, clip = null, disc = null, none = null, live = null, pool = [];
    let drag = null;
    let blurTimer = 0;

    const S = {
      open: false, q: '', list: [], pos: 0, target: 0, raf: 0, acc: 0,
      done: input.value, item: null, loading: false, token: 0, muted: false,
      lastIdx: null, step: null, half: 9, fs: 14
    };

    const saved = {
      list: input.getAttribute('list'),
      autocomplete: input.getAttribute('autocomplete'),
      spellcheck: input.getAttribute('spellcheck')
    };

    if (saved.list) {
      const dl = doc.getElementById(saved.list);
      if (dl) datalist = Array.from(dl.options).map(op => ({ label: op.label || op.value, value: op.value }));
      input.removeAttribute('list');   // geen native suggesties naast het wiel
    }
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'both');
    input.setAttribute('aria-expanded', 'false');
    input.classList.add('vm-ready');

    /* -- waarden -- */

    function target() {
      if (!o || !o.valueTarget) return null;
      try { return doc.querySelector(o.valueTarget); } catch (e) { warn('ongeldige valueTarget', o.valueTarget); return null; }
    }

    function writeTarget() {
      const v = S.item ? S.item.value : '';
      input.dataset.vmValue = v;
      const t = target();
      if (t) t.value = v;
    }

    function findItem(v) {
      if (v == null || v === '') return null;
      v = String(v);
      return items.find(x => x.label === v) || items.find(x => x.value === v) || null;
    }

    function applyItems(list, failed) {
      items = list;
      for (const it of items) it.key = foldText(it.label, o.fold);
      if (!failed) {
        let it = findItem(S.done);
        if (!it && !S.done) { const t = target(); if (t && t.value) it = items.find(x => x.value === t.value) || null; }
        if (!it && S.done) warn('waarde "' + S.done + '" staat niet in de lijst en is gewist', input);
        S.item = it;
        S.done = it ? it.label : '';
        if (!S.open) input.value = S.done;
        writeTarget();
      }
      if (S.open) { filter(); S.pos = S.target = 0; place(); }
    }

    function load() {
      const token = ++S.token;
      S.loading = false;
      if (o.items) return applyItems(normItems(o.items));
      if (o.range) return applyItems(rangeItems(o.range, o.locale, o.grouping));
      if (o.src) {
        let url;
        try { url = new URL(o.src, o.base || doc.baseURI).href; } catch (e) { warn('ongeldige src', o.src); return applyItems([], true); }
        S.loading = true;
        items = [];
        fetchJSON(url).then(j => {
          if (token !== S.token) return;
          S.loading = false;
          applyItems(normItems(j));
        }).catch(err => {
          if (token !== S.token) return;
          S.loading = false;
          console.error('[viewmaster] kon ' + url + ' niet laden:', err);
          applyItems([], true);
        });
        return;
      }
      applyItems(datalist ? normItems(datalist) : []);
    }

    function filter() {
      const q = foldText(S.q, o.fold);
      S.list = q ? items.filter(it => it.key.startsWith(q)) : items;
    }

    function activeIndex() {
      const N = S.list.length;
      if (!N) return -1;
      const r = Math.round(S.target);
      return o.wrap ? mod(r, N) : clamp(r, 0, N - 1);
    }

    /* -- overlay -- */

    function ensureOverlay() {
      if (ov) return;
      const R = o.radius;
      ov = el('div', 'vm-overlay');
      clip = el('div', 'vm-clip');
      Object.assign(clip.style, { left: '0px', top: -R + 'px', width: R + 'px', height: 2 * R + 'px' });
      disc = el('div', 'vm-disc');
      Object.assign(disc.style, { width: 2 * R + 'px', height: 2 * R + 'px' });
      if (o.decor) disc.innerHTML = '<svg width="' + 2 * R + '" height="' + 2 * R + '" viewBox="0 0 380 380" aria-hidden="true">' + DECOR + '</svg>';
      clip.appendChild(disc);
      ov.appendChild(clip);
      ov.appendChild(el('div', 'vm-arrow'));
      none = el('div', 'vm-none');
      none.style.display = 'none';
      ov.appendChild(none);
      live = el('div', 'vm-live');
      live.setAttribute('aria-live', 'polite');
      ov.appendChild(live);
      pool = [];
      S.step = null;
      ov.addEventListener('mousedown', e => e.preventDefault());     // focus blijft in het veld
      ov.addEventListener('wheel', onWheel, { passive: false });
      ov.addEventListener('pointerdown', onPointerDown);
      disc.addEventListener('pointermove', onPointerMove);
      disc.addEventListener('pointerup', onPointerUp);
      disc.addEventListener('pointercancel', onPointerUp);
      doc.body.appendChild(ov);
    }

    function growPool(n) {
      while (pool.length < n) {
        const e = el('div', 'vm-slot');
        e.style.display = 'none';
        ov.insertBefore(e, none);
        pool.push(e);
      }
    }

    function measure() {
      if (!ov) return;
      const r = input.getBoundingClientRect(), cs = getComputedStyle(input);
      ov.style.left = (r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)) + 'px';
      ov.style.top = (r.top + r.height / 2) + 'px';
      ov.style.fontFamily = cs.fontFamily;
      S.fs = parseFloat(cs.fontSize) || 14;
      const step = (o.step === 'auto' || !(o.step > 0))
        ? (S.fs * 1.3 + 4) / Math.max(40, o.radius - o.inset) * 180 / Math.PI
        : o.step;
      if (step !== S.step) {
        S.step = step;
        S.half = Math.max(1, Math.ceil(o.visible / step));
        growPool(2 * S.half + 1);
      }
    }

    function hide(e) { e.style.display = 'none'; e.dataset.raw = ''; }

    function place() {
      if (!ov) return;
      const N = S.list.length, R = o.radius, RS = R - o.inset, STEP = S.step, VIS = o.visible;
      const base = Math.round(S.pos);
      const qlen = foldText(S.q, o.fold).length;
      let lo = -S.half, hi = S.half;
      if (N && N < 2 * S.half + 1) { lo = -Math.floor((N - 1) / 2); hi = lo + N - 1; }

      for (let k = 0; k < pool.length; k++) {
        const e = pool[k], off = lo + k, raw = base + off;
        if (!N || off > hi || (!o.wrap && (raw < 0 || raw >= N))) { hide(e); continue; }
        const da = (raw - S.pos) * STEP, d = Math.abs(da);
        if (d > VIS) { hide(e); continue; }
        const idx = o.wrap ? mod(raw, N) : raw;
        const it = S.list[idx], a = (180 + da) * Math.PI / 180, t = d / VIS;
        e.style.display = '';
        e.style.left = (R + RS * Math.cos(a)) + 'px';
        e.style.top = (-RS * Math.sin(a)) + 'px';
        e.style.fontSize = (S.fs * (1 - 0.22 * t)).toFixed(2) + 'px';
        e.style.maxWidth = Math.max(40, RS - 4 - R * 0.4 * t) + 'px';
        e.dataset.raw = raw;
        if (d < STEP / 2) {
          e.className = 'vm-slot vm-act';
          e.innerHTML = qlen
            ? '<b class="vm-typed">' + esc(it.label.slice(0, qlen)) + '</b>' + esc(it.label.slice(qlen))
            : '<span class="vm-sel">' + esc(it.label) + '</span>';
        } else {
          const more = o.wrap || (raw > base ? raw < N - 1 : raw > 0);
          e.className = 'vm-slot' + (more && d > VIS - STEP * 2.2 ? ' vm-far' : '');
          e.textContent = it.label;
        }
      }

      if (!N) {
        const g = pool[0];
        if (S.q && g) {
          g.style.display = '';
          g.className = 'vm-slot vm-act';
          g.style.left = o.inset + 'px';
          g.style.top = '0px';
          g.style.fontSize = S.fs + 'px';
          g.style.maxWidth = (RS - 4) + 'px';
          g.dataset.raw = '';
          g.innerHTML = '<b class="vm-typed">' + esc(S.q) + '</b>';
        }
        const ang = (S.q ? 180 + STEP * 2 : 180) * Math.PI / 180;
        const msg = S.loading ? o.loadingText : o.emptyText;
        none.textContent = msg;
        none.style.display = '';
        none.style.left = (R + RS * Math.cos(ang)) + 'px';
        none.style.top = (-RS * Math.sin(ang)) + 'px';
        if (live.textContent !== msg) live.textContent = msg;
        S.lastIdx = null;
      } else {
        none.style.display = 'none';
        const ai = activeIndex();
        if (ai !== S.lastIdx && Math.abs(S.target - S.pos) < 0.01) {
          S.lastIdx = ai;
          live.textContent = S.list[ai].label;
        }
      }
      disc.style.transform = 'rotate(' + (S.pos * STEP) + 'deg)';
    }

    /* -- beweging -- */

    function tick() {
      S.raf = 0;
      const d = S.target - S.pos;
      if (Math.abs(d) < 0.002 || reduceMotion) {
        S.pos = S.target;
        if (o.wrap && S.list.length) S.pos = S.target = mod(S.pos, S.list.length);
        place();
        return;
      }
      S.pos += d * 0.28;
      place();
      S.raf = requestAnimationFrame(tick);
    }
    function animate() { if (!S.raf) S.raf = requestAnimationFrame(tick); }
    function cancelAnim() { if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } }

    function move(n) {
      const N = S.list.length;
      if (!N) return;
      const p = S.target + n;
      S.target = o.wrap ? p : clamp(p, 0, N - 1);
      animate();
    }

    function goTo(raw) {
      const N = S.list.length;
      if (!N) return;
      S.target = o.wrap ? raw : clamp(raw, 0, N - 1);
      animate();
    }

    function jump(idx) {
      const N = S.list.length;
      if (!N) return;
      const cur = Math.round(S.target);
      goTo(o.wrap ? cur + (idx - mod(cur, N)) : idx);
    }

    function snap() {
      if (!S.list.length) return;
      goTo(Math.round(S.pos));
    }

    /* -- openen en sluiten -- */

    function open() {
      if (S.open || input.disabled || input.readOnly) return;
      clearTimeout(blurTimer);
      ensureOverlay();
      S.open = true;
      S.q = '';
      filter();
      measure();
      const i = S.item ? S.list.indexOf(S.item) : -1;
      S.pos = S.target = i > -1 ? i : 0;
      S.lastIdx = null;
      input.value = '';
      input.classList.add('vm-open');
      input.setAttribute('aria-expanded', 'true');
      ov.classList.add('vm-show');
      global.addEventListener('scroll', measure, true);
      global.addEventListener('resize', measure);
      place();
      emit('viewmaster:open');
    }

    function close(keep) {
      if (!S.open) return;
      cancelAnim();
      let changed = false;
      if (keep && S.list.length) {
        const it = S.list[activeIndex()];
        if (it && (!S.item || it.value !== S.item.value || it.label !== S.item.label)) {
          S.item = it;
          S.done = it.label;
          changed = true;
        }
      }
      S.open = false;
      S.q = '';
      drag = null;
      ov.classList.remove('vm-show', 'vm-dragging');
      input.classList.remove('vm-open', 'vm-typing');
      input.setAttribute('aria-expanded', 'false');
      global.removeEventListener('scroll', measure, true);
      global.removeEventListener('resize', measure);
      input.value = S.done;
      writeTarget();
      if (changed) notify();
      emit('viewmaster:close');
    }

    function clearValue() {
      const had = !!S.item;
      S.item = null;
      S.done = '';
      close(false);
      if (had) notify();
    }

    function notify() {
      S.muted = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      S.muted = false;
      emit('viewmaster:select', {
        label: S.done,
        value: S.item ? S.item.value : '',
        item: S.item ? S.item.data : null
      });
    }

    function emit(type, detail) {
      input.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: detail || null }));
    }

    /* -- events op het invoerveld -- */

    const ARROWS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

    function onKeyDown(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      const k = e.key;
      if (!S.open) {
        if (k in ARROWS || k === 'PageDown' || k === 'PageUp') { e.preventDefault(); open(); return; }
        if (k.length === 1) { open(); return; }                     // het teken landt in het lege veld
        if (k !== 'Backspace' && k !== 'Delete') return;
        open();                                                      // Backspace/Delete: openen en leegmaken
        if (!S.open) return;
      }
      if (k in ARROWS) { e.preventDefault(); move(ARROWS[k]); }
      else if (k === 'PageDown') { e.preventDefault(); move(S.half); }
      else if (k === 'PageUp') { e.preventDefault(); move(-S.half); }
      else if (k === 'Home') { e.preventDefault(); jump(0); }
      else if (k === 'End') { e.preventDefault(); jump(S.list.length - 1); }
      else if (k === 'Enter') { e.preventDefault(); close(true); }
      else if (k === 'Escape') { e.preventDefault(); close(false); }
      else if (k === 'Tab') close(true);
      else if ((k === 'Backspace' || k === 'Delete') && input.value === '' && o.clearable) {
        e.preventDefault();
        clearValue();
      }
    }

    function onInput() {
      if (S.muted) return;
      if (!S.open) { const v = input.value; open(); input.value = v; }
      S.q = input.value;
      filter();
      cancelAnim();
      S.pos = S.target = 0;
      S.lastIdx = null;
      input.classList.toggle('vm-typing', S.q.length > 0);
      place();
    }

    function onWheel(e) {
      if (!S.open) {
        if (doc.activeElement !== input) return;     // de pagina scrollt gewoon over een veld zonder focus
        e.preventDefault();
        open();
        return;
      }
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= 300;
      S.acc += dy;
      while (S.acc > 34) { S.acc -= 34; move(1); }
      while (S.acc < -34) { S.acc += 34; move(-1); }
    }

    function onClick() { if (!S.open) open(); }
    function onPaste() { if (!S.open) open(); }
    function onBlur() {
      clearTimeout(blurTimer);
      blurTimer = setTimeout(() => { if (S.open && doc.activeElement !== input) close(true); }, 120);
    }
    function onReset() {
      setTimeout(() => { S.done = input.value; S.item = null; if (!S.loading) applyItems(items); }, 0);
    }

    /* -- slepen en klikken op de schijf -- */

    function center() { const r = ov.getBoundingClientRect(); return { x: r.left + o.radius, y: r.top }; }
    function angle(e, c) { return Math.atan2(c.y - e.clientY, e.clientX - c.x) * 180 / Math.PI; }

    function onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const slot = e.target.closest('.vm-slot'), onDisc = e.target.closest('.vm-disc');
      if (!slot && !onDisc) return;
      e.preventDefault();
      try { disc.setPointerCapture(e.pointerId); } catch (_) { /* niet ondersteund */ }
      const c = center();
      drag = { id: e.pointerId, c, last: angle(e, c), sum: 0, p0: S.pos, slot, x: e.clientX, y: e.clientY, moved: false };
    }

    function onPointerMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
        drag.moved = true;
        cancelAnim();
        ov.classList.add('vm-dragging');
      }
      const a = angle(e, drag.c);
      let d = a - drag.last;
      if (d > 180) d -= 360; else if (d < -180) d += 360;
      drag.last = a;
      drag.sum += d;
      const N = S.list.length;
      if (!N) return;
      const p = drag.p0 - drag.sum / S.step;
      S.pos = S.target = o.wrap ? p : clamp(p, -0.5, N - 0.5);
      place();
    }

    function onPointerUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      ov.classList.remove('vm-dragging');
      try { disc.releasePointerCapture(e.pointerId); } catch (_) { /* al vrijgegeven */ }
      if (d.moved) { snap(); return; }
      if (e.type !== 'pointerup' || !d.slot || d.slot.dataset.raw === '') return;
      const raw = +d.slot.dataset.raw, N = S.list.length;
      const same = o.wrap ? mod(raw, N) === activeIndex() : raw === activeIndex();
      if (same) close(true); else goTo(raw);
    }

    /* -- levenscyclus -- */

    function reload(more) {
      if (more) js = Object.assign(js, more);
      if (S.open) close(false);
      o = resolve(input, js);
      if (ov) { ov.remove(); ov = null; pool = []; }
      load();
    }

    function destroy() {
      if (S.open) close(false);
      cancelAnim();
      clearTimeout(blurTimer);
      S.token++;
      if (ov) ov.remove();
      ov = null;
      input.removeEventListener('keydown', onKeyDown);
      input.removeEventListener('input', onInput);
      input.removeEventListener('wheel', onWheel);
      input.removeEventListener('click', onClick);
      input.removeEventListener('paste', onPaste);
      input.removeEventListener('blur', onBlur);
      if (input.form) input.form.removeEventListener('reset', onReset);
      if (saved.list) input.setAttribute('list', saved.list);
      for (const a of ['autocomplete', 'spellcheck']) {
        if (saved[a] == null) input.removeAttribute(a); else input.setAttribute(a, saved[a]);
      }
      ['role', 'aria-autocomplete', 'aria-expanded'].forEach(a => input.removeAttribute(a));
      input.classList.remove('vm-ready', 'vm-open', 'vm-typing');
      controllers.delete(input);
    }

    input.addEventListener('keydown', onKeyDown);
    input.addEventListener('input', onInput);
    input.addEventListener('wheel', onWheel, { passive: false });
    input.addEventListener('click', onClick);
    input.addEventListener('paste', onPaste);
    input.addEventListener('blur', onBlur);
    if (input.form) input.form.addEventListener('reset', onReset);

    o = resolve(input, js);
    load();

    return {
      input,
      get options() { return Object.assign({}, o); },
      get items() { return items.map(it => it.data); },
      get label() { return S.done; },
      get value() { return S.item ? S.item.value : ''; },
      get isOpen() { return S.open; },
      open,
      close: (keep = true) => close(keep),
      setValue(v) {
        if (S.loading) { S.done = v == null ? '' : String(v); return true; }
        const it = findItem(v);
        if (!it && v != null && v !== '') return false;
        S.item = it;
        S.done = it ? it.label : '';
        if (!S.open) input.value = S.done;
        writeTarget();
        return true;
      },
      setItems(list) { js.items = list; js.range = undefined; js.src = undefined; reload(); },
      reload: more => reload(more),
      destroy
    };
  }

  /* ---------- Publieke API ---------- */

  function configure(cfg, base) {
    if (!cfg) return;
    if (cfg.defaults) Object.assign(config.defaults, cfg.defaults);
    if (cfg.lists) {
      for (const name in cfg.lists) {
        let L = cfg.lists[name];
        L = Array.isArray(L) ? { items: L } : Object.assign({}, L);
        if (base && L.src && !L.base) L.base = base;
        config.lists[name] = L;
      }
    }
    controllers.forEach(c => c.reload());
  }

  function load(url) {
    const abs = new URL(url, doc.baseURI).href;
    return fetchJSON(abs).then(cfg => configure(cfg, abs));
  }

  function attach(input, opts) {
    if (!input || input.tagName !== 'INPUT') throw new TypeError('Viewmaster.attach verwacht een <input>-element');
    let c = controllers.get(input);
    if (c) { if (opts) c.reload(opts); return c; }
    c = create(input, opts);
    controllers.set(input, c);
    return c;
  }

  function init(root) {
    root = root || doc;
    const found = [];
    if (root.matches && root.matches(selector)) found.push(root);
    if (root.querySelectorAll) root.querySelectorAll(selector).forEach(n => found.push(n));
    return found.filter(n => n.tagName === 'INPUT').map(n => attach(n));
  }

  function observe() {
    if (observer || !global.MutationObserver) return;
    observer = new MutationObserver(muts => {
      let removed = false;
      for (const m of muts) {
        m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.classList.contains('vm-overlay')) init(n); });
        if (m.removedNodes.length) removed = true;
      }
      if (removed) controllers.forEach((c, input) => { if (!input.isConnected) c.destroy(); });
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
  }

  let resolveReady;
  const ready = new Promise(r => { resolveReady = r; });

  let booted = false;

  function boot() {
    if (booted) return;
    booted = true;
    const auto = !(SCRIPT && SCRIPT.hasAttribute('data-auto') && isFalse(SCRIPT.getAttribute('data-auto')));
    doc.querySelectorAll('script[type="application/json"]#viewmaster-config, script[type="application/json"][data-viewmaster-config]')
      .forEach(s => {
        try { configure(JSON.parse(s.textContent)); }
        catch (e) { console.error('[viewmaster] ongeldige inline configuratie', e); }
      });
    const url = SCRIPT && SCRIPT.getAttribute('data-config');
    const pending = url
      ? load(url).catch(e => console.error('[viewmaster] kon configuratie ' + url + ' niet laden:', e))
      : Promise.resolve();
    pending.then(() => {
      if (auto) { init(doc); observe(); }
      resolveReady(global.Viewmaster);
    });
  }

  global.Viewmaster = {
    version: VERSION,
    configure,
    load,
    attach,
    detach(input) { const c = controllers.get(input); if (c) c.destroy(); },
    get(input) { return controllers.get(input) || null; },
    init,
    observe,
    ready,
    get selector() { return selector; },
    set selector(s) { selector = s; }
  };

  /* Opstarten na DOMContentLoaded, zodat scripts die ná dit bestand komen (ook met defer)
     nog Viewmaster.selector kunnen zetten of configure() kunnen aanroepen. */
  if (doc.readyState === 'complete') boot();
  else {
    doc.addEventListener('DOMContentLoaded', boot, { once: true });
    global.addEventListener('load', boot, { once: true });
  }
})(window, document);
