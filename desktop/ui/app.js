/* =========================================================
   Binkx Browse — browser UI logic
   ========================================================= */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const api = window.bloom || {
  // fallback so the UI can be previewed in a normal browser
  minimize() {}, maximize() {}, close() {}, fullscreen() {}, devtools() {},
  openFile() {}, showInFolder() {}, clearData: async () => true, systemDark: async () => false,
  suggest: async () => [], appInfo: async () => ({ version: '1.1.0', isUpdate: false, blocked: 0 }), setPrefs() {}, relaunch() {},
  pickUpdate: async () => null, peekUpdate: async () => null, installUpdate: async () => ({ ok: false, reason: 'Preview only' }), resetUpdate: async () => true,
  onUpdateFound() {}, onPopupBlocked() {}, wipeGhost: async () => true, googleSignIn: async () => ({ ok: false, reason: 'Preview' }), saveShared: async () => '', deviceName: async () => 'Preview PC', onWinState() {}, onOpenTab() {}, onSearch() {}, onShortcut() {},
  onDownload() {}, onThemeChanged() {}
};
const IS_ELECTRON = !!window.bloom;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('bloom:' + (BX_PROFILE > 1 ? 'p' + BX_PROFILE + ':' : '') + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bloom:' + (BX_PROFILE > 1 ? 'p' + BX_PROFILE + ':' : '') + k, JSON.stringify(v)); } catch {} }
};

/* ---------------- motion: real spring curves ---------------- */
function springEasing(zeta, omega = 14, samples = 64) {
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const T = Math.log(500) / (zeta * omega);
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * T;
    const x = 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + (zeta * omega / wd) * Math.sin(wd * t));
    pts.push(i === samples ? '1' : x.toFixed(4));
  }
  return `linear(${pts.join(', ')})`;
}
const SPRING = springEasing(0.74); // one style everywhere: smooth with a slight bounce       // ~8% overshoot — "overshoot slightly then settle"
const SPRING_SOFT = springEasing(0.75);  // ~3% overshoot
if (CSS.supports('transition-timing-function', SPRING)) {
  document.documentElement.style.setProperty('--spring', SPRING);
  document.documentElement.style.setProperty('--spring-soft', SPRING_SOFT);
}
const springOk = CSS.supports('transition-timing-function', SPRING);
const SPRING_SUBTLE = SPRING;
let EASE_SPRING = springOk ? SPRING : 'cubic-bezier(.34,1.56,.64,1)';
let MOTION_SCALE = 1; // 0 = animations off

// Settings → Animations: bouncy / subtle / off
function applyMotion(mode) {
  const root = document.documentElement;
  root.classList.toggle('no-motion', mode === 'off');
  MOTION_SCALE = mode === 'off' ? 0 : 1;
  const curve = SPRING;
  if (springOk) {
    EASE_SPRING = curve;
    root.style.setProperty('--spring', curve);
    root.style.setProperty('--spring-soft', mode === 'subtle' ? SPRING_SUBTLE : SPRING_SOFT);
  }
}
const dur = (ms) => Math.max(1, ms * MOTION_SCALE);

// open: overshoot past the resting spot, then settle
function springIn(el, from, d = 460) {
  el.hidden = false;
  return el.animate([from, { transform: 'none', opacity: 1 }], { duration: dur(d), easing: EASE_SPRING });
}
// close: little anticipation bounce the other way, then away
function springOut(el, bounce, to, d = 320) {
  const a = el.animate([
    { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,0,.4,1)' },
    { ...bounce, offset: 0.3, easing: 'cubic-bezier(.5,0,.9,.5)' },
    to
  ], { duration: dur(d), fill: 'forwards' });
  a.onfinish = () => { el.hidden = true; a.cancel(); };
  return a;
}

/* ---------------- expressive shapes ---------------- */
function blobPath(n, amp, R = 44, steps = 200) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = n ? R + amp * Math.cos(n * a) : R;
    const x = 50 + r * Math.cos(a - Math.PI / 2);
    const y = 50 + r * Math.sin(a - Math.PI / 2);
    d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return d + 'Z';
}
const SHAPES = [
  blobPath(8, 3.6, 45),   // cookie
  blobPath(4, 8, 41),     // clover
  blobPath(6, 5, 44),     // flower
  blobPath(12, 2.2, 46),  // sunny
  blobPath(5, 5.5, 43),   // pentaflower
  blobPath(0, 0, 47),     // circle
  blobPath(3, 6, 42),     // soft triangle
  blobPath(2, 5, 43)      // pill-ish
];
$('#brandPath').setAttribute('d', blobPath(6, 6, 42));
$('#errPath').setAttribute('d', blobPath(9, 4, 45));
const LOADER_PATH = blobPath(8, 6, 40);
const LOGO = window.BINKX_LOGO || {};
if (LOGO.b) document.documentElement.style.setProperty('--logo-b', `url(${LOGO.b})`);
const DOT_PATH = blobPath(5, 9, 38);

/* ---------------- colour system ---------------- */
// Google-y rainbow; each tab takes the next colour
const HUES = [
  { name: 'Blue', h: 217, s: 89 },
  { name: 'Red', h: 4, s: 81 },
  { name: 'Yellow', h: 44, s: 97 },
  { name: 'Green', h: 140, s: 60 },
  { name: 'Pink', h: 328, s: 80 },
  { name: 'Purple', h: 266, s: 72 },
  { name: 'Teal', h: 178, s: 70 },
  { name: 'Orange', h: 24, s: 95 }
];
const THEMES = [
  { id: 'rainbow', name: 'Rainbow' }, { id: 'living', name: 'Living' },
  { id: 'aurora', name: 'Aurora', hues: [[160, 65], [195, 80], [265, 60], [140, 55]] },
  { id: 'candy', name: 'Candy', hues: [[330, 80], [280, 65], [350, 85], [300, 60]] },
  { id: 'sunrise', name: 'Sunrise', hues: [[18, 90], [40, 95], [350, 80], [28, 90]] },
  { id: 'eden', name: 'Eden', h: 146, s: 55 }, { id: 'ocean', name: 'Ocean', h: 205, s: 85 },
  { id: 'berry', name: 'Berry', h: 330, s: 75 }, { id: 'sunset', name: 'Sunset', h: 18, s: 90 },
  { id: 'grape', name: 'Grape', h: 270, s: 65 }, { id: 'lemon', name: 'Lemon', h: 50, s: 95 },
  { id: 'mint', name: 'Mint', h: 165, s: 60 }, { id: 'cherry', name: 'Cherry', h: 355, s: 80 },
  { id: 'peach', name: 'Peach', h: 28, s: 90 }, { id: 'forest', name: 'Forest', h: 128, s: 45 },
  { id: 'teal', name: 'Teal', h: 182, s: 70 }, { id: 'indigo', name: 'Indigo', h: 232, s: 65 },
  { id: 'lavender', name: 'Lavender', h: 258, s: 50 }, { id: 'rose', name: 'Rose', h: 342, s: 55 },
  { id: 'graphite', name: 'Graphite', h: 220, s: 8 }
];
// swatch look for a theme (used by settings + onboarding)
const themeSwatchBg = (t) => t.id === 'living' ? 'radial-gradient(circle at 30% 28%, #ffd23f, transparent 52%), radial-gradient(circle at 76% 34%, #ff4da6, transparent 55%), radial-gradient(circle at 55% 82%, #24c1e0, #7b5cf0 75%)'
  : t.id === 'rainbow' ? 'conic-gradient(#4285f4, #ea4335, #fbbc04, #34a853, #4285f4)'
  : t.hues ? `conic-gradient(${t.hues.map(([h, s]) => hsl(h, s, 55)).join(', ')}, ${hsl(t.hues[0][0], t.hues[0][1], 55)})`
  : `linear-gradient(135deg, ${hsl(t.h, t.s, 45)} 50%, ${hsl(t.h, 90, 85)} 50%)`;

let isDark = false;
const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;

// OLED: true-black surfaces for night time (dark mode only)
function oledize(t, h) {
  if (!isDark || !settings.oled) return t;
  return Object.assign(t, { surface: '#000', c: hsl(h, 12, 5.5), ch: hsl(h, 10, 8.5), chh: hsl(h, 9, 12), secondaryContainer: hsl(h, 22, 15), container: hsl(h, 45, 20) },
    t.dimL ? { dimL: [h, 0, 0] } : { surfaceDim: '#000' });
}
function tones(h, s) { return oledize(baseTones(h, s), h); }
function baseTones(h, s) {
  const k = Math.min(1, s / 50); // quiet themes (Graphite) stay quiet
  const yellowish = h >= 35 && h <= 75;
  if (!isDark) {
    return {
      primary: hsl(h, Math.min(s, 85), yellowish ? 33 : 42),
      onPrimary: '#fff',
      container: hsl(h, 96 * Math.max(k, .25), yellowish ? 76 : 84),
      onContainer: hsl(h, 75, 17),
      secondaryContainer: hsl(h, 72 * k, 86),
      tertiary: hsl((h + 70) % 360, 60, 42),
      tertiaryContainer: hsl((h + 70) % 360, 85, 90),
      surface: hsl(h, 80 * k, 98.4),
      surfaceDim: hsl(h, 68 * k, 89),
      c: hsl(h, 72 * k, 94),
      ch: hsl(h, 62 * k, 90.5),
      chh: hsl(h, 52 * k, 86.5),
      onSurface: hsl(h, 18, 11),
      onSurfaceVariant: hsl(h, 10, 31),
      outline: hsl(h, 8, 50),
      outlineVariant: hsl(h, 16, 81)
    };
  }
  return {
    primary: hsl(h, Math.min(s, 90), 77),
    onPrimary: hsl(h, 80, 15),
    container: hsl(h, 64 * Math.max(k, .2), 33),
    onContainer: hsl(h, 90, 91),
    secondaryContainer: hsl(h, 40 * k, 27),
    tertiary: hsl((h + 70) % 360, 70, 78),
    tertiaryContainer: hsl((h + 70) % 360, 40, 28),
    surface: hsl(h, 30 * k, 11),
    surfaceDim: hsl(h, 36 * k, 7),
    c: hsl(h, 31 * k, 14.5),
    ch: hsl(h, 30 * k, 19),
    chh: hsl(h, 27 * k, 25),
    onSurface: hsl(h, 16, 91),
    onSurfaceVariant: hsl(h, 10, 75),
    outline: hsl(h, 8, 56),
    outlineVariant: hsl(h, 10, 30)
  };
}
// the brightest version of a hue that white text still reads on (dark mode uses its pale tones instead)
function vivid(h, s) {
  for (let l = 62; l > 30; l -= 2) {
    const a = (s / 100) * Math.min(l, 100 - l) / 100, k = (n) => (n + h / 30) % 12, f = (n) => { const v = l / 100 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
    if (1.05 / (.2126 * f(0) + .7152 * f(8) + .0722 * f(4) + .05) >= 3.7) return hsl(h, s, l);
  }
  return hsl(h, s, 32);
}
function applyTheme(h, s) {
  const t = tones(h, s);
  const r = document.documentElement.style;
  const sat = s < 20 ? s : Math.max(70, s);
  [['2', 48], ['3', -62]].forEach(([n, by]) => { const x = tones((h + by + 360) % 360, sat); r.setProperty('--a' + n, x.primary); r.setProperty('--a' + n + 'c', x.container); r.setProperty('--a' + n + 'on', x.onContainer); }); // companion colours
  r.setProperty('--g1', isDark ? t.primary : vivid(h, Math.min(sat, 88))); r.setProperty('--g2', isDark ? tones((h + 48) % 360, sat).primary : vivid((h + 48) % 360, Math.min(sat, 92)));
  r.setProperty('--primary', t.primary);
  r.setProperty('--on-primary', t.onPrimary);
  r.setProperty('--primary-container', t.container);
  r.setProperty('--on-primary-container', t.onContainer);
  r.setProperty('--secondary-container', t.secondaryContainer);
  r.setProperty('--tertiary', t.tertiary);
  r.setProperty('--tertiary-container', t.tertiaryContainer);
  r.setProperty('--surface', t.surface);
  r.setProperty('--surface-dim', t.surfaceDim);
  r.setProperty('--surface-container', t.c);
  r.setProperty('--surface-container-high', t.ch);
  r.setProperty('--surface-container-highest', t.chh);
  r.setProperty('--on-surface', t.onSurface);
  r.setProperty('--on-surface-variant', t.onSurfaceVariant);
  r.setProperty('--outline', t.outline);
  r.setProperty('--outline-variant', t.outlineVariant);
}
function themeHue(tab) {
  if (settings.theme === 'living') return (tab && BinkxLiving.hue(tab)) || (tab ? HUES[tab.hue] : HUES[0]);
  if (settings.theme === 'rainbow') return tab ? HUES[tab.hue] : HUES[0];
  const mt = THEMES.find((t) => t.id === settings.theme);
  if (mt && mt.hues) { const [h, s] = mt.hues[(tab ? tab.hue : 0) % mt.hues.length]; return { h, s }; }
  return THEMES.find((t) => t.id === settings.theme) || THEMES.find((t) => t.id === 'eden');
}
const THEME_VARS = ['--primary', '--on-primary', '--primary-container', '--on-primary-container', '--secondary-container', '--tertiary', '--tertiary-container',
  '--surface', '--surface-dim', '--surface-container', '--surface-container-high', '--surface-container-highest', '--on-surface', '--on-surface-variant', '--outline', '--outline-variant'];
function refreshTheme() {
  const cur = activeTab();
  document.documentElement.classList.toggle('ghost', !!(cur && cur.ghost));
  if (cur && cur.ghost) THEME_VARS.forEach((k) => document.documentElement.style.removeProperty(k)); // ghost palette lives in style.css
  else { const hs = themeHue(cur); applyTheme(hs.h, hs.s); }
  tabs.forEach(paintTab);
  if (typeof paintNextColour === 'function') paintNextColour();
}

/* ---------------- settings ---------------- */
const DEFAULT_SHORTCUTS = [
  { name: 'Google', url: 'https://www.google.com' },
  { name: 'YouTube', url: 'https://www.youtube.com' },
  { name: 'Gmail', url: 'https://mail.google.com' },
  { name: 'Maps', url: 'https://maps.google.com' },
  { name: 'Wikipedia', url: 'https://en.wikipedia.org' },
  { name: 'BBC', url: 'https://www.bbc.co.uk' }
];
const ENGINES = {
  google: { name: 'Google', url: 'https://www.google.com/search?q=' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
  ddg: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=' }
};
const settings = Object.assign({
  trKey: false, trLang: 'en', trAuto: false, trNever: [], trSites: [], trFx: true, 
  name: '',
  theme: 'rainbow',
  mode: 'system',
  engine: 'google',
  bookmarkBar: true,
  startup: 'continue',      // continue | newtab | page
  startupUrl: '',
  showHome: false,
  showClaude: true, ai: 'chatneo', lang: 'en', fest: 'auto', adblockStrict: false,
  compact: false,
  motion: 'bouncy',         // bouncy | subtle | off
  ntpGreeting: true,
  ntpShortcuts: true,
  ntpGlow: true,
  suggestions: true,
  countMe: true,
  defaultZoom: 0,
  confirmClose: true,
  // these ones are also used by the main process
  blockPopups: false,
  adblock: false,
  dnt: false,
  clearOnExit: false,
  askDownload: true,
  spellcheck: true,
  smoothScroll: true,
  hwAccel: true
}, store.get('settings', {}));
if ('restoreSession' in settings) { // migrate the v1.0 setting
  if (settings.restoreSession === false) settings.startup = 'newtab';
  delete settings.restoreSession;
}
const MAIN_PREFS = ['blockPopups', 'adblock', 'dnt', 'clearOnExit', 'askDownload', 'spellcheck', 'smoothScroll', 'hwAccel'];
if (settings.motion === 'subtle') settings.motion = 'bouncy'; // old mode folded into the single smooth style
function saveSettings() {
  store.set('settings', settings);
  const p = {};
  MAIN_PREFS.forEach((k) => { p[k] = settings[k]; });
  if (api.setPrefs) api.setPrefs(p);
}

let shortcuts = store.get('shortcuts', DEFAULT_SHORTCUTS);
let bookmarks = store.get('bookmarks', []);
let history = store.get('history', []);
let downloads = [];

/* ---------------- helpers ---------------- */
const faviconFor = (url) => {
  try { return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`; } catch { return ''; }
};
const searchUrl = (q) => (ENGINES[settings.engine] || ENGINES.google).url + encodeURIComponent(q);
function resolveInput(s) {
  s = s.trim();
  if (!s) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^(about|data|view-source|mailto):/i.test(s)) return s;
  if (/^localhost(:\d+)?(\/|$)/i.test(s) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/|$)/.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /^[^\s/?#]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s)) return 'https://' + s;
  return searchUrl(s);
}
const prettyUrl = (u) => (u || '').replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/* ---------------- notifications: small, quiet, swipe or click × to dismiss ---------------- */
const NOTIF_MAX = 3;
const liveNotifs = [];
function notify({ title, sub = '', icon = 'info', action = '', onAction = null, timeout = 3800 } = {}) {
  const dupe = liveNotifs.find((n) => n.title === title && !n.closing);
  if (dupe) { dupe.restart(); return dupe; }
  const box = $('#notifs');
  const el = document.createElement('div');
  el.className = 'notif';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="n-ico"><svg><use href="#i-${icon}"/></svg></span>
    <div class="n-text"><div class="n-title">${esc(title)}</div>${sub ? `<div class="n-sub">${esc(sub)}</div>` : ''}</div>
    ${action ? `<button class="n-act">${esc(action)}</button>` : ''}
    <button class="n-x" title="Dismiss"><svg><use href="#i-close"/></svg></button>
    ${timeout ? '<div class="n-timer"><i></i></div>' : ''}`;
  box.appendChild(el);

  const n = { el, title, closing: false };
  let timerAnim = null;
  const startTimer = () => {
    if (!timeout) return;
    timerAnim && timerAnim.cancel();
    timerAnim = el.querySelector('.n-timer i').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: timeout, fill: 'forwards' });
    timerAnim.onfinish = () => n.dismiss();
  };
  n.restart = () => { startTimer(); el.animate([{ transform: 'scale(1.03)' }, { transform: 'none' }], { duration: dur(380), easing: EASE_SPRING }); };

  // leave: optional fling direction; the gap closes smoothly so the others glide into place
  n.dismiss = (flingX = 0) => {
    if (n.closing) return;
    n.closing = true;
    timerAnim && timerAnim.cancel();
    const i = liveNotifs.indexOf(n); if (i >= 0) liveNotifs.splice(i, 1);
    const h = el.offsetHeight;
    const out = flingX
      ? el.animate([{ transform: el.style.transform || 'none', opacity: el.style.opacity || 1 }, { transform: `translateX(${flingX > 0 ? 380 : -380}px) rotate(${flingX > 0 ? 6 : -6}deg)`, opacity: 0 }],
          { duration: dur(260), easing: 'cubic-bezier(.3,0,.8,.4)', fill: 'forwards' })
      : el.animate([
          { transform: 'none', opacity: 1 },
          { transform: 'translateY(-3px) scale(1.01)', opacity: 1, offset: 0.3 },
          { transform: 'translateY(10px) scale(.94)', opacity: 0 }
        ], { duration: dur(300), easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
    out.onfinish = () => {
      el.animate([{ height: h + 'px', marginTop: '0px' }, { height: '0px', marginTop: '-8px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px' }],
        { duration: dur(220), easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).onfinish = () => el.remove();
    };
  };

  el.querySelector('.n-x').onclick = () => n.dismiss();
  if (action) el.querySelector('.n-act').onclick = () => { n.dismiss(); onAction && onAction(); };
  el.addEventListener('mouseenter', () => timerAnim && timerAnim.pause());
  el.addEventListener('mouseleave', () => timerAnim && timerAnim.playState === 'paused' && timerAnim.play());

  // swipe sideways to dismiss
  let sx = null, lastX = 0, lastT = 0, vx = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    sx = e.clientX; lastX = e.clientX; lastT = performance.now(); vx = 0;
    el.setPointerCapture(e.pointerId);
    timerAnim && timerAnim.pause();
  });
  el.addEventListener('pointermove', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    const now = performance.now();
    vx = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
    el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 320));
  });
  const release = (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 90 || Math.abs(vx) > 0.6) { n.dismiss(dx || vx); return; }
    el.animate([{ transform: el.style.transform, opacity: el.style.opacity }, { transform: 'none', opacity: 1 }], { duration: dur(480), easing: EASE_SPRING });
    el.style.transform = ''; el.style.opacity = '';
    timerAnim && timerAnim.play();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);

  liveNotifs.push(n);
  while (liveNotifs.filter((x) => !x.closing).length > NOTIF_MAX) liveNotifs.find((x) => !x.closing).dismiss();
  el.animate([{ transform: 'translateY(18px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(460), easing: EASE_SPRING });
  startTimer();
  return n;
}
// old call style still works: toast('Message', 'Action', fn)
function toast(msg, actionLabel, action) {
  return notify({ title: msg, action: actionLabel || '', onAction: action, timeout: actionLabel ? 5000 : 3000 });
}

/* =========================================================
   TABS
   ========================================================= */
let tabs = [];
let activeId = null;
let nextId = 1;
let hueCursor = 0;
const closedStack = [];
const activeTab = () => tabs.find((t) => t.id === activeId);

function createTab(url = null, { background = false, after = null, ghost = false } = {}) {
  const tab = {
    id: nextId++,
    ghost,
    url: null,
    title: ghost ? 'Ghost tab' : 'New tab',
    favicon: null,
    loading: false,
    hue: hueCursor++ % HUES.length,
    wv: null,
    ready: false,
    error: null,
    zoom: settings.defaultZoom || 0,
    audible: false,
    el: null
  };
  const idx = after ? tabs.indexOf(after) + 1 : tabs.length;
  tabs.splice(idx, 0, tab);
  buildTabEl(tab, idx);
  growTab(tab.el);
  if (url) loadIn(tab, url);
  if (!background || !activeId) activate(tab.id);
  layoutTabs();
  saveSession();
  paintNextColour();
  return tab;
}
function paintNextColour() {
  const hs = settings.theme === 'rainbow' || settings.theme === 'living' ? HUES[hueCursor % HUES.length] : themeHue();
  $('#newTabBtn').style.setProperty('--next-c', tones(hs.h, hs.s).primary);
}

function buildTabEl(tab, idx) {
  const el = document.createElement('div');
  el.className = 'tab';
  el.draggable = true;
  el.innerHTML = `<div class="tab-icon"></div><div class="tab-title"></div>
    <button class="tab-close" title="Close tab (Ctrl+W)"><svg><use href="#i-close"/></svg></button>`;
  el.addEventListener('mousedown', (e) => {
    if (e.button === 1) { e.preventDefault(); closeTab(tab.id); }
    else if (e.button === 0 && !e.target.closest('.tab-close')) activate(tab.id);
  });
  el.querySelector('.tab-close').addEventListener('click', (e) => { e.stopPropagation(); closeTab(tab.id); });

  // drag to reorder
  el.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/bloom-tab', String(tab.id)); e.dataTransfer.effectAllowed = 'move'; });
  el.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('text/bloom-tab')) return;
    e.preventDefault();
    const r = el.getBoundingClientRect();
    const x = document.documentElement.classList.contains('vtabs') ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; // side tabs reorder up/down
    const mid = x > 0.3 && x < 0.7; // middle of a tab = pair up, edges = move
    el.classList.toggle('drag-pair', mid);
    el.classList.toggle('drag-over-left', !mid && x <= 0.3);
    el.classList.toggle('drag-over-right', !mid && x >= 0.7);
  });
  el.addEventListener('dragleave', () => el.classList.remove('drag-over-left', 'drag-over-right', 'drag-pair'));
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    const pair = el.classList.contains('drag-pair');
    const left = el.classList.contains('drag-over-left');
    el.classList.remove('drag-over-left', 'drag-over-right', 'drag-pair');
    const moving = tabs.find((t) => t.id === Number(e.dataTransfer.getData('text/bloom-tab')));
    if (!moving || moving === tab) return;
    if (pair) return pairTabs(tab, moving);
    if (moving.pair && tabs.find((t) => t.id === moving.pair) !== tab) unpairTab(moving, true);
    moveTab(moving, tabs.indexOf(tab) + (left ? 0 : 1));
  });

  tab.el = el;
  const strip = $('#tabs');
  strip.insertBefore(el, strip.children[idx] || null);
  paintTab(tab);
}

/* ---------- moving tabs: every tab glides to its new spot (FLIP + spring) ---------- */
function flipTabs(change) {
  const before = new Map(tabs.map((t) => [t, t.el && t.el.getBoundingClientRect()]));
  change();
  const strip = $('#tabs');
  tabs.forEach((t) => t.el && strip.appendChild(t.el));
  tabs.forEach((t) => {
    if (!t.el || before.get(t) == null) return;
    const b = before.get(t), a = t.el.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
    if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && MOTION_SCALE) t.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: dur(520), easing: EASE_SPRING });
  });
  paintPairs();
  saveSession();
}
function moveTab(moving, to) {
  flipTabs(() => {
    const from = tabs.indexOf(moving);
    tabs.splice(from, 1);
    tabs.splice(to > from ? to - 1 : to, 0, moving);
    const mate = moving.pair && tabs.find((t) => t.id === moving.pair);
    if (mate) { tabs.splice(tabs.indexOf(mate), 1); tabs.splice(tabs.indexOf(moving) + 1, 0, mate); } // pairs travel together
  });
  if (MOTION_SCALE) moving.el.animate([{ transform: 'scale(.88) translateY(-3px)' }, { transform: 'none' }], { duration: dur(520), easing: EASE_SPRING, composite: 'add' });
}

/* ---------- Tab Pairs: drop a tab onto another and they share the screen half and half ---------- */
function pairTabs(a, b) {
  if (a.ghost !== b.ghost) return toast('Ghost tabs can only pair with ghost tabs');
  if (!a.url || !b.url) return toast('Open a page in both tabs to pair them');
  [a, b].forEach((t) => { if (t.pair) unpairTab(t, true); });
  a.pair = b.id; b.pair = a.id;
  flipTabs(() => { tabs.splice(tabs.indexOf(b), 1); tabs.splice(tabs.indexOf(a) + 1, 0, b); });
  if (MOTION_SCALE) [a, b].forEach((t, i) => t.el.animate([{ transform: `translateX(${i ? -14 : 14}px) scale(.92)` }, { transform: 'none' }], { duration: dur(600), easing: EASE_SPRING, composite: 'add' }));
  activate(b.id);
  toast('Tabs paired — drag one away to split them', 'Unpair', () => unpairTab(a));
}
function unpairTab(t, quiet) {
  const mate = tabs.find((x) => x.id === t.pair);
  t.pair = null; if (mate) mate.pair = null;
  paintPairs();
  activate(activeId);
  if (!quiet) toast('Tabs unpaired');
}
function paintPairs() {
  tabs.forEach((t, i) => {
    if (!t.el) return;
    const mate = t.pair && tabs.find((x) => x.id === t.pair);
    if (t.pair && !mate) t.pair = null;
    t.el.classList.toggle('paired-l', !!mate && tabs[i + 1] === mate);
    t.el.classList.toggle('paired-r', !!mate && tabs[i - 1] === mate);
  });
}
/* drag the divider between a pair to resize the halves; both pages blur while you drag so it stays smooth */
let splitPct = store.get('splitPct', 50);
// while dragging only the divider + frosted covers move (instantly); the pages resize once, on release
function setSplit(p, live) {
  splitPct = Math.max(22, Math.min(78, p));
  const v = $('#views');
  v.style.setProperty('--split-live', splitPct + '%');
  if (!live) v.style.setProperty('--split', splitPct + '%');
}
setSplit(splitPct);
(() => {
  const bar = document.createElement('div');
  bar.id = 'splitBar';
  bar.innerHTML = '<i></i>';
  $('#views').appendChild(bar);
  $('#views').insertAdjacentHTML('beforeend', '<div class="split-ico l"><img id="splitIcoL" alt=""></div><div class="split-ico r"><img id="splitIcoR" alt=""></div>');
  bar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    const views = $('#views');
    // each side's site icon floats in the middle of its half while you resize
    const cur = activeTab(), mate = cur && tabs.find((x) => x.id === cur.pair);
    if (cur && mate) {
      const [l, r] = tabs.indexOf(cur) < tabs.indexOf(mate) ? [cur, mate] : [mate, cur];
      $('.split-ico.l').innerHTML = `<img src="${esc(faviconFor(l.url))}" alt="">`;
      $('.split-ico.r').innerHTML = `<img src="${esc(faviconFor(r.url))}" alt="">`;
    }
    views.classList.add('resizing');
    const r = views.getBoundingClientRect();
    const move = (ev) => setSplit((ev.clientX - r.left) / r.width * 100, true);
    const up = () => {
      bar.removeEventListener('pointermove', move);
      setSplit(splitPct);                       // pages jump to the new size under the covers…
      setTimeout(() => views.classList.remove('resizing'), 160); // …then the covers fade away
      store.set('splitPct', splitPct);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up, { once: true });
    bar.addEventListener('pointercancel', up, { once: true });
  });
  bar.addEventListener('dblclick', () => { setSplit(50); store.set('splitPct', 50); });
})();
function layoutViews(tab) {
  const mate = tab && tab.pair && tabs.find((x) => x.id === tab.pair);
  const views = $('#views');
  views.classList.toggle('split', !!mate);
  tabs.forEach((t) => { if (t.wv) t.wv.classList.remove('half-l', 'half-r', 'mate'); });
  if (!mate) return;
  const [l, r] = tabs.indexOf(tab) < tabs.indexOf(mate) ? [tab, mate] : [mate, tab];
  if (l.wv) l.wv.classList.add('half-l');
  if (r.wv) r.wv.classList.add('half-r');
  if (mate.wv) { mate.wv.classList.remove('bg'); mate.wv.classList.add('mate'); }
  if (!mate.wv && mate.pending) { const u = mate.pending; mate.pending = null; loadIn(mate, u); }
}

function paintTab(tab) {
  const el = tab.el;
  if (!el) return;
  const hs = settings.theme === 'living' ? themeHue(tab) : settings.theme === 'rainbow' ? HUES[tab.hue] : themeHue();
  const t = tab.ghost ? { primary: '#9b7ae8', container: '#3b2a5c', onContainer: '#efe6ff' } : tones(hs.h, hs.s);
  el.classList.toggle('ghost', !!tab.ghost);
  el.style.setProperty('--tab-c', t.primary);
  el.style.setProperty('--tab-container', t.container);
  el.style.setProperty('--tab-on-container', t.onContainer);
  el.classList.toggle('active', tab.id === activeId);
  el.classList.toggle('audible', tab.audible);
  el.title = tab.title + (tab.url ? '\n' + tab.url : '');
  el.querySelector('.tab-title').textContent = tab.title;

  const icon = el.querySelector('.tab-icon');
  const want = tab.loading ? 'loading' : tab.ghost && !tab.favicon ? 'ghost' : tab.favicon ? 'fav:' + tab.favicon : (!tab.url || /^(about:|binkx:|file:.*\/ui\/)/.test(tab.url)) ? 'binkx' : 'dot';
  if (icon.dataset.state !== want) {
    icon.dataset.state = want;
    if (tab.loading) icon.innerHTML = `<svg class="loader" viewBox="0 0 100 100"><path d="${LOADER_PATH}"/></svg>`;
    else if (want === 'ghost') icon.innerHTML = '<svg class="ghost-ico"><use href="#i-ghost"/></svg>';
    else if (want === 'binkx') icon.innerHTML = '<img class="bx-ico" src="../assets/icon.png" alt="">'; // new tabs wear the Binkx icon
    else if (tab.favicon) {
      icon.innerHTML = `<img alt="">`;
      const img = icon.querySelector('img');
      img.onerror = () => { icon.innerHTML = `<span class="dot"><svg viewBox="0 0 100 100"><path d="${DOT_PATH}"/></svg></span>`; };
      img.src = tab.favicon;
    } else icon.innerHTML = `<span class="dot"><svg viewBox="0 0 100 100"><path d="${DOT_PATH}"/></svg></span>`;
  }
}

/* tab physics: new pills grow in with a spring; closing pills shrink and bump their neighbours */
const TAB_GAP = 4;
function growTab(el) {
  if (!MOTION_SCALE) return;
  el.animate([
    { flexBasis: '0px', minWidth: '0px', paddingLeft: '0px', paddingRight: '0px', opacity: 0, transform: 'scale(.6)', marginRight: -TAB_GAP + 'px' },
    { flexBasis: '210px', minWidth: '52px', paddingLeft: '12px', paddingRight: '4px', opacity: 1, transform: 'none', marginRight: '0px' }
  ], { duration: dur(440), easing: EASE_SPRING }).onfinish = layoutTabs;
}
function collapseTab(el, onDone) {
  const r = el.getBoundingClientRect();
  if (!MOTION_SCALE || !r.width) { el.remove(); onDone && onDone(); return; }
  const prev = el.previousElementSibling;
  const after = [];
  for (let n = el.nextElementSibling; n; n = n.nextElementSibling) after.push(n);
  el.classList.add('closing');
  const cs = getComputedStyle(el);
  const a = el.animate([
    { flexBasis: r.width + 'px', minWidth: '0px', paddingLeft: cs.paddingLeft, paddingRight: cs.paddingRight, opacity: 1, transform: 'scale(1)', marginRight: '0px' },
    { opacity: 0.6, transform: 'scale(.82, .9)', offset: 0.6 },
    { flexBasis: '0px', minWidth: '0px', paddingLeft: '0px', paddingRight: '0px', opacity: 0, transform: 'scale(.5, .7)', marginRight: -TAB_GAP + 'px' }
  ], { duration: dur(200), easing: 'cubic-bezier(.55, 0, .85, .45)', fill: 'forwards' }); // speeds up into the neighbours
  a.onfinish = () => {
    el.remove();
    // the impact: pills on the right get shoved and spring back, the pill on the left squishes
    after.forEach((n, i) => n.animate([
      { transform: `translateX(${-9 + i * 2}px) scaleX(1.05)` },
      { transform: 'none' }
    ], { duration: dur(480 + i * 40), easing: EASE_SPRING }));
    if (prev && prev.classList.contains('tab')) prev.animate([
      { transform: 'scaleX(.93)', transformOrigin: 'right center' },
      { transform: 'none', transformOrigin: 'right center' }
    ], { duration: dur(460), easing: EASE_SPRING });
    const nb = $('#newTabBtn');
    if (!after.length) nb.animate([{ transform: 'translateX(-8px)' }, { transform: 'none' }], { duration: dur(600), easing: EASE_SPRING });
    layoutTabs();
    onDone && onDone();
  };
}

function layoutTabs() {
  requestAnimationFrame(() => {
    const side = document.documentElement.classList.contains('vtabs');
    for (const t of tabs) t.el.classList.toggle('narrow', !side && t.el.offsetWidth < 86); // side tabs are never 'narrow' (that hid their names) // layout width (ignores the open animation's scale, which made a fresh tab flash its X)
  });
}
window.addEventListener('resize', layoutTabs);

function activate(id) {
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return;
  const prev = activeTab();
  activeId = id;
  tabs.forEach((t) => {
    paintTab(t);
    if (t.wv) {
      const show = t === tab;
      t.wv.classList.toggle('bg', !show);
      if (show && prev !== tab) {
        t.wv.classList.remove('enter'); void t.wv.offsetWidth; t.wv.classList.add('enter');
      }
    }
  });
  layoutViews(tab);
  if (prev !== tab && MOTION_SCALE) { const bb = $('.brand-blob'); bb.classList.remove('pop'); void bb.getBBox(); bb.classList.add('pop'); }
  if (prev !== tab && tab.el.isConnected) tab.el.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: dur(520), easing: EASE_SPRING });
  refreshTheme();
  updateChrome();
  closeFind(true);
  saveSession();
  if (!tab.url) setTimeout(() => $('#ntpInput').focus(), 30);
}

function closeTab(id) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return;
  const tab = tabs[i];
  if (tab.url && !tab.ghost) closedStack.push({ url: tab.url, index: i });
  if (closedStack.length > 25) closedStack.shift();
  if (tab.pair) { const m = tabs.find((x) => x.id === tab.pair); if (m) m.pair = null; tab.pair = null; }
  tabs.splice(i, 1);
  collapseTab(tab.el);
  setTimeout(paintPairs, 0);
  if (tab.wv) tab.wv.remove();
  if (tab.ghost && !tabs.some((t) => t.ghost)) {
    if (api.wipeGhost) api.wipeGhost();
    notify({ title: 'Ghost tabs closed', sub: 'Everything from them is gone', icon: 'ghost' });
  }
  if (!tabs.length) {
    if (IS_ELECTRON) { saveSession(true); api.close(); return; }
    createTab();
    return;
  }
  if (activeId === id) activate(tabs[Math.min(i, tabs.length - 1)].id);
  layoutTabs();
  saveSession();
}

function reopenClosed() {
  const c = closedStack.pop();
  if (!c) return;
  const t = createTab(c.url);
  tabs.splice(tabs.indexOf(t), 1);
  tabs.splice(Math.min(c.index, tabs.length), 0, t);
  tabs.forEach((x) => $('#tabs').appendChild(x.el));
}

/* ---------------- webviews ---------------- */
// every call into a page goes through here, so a page that has died can't crash the UI
function guest(tab, fn, fallback) {
  if (!tab || !tab.wv || !tab.ready) return fallback;
  try { return fn(tab.wv); }
  catch (e) {
    console.warn('Page call failed:', e && e.message);
    if (/guestInstanceId/i.test(String(e && e.message))) tab.ready = false;
    return fallback;
  }
}
function loadIn(tab, url) {
  tab.error = null;
  if (!tab.wv) {
    const wv = document.createElement('webview');
    wv.setAttribute('partition', tab.ghost ? 'ghost' : BX_PROFILE > 1 ? 'persist:bloom-p' + BX_PROFILE : 'persist:bloom'); // each profile has its own cookies // ghost = in-memory only
    wv.setAttribute('allowpopups', '');
    wv.src = url;
    wireWebview(tab, wv);
    wv.addEventListener('focus', () => { if (activeId !== tab.id && activeTab() && activeTab().pair === tab.id) activate(tab.id); }); // click into the other half of a pair
    tab.wv = wv;
    if (tab.id !== activeId) wv.classList.add('bg');
    $('#views').appendChild(wv);
  } else if (tab.ready) {
    guest(tab, (w) => w.loadURL(url).catch(() => {}));
  } else {
    tab.wv.src = url;
  }
  tab.url = url;
  tab.title = hostOf(url);
  tab.favicon = null;
  paintTab(tab);
  if (tab.id === activeId) updateChrome();
}

function wireWebview(tab, wv) {
  const isActive = () => tab.id === activeId;
  wv.addEventListener('dom-ready', () => {
    tab.ready = true; BinkxRemix.apply(tab);
    if (settings.adblock && settings.adblockStrict) { try { wv.insertCSS(ADS_CSS); } catch (e) {} }
    if (tab.zoom) guest(tab, (w) => w.setZoomLevel(tab.zoom));
    if (isActive()) updateChrome();
  });
  wv.addEventListener('did-start-loading', () => {
    tab.loading = true; paintTab(tab);
    if (isActive()) updateChrome();
  });
  wv.addEventListener('did-stop-loading', () => {
    tab.loading = false; paintTab(tab); BinkxRemix.apply(tab); BinkxLiving.sample(tab);
    if (typeof BinkxTranslate !== 'undefined') BinkxTranslate.auto(tab.id);
    if (isActive()) updateChrome();
    saveSession();
  });
  wv.addEventListener('did-navigate', (e) => {
    if (typeof BinkxTranslate !== 'undefined') BinkxTranslate.onNavigate(tab.id);
    BinkxRemix.onNavigate(tab.id);
    tab.url = e.url; tab.error = null; BinkxRemix.apply(tab); if (settings.theme === 'living') refreshTheme();
    if (!tab.ghost) addHistory(e.url, tab.title);
    if (isActive()) updateChrome();
    saveSession();
  });
  wv.addEventListener('did-navigate-in-page', (e) => {
    if (!e.isMainFrame) return;
    tab.url = e.url;
    if (!tab.ghost) addHistory(e.url, tab.title);
    if (isActive()) updateChrome();
  });
  wv.addEventListener('page-title-updated', (e) => {
    tab.title = e.title || hostOf(tab.url);
    paintTab(tab);
    const h = history[0];
    if (h && h.url === tab.url) { h.title = tab.title; store.set('history', history); }
  });
  wv.addEventListener('page-favicon-updated', (e) => {
    tab.favicon = e.favicons && e.favicons[0];
    paintTab(tab);
  });
  wv.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3) return; // -3 = aborted (normal)
    tab.error = { code: e.errorCode, desc: e.errorDescription, url: e.validatedURL };
    tab.loading = false; paintTab(tab);
    if (isActive()) updateChrome();
  });
  wv.addEventListener('found-in-page', (e) => {
    if (isActive()) $('#findCount').textContent = `${e.result.activeMatchOrdinal || 0}/${e.result.matches || 0}`;
  });
  wv.addEventListener('update-target-url', (e) => {
    if (!isActive()) return;
    const b = $('#statusBubble');
    if (e.url) { b.textContent = e.url; b.hidden = false; } else b.hidden = true;
  });
  wv.addEventListener('enter-html-full-screen', () => document.body.classList.add('html-fullscreen'));
  wv.addEventListener('leave-html-full-screen', () => document.body.classList.remove('html-fullscreen'));
  wv.addEventListener('media-started-playing', () => { tab.audible = true; paintTab(tab); });
  wv.addEventListener('media-paused', () => { tab.audible = false; paintTab(tab); });
  // page called window.close() (Google sign-in does this) — close the tab like a normal browser
  wv.addEventListener('close', () => {
    tab.ready = false;
    if (tabs.length > 1) closeTab(tab.id);
    else goHome(tab); // only tab: don't quit the app, just go back to the new tab page
  });
  wv.addEventListener('render-process-gone', () => {
    tab.loading = false;
    tab.error = { code: 'crash', desc: 'This page crashed', url: tab.url };
    paintTab(tab);
    if (isActive()) updateChrome();
  });
}

function navigate(input, tab = activeTab()) {
  const url = resolveInput(input);
  if (!url || !tab) return;
  loadIn(tab, url);
  closeSuggestions();
  $('#urlInput').blur();
}

function goHome(tab = activeTab()) {
  if (!tab) return;
  if (tab.wv) { tab.wv.remove(); tab.wv = null; tab.ready = false; }
  Object.assign(tab, { url: null, title: 'New tab', favicon: null, loading: false, error: null });
  paintTab(tab);
  updateChrome();
  saveSession();
  $('#ntpInput').focus();
}

/* ---------------- chrome state ---------------- */
function updateChrome() {
  const tab = activeTab();
  if (!tab) return;
  const wv = tab.wv;
  const ntp = !tab.url;
  $('#ntp').hidden = !ntp || !!tab.ghost;
  $('#ghostNtp').hidden = !ntp || !tab.ghost;
  if (ntp && !tab.ghost) renderNtp();

  // error page
  const ep = $('#errorPage');
  if (tab.error && !ntp) {
    ep.hidden = false;
    $('#errDetail').textContent = `${hostOf(tab.error.url)} — ${tab.error.desc || 'something went wrong'} (${tab.error.code})`;
  } else ep.hidden = true;

  // nav buttons
  const ready = wv && tab.ready;
  $('#backBtn').disabled = !(ready && guest(tab, (w) => w.canGoBack(), false));
  $('#fwdBtn').disabled = !(ready && guest(tab, (w) => w.canGoForward(), false));
  $('#reloadBtn').disabled = ntp;
  $('#reloadBtn').classList.toggle('loading', !!tab.loading); // reload ⇄ stop morph (same element, so the spin can finish)
  $('#reloadBtn').title = tab.loading ? 'Stop' : 'Reload (Ctrl+R)';
  bxWave($('#loadbar'), !!tab.loading);

  // omnibox
  const input = $('#urlInput');
  if (document.activeElement !== input) input.value = ntp ? '' : prettyUrl(tab.url);
  const chip = $('#siteChip');
  chip.classList.remove('insecure');
  let icon = 'search', label = '';
  if (!ntp) {
    if (tab.url.startsWith('https://')) icon = 'lock';
    else if (tab.url.startsWith('http://')) { icon = 'warn'; label = 'Not secure'; chip.classList.add('insecure'); }
    else icon = 'globe';
  }
  if (tab.ghost) { icon = 'ghost'; label = label || 'Ghost'; }
  chip.innerHTML = `<svg><use href="#i-${icon}"/></svg><span>${esc(label)}</span>`;

  // star
  const starred = !ntp && bookmarks.some((b) => b.url === tab.url);
  const star = $('#starBtn');
  star.hidden = ntp;
  star.classList.toggle('on', starred);
  star.innerHTML = `<svg><use href="#i-${starred ? 'star' : 'star-outline'}"/></svg>`;

  // zoom chip
  const zc = $('#zoomChip');
  zc.hidden = !tab.zoom || ntp;
  zc.textContent = zoomPct(tab.zoom) + '%';
}

/* =========================================================
   OMNIBOX + SUGGESTIONS
   ========================================================= */
const urlInput = $('#urlInput');
let suggItems = [];
let suggSel = -1;
let suggToken = 0;

// paste and go: whatever's on your clipboard is offered as soon as you click the address bar
urlInput.addEventListener('focus', () => {
  if (api.clipRead) api.clipRead().then((t) => {
    t = (t || '').trim();
    const tab = activeTab();
    if (!t || t.length > 2000 || /\n/.test(t) || document.activeElement !== urlInput || (tab && t === tab.url)) return;
    if (urlInput.value && urlInput.value !== (tab && tab.url)) return; // already typing
    suggItems = [{ kind: 'clip', main: t, sub: 'Paste and go', go: resolveInput(t) }];
    suggSel = -1;
    paintSuggestions();
  });
});
urlInput.addEventListener('focus', () => {
  $('#omnibox').classList.add('focused');
  const tab = activeTab();
  if (tab && tab.url) urlInput.value = tab.url;
  setTimeout(() => urlInput.select(), 0);
});
urlInput.addEventListener('blur', () => {
  $('#omnibox').classList.remove('focused');
  setTimeout(() => { closeSuggestions(); updateChrome(); }, 120);
});
urlInput.addEventListener('input', () => buildSuggestions(urlInput.value));
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!suggItems.length) return;
    suggSel = (suggSel + (e.key === 'ArrowDown' ? 1 : -1) + suggItems.length) % suggItems.length;
    paintSuggestions();
    urlInput.value = suggItems[suggSel].fill;
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const pick = suggSel >= 0 ? suggItems[suggSel] : null;
    const target = pick ? pick.go : urlInput.value;
    if (e.altKey) { createTab(resolveInput(target)); closeSuggestions(); }
    else navigate(target);
  } else if (e.key === 'Escape') {
    closeSuggestions();
    urlInput.blur();
  }
});

async function buildSuggestions(q) {
  const token = ++suggToken;
  q = q.trim();
  if (!q) { closeSuggestions(); return; }
  const ql = q.toLowerCase();
  const direct = resolveInput(q);
  const isSearch = direct.startsWith((ENGINES[settings.engine] || ENGINES.google).url);
  const items = [isSearch
    ? { kind: 'search', main: q, sub: `${ENGINES[settings.engine].name} search`, go: q, fill: q }
    : { kind: 'url', main: direct, sub: 'Go to site', go: direct, fill: direct }];

  const seen = new Set([direct]);
  const local = [...bookmarks.map((b) => ({ ...b, bm: true })), ...history]
    .filter((h) => (h.title || '').toLowerCase().includes(ql) || h.url.toLowerCase().includes(ql))
    .filter((h) => !seen.has(h.url) && seen.add(h.url))
    .slice(0, 4)
    .map((h) => ({ kind: h.bm ? 'bookmark' : 'history', main: h.title || h.url, sub: prettyUrl(h.url), go: h.url, fill: h.url }));
  items.push(...local);
  suggItems = items; suggSel = -1; paintSuggestions();

  if (!settings.suggestions) return;
  try {
    const remote = await api.suggest(q);
    if (token !== suggToken || !Array.isArray(remote)) return;
    const extra = remote.filter((r) => r.toLowerCase() !== ql).slice(0, 5)
      .map((r) => ({ kind: 'search', main: r, sub: '', go: r, fill: r }));
    suggItems = [...items, ...extra];
    paintSuggestions();
  } catch {}
}
function paintSuggestions() {
  const box = $('#suggestions');
  if (!suggItems.length || document.activeElement !== urlInput) { closeSuggestions(); return; }
  reconcileList(box, suggItems, (s) => s.kind + '|' + s.go, (s) => {
    const el = document.createElement('div');
    el.className = 'sugg';
    const icon = s.kind === 'search' ? '<svg><use href="#i-search"/></svg>'
      : s.kind === 'bookmark' ? '<svg style="color:#f4b400"><use href="#i-star"/></svg>'
      : s.kind === 'history' ? '<svg><use href="#i-history"/></svg>'
      : s.kind === 'clip' ? '<svg><use href="#i-copy"/></svg>'
      : `<img src="${esc(faviconFor(s.go))}" alt="">`;
    el.innerHTML = `${icon}<span class="s-main">${esc(s.main)}</span>${s.sub ? `<span class="s-sub">— ${esc(s.sub)}</span>` : ''}`;
    el.addEventListener('mousedown', (e) => { e.preventDefault(); navigate(s.go); });
    return el;
  }, (el, s, i) => { el.classList.toggle('selected', i === suggSel); el.dataset.i = i; });
  $('#omnibox').classList.add('with-suggestions');
  if (box.hidden) {
    box.hidden = false;
  }
}
function closeSuggestions() {
  const box = $('#suggestions');
  if (false) {
    box.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px)' }], { duration: dur(130), easing: 'ease-in' })
      .onfinish = () => { if (!$('#omnibox').classList.contains('with-suggestions')) { box.hidden = true; box.innerHTML = ''; } };
  } else { box.hidden = true; box.innerHTML = ''; }
  $('#omnibox').classList.remove('with-suggestions');
}

/* =========================================================
   BOOKMARKS / HISTORY
   ========================================================= */
function toggleBookmark() {
  const tab = activeTab();
  if (!tab || !tab.url) return;
  const i = bookmarks.findIndex((b) => b.url === tab.url);
  if (i >= 0) {
    const removed = bookmarks.splice(i, 1)[0];
    toast('Bookmark removed', 'Undo', () => { bookmarks.splice(i, 0, removed); saveBookmarks(); });
  } else {
    bookmarks.unshift({ url: tab.url, title: tab.title, time: Date.now() });
    const s = $('#starBtn');
    s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
    confetti(s);
    toast('Added to bookmarks');
  }
  saveBookmarks();
}
function saveBookmarks() {
  store.set('bookmarks', bookmarks);
  renderBookmarkBar();
  updateChrome();
  if (trayKind === 'bookmarks') renderTray();
}
function confetti(anchor) {
  const r = anchor.getBoundingClientRect();
  const colors = ['#4285f4', '#ea4335', '#fbbc04', '#34a853', '#ff6dbb', '#9c6bff'];
  for (let i = 0; i < 16; i++) {
    const d = document.createElement('div');
    d.className = 'confetti';
    d.style.background = colors[i % colors.length];
    d.style.left = r.left + r.width / 2 - 4 + 'px';
    d.style.top = r.top + r.height / 2 - 4 + 'px';
    if (i % 3 === 0) d.style.borderRadius = '2px';
    document.body.appendChild(d);
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 30 + Math.random() * 40;
    d.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist + 20}px) scale(.3) rotate(${Math.random() * 360}deg)`, opacity: 0 }
    ], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => d.remove();
  }
}
function bmIcon(url, title) {
  // favicon on a soft coloured tile; falls back to the first letter
  const hue = HUES[[...hostOf(url)].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  const t = tones(hue.h, hue.s);
  const el = document.createElement('span');
  el.className = 'bm-ico';
  el.style.setProperty('--bm-bg', t.container);
  el.style.setProperty('--bm-fg', t.onContainer);
  const img = document.createElement('img');
  img.alt = '';
  img.onerror = () => img.replaceWith(Object.assign(document.createElement('b'), { textContent: (title || hostOf(url) || '?')[0].toUpperCase() }));
  img.src = faviconFor(url);
  el.appendChild(img);
  return el;
}
function renderBookmarkBar() {
  const bar = $('#bookmarkbar');
  bar.classList.toggle('off', !settings.bookmarkBar);
  bar.innerHTML = '';
  if (!bookmarks.length) return;
  const list = document.createElement('div');
  list.className = 'bm-list';
  bookmarks.slice(0, 40).forEach((b, i) => {
    const c = document.createElement('button');
    c.className = 'bm-chip';
    c.title = `${b.title}\n${b.url}\n(right-click to remove)`;
    c.innerHTML = `<span class="bm-name">${esc(b.title || hostOf(b.url))}</span>`;
    c.prepend(bmIcon(b.url, b.title));
    c.addEventListener('click', () => navigate(b.url));
    c.addEventListener('auxclick', (e) => { if (e.button === 1) createTab(b.url, { background: true }); });
    c.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const idx = bookmarks.indexOf(b);
      bookmarks.splice(idx, 1);
      saveBookmarks();
      toast('Bookmark removed', 'Undo', () => { bookmarks.splice(idx, 0, b); saveBookmarks(); });
    });
    list.appendChild(c);
  });
  bar.appendChild(list);
  const all = document.createElement('button');
  all.className = 'bm-all';
  all.title = 'All bookmarks (Ctrl+B)';
  all.innerHTML = '<svg><use href="#i-bookmarks"/></svg><span>All</span>';
  all.onclick = () => openTray('bookmarks');
  bar.appendChild(all);
}

function addHistory(url, title) {
  if (!/^https?:/.test(url)) return;
  if (history[0] && history[0].url === url) return;
  history.unshift({ url, title: title || hostOf(url), time: Date.now() });
  if (history.length > 3000) history.length = 3000;
  store.set('history', history);
}

/* =========================================================
   NEW TAB PAGE
   ========================================================= */
function renderNtp() {
  const wm = $('#wordmark');
  if (!wm.childElementCount) {
    // the Binkx logo, one coloured letter per piece so each can bounce on its own
    const H = 427; // letter image height in px
    const parts = [
      { f: 'b', w: 277, gap: 0, c: '#4285f4' },
      { f: 'i', w: 97, gap: 5, c: '#ea4335' },
      { f: 'n', w: 249, gap: 16, c: '#fbbc04' },
      { f: 'k', w: 251, gap: 23, c: '#4285f4' },
      { f: 'x', w: 251, gap: 0, c: '#34a853' }
    ];
    wm.setAttribute('aria-label', 'Binkx');
    wm.innerHTML = parts.map((p, i) => `<span class="wm-letter" style="--w:${p.w / H};--g:${p.gap / H};--c:${p.c};
      -webkit-mask-image:url(${LOGO[p.f]});mask-image:url(${LOGO[p.f]});animation-delay:${i * 60}ms"></span>`).join('');
  }
  const h = new Date().getHours();
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  $('#greeting').textContent = `${part}${settings.name ? ', ' + settings.name : ''}`;
  $('#greeting').hidden = !settings.ntpGreeting;
  $('#shortcuts').hidden = !settings.ntpShortcuts;
  $('.ntp-bg').hidden = !settings.ntpGlow;
  renderShortcuts(false);
}
let shortcutsKey = '';
function renderShortcuts(force = true) {
  const wrap = $('#shortcuts');
  if (!wrap) return;
  const key = JSON.stringify(shortcuts) + isDark;
  if (!force && key === shortcutsKey && wrap.childElementCount) return; // nothing changed
  shortcutsKey = key;
  wrap.innerHTML = '';
  shortcuts.forEach((s, i) => {
    const hs = HUES[i % HUES.length];
    const t = tones(hs.h, hs.s);
    const el = document.createElement('div');
    el.className = 'sc';
    el.style.setProperty('--sc-c', t.primary);
    el.style.setProperty('--sc-container', t.container);
    el.style.setProperty('--sc-on', t.onContainer);
    el.style.animationDelay = 120 + i * 45 + 'ms';
    el.innerHTML = `<div class="sc-shape"><svg class="shape" viewBox="0 0 100 100"><path d="${SHAPES[i % SHAPES.length]}"/></svg><img alt=""></div>
      <div class="sc-name">${esc(s.name)}</div>
      <button class="sc-edit" title="Edit shortcut"><svg><use href="#i-edit"/></svg></button>`;
    const img = el.querySelector('img');
    img.onerror = () => { img.replaceWith(Object.assign(document.createElement('span'), { className: 'letter', textContent: (s.name[0] || '?').toUpperCase() })); };
    img.src = faviconFor(s.url);
    el.addEventListener('click', (e) => {
      if (e.target.closest('.sc-edit')) return;
      navigate(s.url);
    });
    el.addEventListener('auxclick', (e) => { if (e.button === 1) createTab(s.url, { background: true }); });
    el.querySelector('.sc-edit').addEventListener('click', (e) => { e.stopPropagation(); editShortcut(i); });
    wrap.appendChild(el);
  });
  if (shortcuts.length < 16) {
    const add = document.createElement('div');
    add.className = 'sc add';
    add.style.animationDelay = 120 + shortcuts.length * 45 + 'ms';
    add.innerHTML = `<div class="sc-shape"><svg class="shape" viewBox="0 0 100 100"><path d="${SHAPES[1]}"/></svg><svg><use href="#i-add"/></svg></div><div class="sc-name">Add shortcut</div>`;
    add.addEventListener('click', () => editShortcut(-1));
    wrap.appendChild(add);
  }
}
function editShortcut(i) {
  const dlg = $('#shortcutDialog');
  const editing = i >= 0;
  $('#shortcutDialogTitle').textContent = editing ? 'Edit shortcut' : 'Add shortcut';
  $('#scName').value = editing ? shortcuts[i].name : '';
  $('#scUrl').value = editing ? shortcuts[i].url : '';
  let rm = dlg.querySelector('.rm');
  if (rm) rm.remove();
  if (editing) {
    rm = Object.assign(document.createElement('button'), { className: 'btn danger rm', type: 'button', textContent: 'Remove' });
    rm.style.marginRight = 'auto';
    rm.onclick = () => { shortcuts.splice(i, 1); store.set('shortcuts', shortcuts); renderShortcuts(); dlg.close('rm'); };
    dlg.querySelector('.dialog-actions').prepend(rm);
  }
  dlg.onclose = () => {
    if (dlg.returnValue !== 'ok') return;
    const name = $('#scName').value.trim();
    let url = $('#scUrl').value.trim();
    if (!name || !url) return;
    if (!/^[a-z]+:\/\//i.test(url)) url = 'https://' + url;
    if (editing) shortcuts[i] = { name, url }; else shortcuts.push({ name, url });
    store.set('shortcuts', shortcuts);
    renderShortcuts();
  };
  dlg.returnValue = '';
  dlg.showModal();
}
$('#ghostSearch').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#ghostInput').value;
  $('#ghostInput').value = '';
  navigate(v);
});
$('#ntpSearch').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#ntpInput').value;
  $('#ntpInput').value = '';
  navigate(v);
});

/* =========================================================
   TRAY (bookmarks / history / downloads / settings)
   ========================================================= */
let trayKind = null;
const TRAY_TITLES = { bookmarks: 'Bookmarks', history: 'History', downloads: 'Downloads', settings: 'Settings' };

function openTray(kind) {
  closeMenu();
  if (trayKind === kind) { closeTray(); return; }
  const wasOpen = !!trayKind;
  trayKind = kind; window.bxSetPage = null;
  renderTray();
  $('#scrim').hidden = false;
  if (!wasOpen) springIn($('#tray'), { transform: 'translateX(calc(100% + 30px))' }, 520);
  else $('#trayBody').animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: EASE_SPRING });
  $('#downloadsBtn').classList.toggle('active-toggle', kind === 'downloads');
}
function closeTray() {
  if (!trayKind) return;
  trayKind = null;
  $('#scrim').hidden = true;
  springOut($('#tray'), { transform: 'translateX(-14px)' }, { transform: 'translateX(calc(100% + 30px))' }, 360);
  $('#downloadsBtn').classList.remove('active-toggle');
}
$('#trayClose').addEventListener('click', closeTray);
$('#scrim').addEventListener('click', () => { closeTray(); closeMenu(); closeDownloads(); });

function row({ icon, title, sub, onOpen, actions = [], extra = '' }, delay = 0) {
  const el = document.createElement('div');
  el.className = 'row';
  el.style.animationDelay = Math.min(delay, 400) + 'ms';
  el.innerHTML = `<div class="r-icon">${icon}</div>
    <div class="r-text"><div class="r-title">${esc(title)}</div>${sub ? `<div class="r-sub">${esc(sub)}</div>` : ''}${extra}</div>
    <div class="r-actions"></div>`;
  const img = el.querySelector('.r-icon img');
  if (img) img.onerror = () => { img.replaceWith(Object.assign(document.createElement('span'), { textContent: (title || '?')[0].toUpperCase() })); };
  if (onOpen) el.querySelector('.r-text').addEventListener('click', onOpen);
  const act = el.querySelector('.r-actions');
  actions.forEach(([ic, label, fn]) => {
    const b = document.createElement('button');
    b.className = 'icon-btn small';
    b.title = label;
    b.innerHTML = `<svg><use href="#i-${ic}"/></svg>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    act.appendChild(b);
  });
  return el;
}
const favImg = (url) => `<img src="${esc(faviconFor(url))}" alt="">`;
const empty = (icon, text) => `<div class="empty"><svg class="empty-ico"><use href="#i-${icon}"/></svg><div>${esc(text)}</div></div>`;

function renderTray(filter = '') {
  const kind = trayKind;
  if (!kind) return;
  $('#trayTitle').textContent = TRAY_TITLES[kind];
  const body = $('#trayBody');
  body.innerHTML = '';

  if (kind === 'bookmarks' || kind === 'history') {
    const sb = document.createElement('div');
    sb.className = 'tray-search';
    sb.innerHTML = `<svg><use href="#i-search"/></svg><input placeholder="Search ${kind}" value="${esc(filter)}">`;
    body.appendChild(sb);
    const inp = sb.querySelector('input');
    inp.addEventListener('input', () => { renderTray(inp.value); const i2 = $('#trayBody input'); i2.focus(); i2.setSelectionRange(i2.value.length, i2.value.length); });
  }
  const f = filter.toLowerCase();
  const match = (x) => !f || (x.title || '').toLowerCase().includes(f) || x.url.toLowerCase().includes(f);

  if (kind === 'bookmarks') {
    const list = bookmarks.filter(match);
    if (!list.length) { body.insertAdjacentHTML('beforeend', empty('star', filter ? 'No matches' : 'No bookmarks yet. Use the star in the address bar.')); return; }
    const grid = document.createElement('div');
    grid.className = 'bm-grid';
    list.forEach((b, i) => {
      const hue = HUES[i % HUES.length];
      const t = tones(hue.h, hue.s);
      const tile = document.createElement('div');
      tile.className = 'bm-tile';
      tile.style.setProperty('--sc-container', t.container);
      tile.style.setProperty('--sc-c', t.primary);
      tile.style.animationDelay = Math.min(i * 30, 400) + 'ms';
      tile.title = b.url;
      tile.innerHTML = `<div class="sc-shape"><svg class="shape" viewBox="0 0 100 100"><path d="${SHAPES[i % SHAPES.length]}"/></svg>
          <img src="${esc(faviconFor(b.url))}" alt=""></div>
        <div class="bm-tile-name">${esc(b.title || hostOf(b.url))}</div>
        <div class="bm-tile-host">${esc(hostOf(b.url))}</div>
        <div class="bm-tile-actions">
          <button class="icon-btn small" data-a="edit" title="Rename"><svg><use href="#i-edit"/></svg></button>
          <button class="icon-btn small" data-a="del" title="Remove"><svg><use href="#i-delete"/></svg></button>
        </div>`;
      const img = tile.querySelector('img');
      img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'letter', textContent: (b.title || '?')[0].toUpperCase() }));
      tile.addEventListener('click', (e) => { if (!e.target.closest('button')) { navigate(b.url); closeTray(); } });
      tile.addEventListener('auxclick', (e) => { if (e.button === 1) createTab(b.url, { background: true }); });
      tile.querySelector('[data-a=edit]').onclick = async () => {
        const name = await ask('Rename bookmark', '', 'Save', 'Cancel', { input: b.title || '' });
        if (name) { b.title = name; saveBookmarks(); }
      };
      tile.querySelector('[data-a=del]').onclick = () => {
        const idx = bookmarks.indexOf(b);
        bookmarks.splice(idx, 1); saveBookmarks();
        toast('Bookmark removed', 'Undo', () => { bookmarks.splice(idx, 0, b); saveBookmarks(); });
      };
      grid.appendChild(tile);
    });
    body.appendChild(grid);
  }

  if (kind === 'history') {
    const list = history.filter(match).slice(0, 400);
    if (!list.length) { body.insertAdjacentHTML('beforeend', empty('history', filter ? 'No matches' : 'No history yet')); return; }
    let lastDay = '';
    list.forEach((h, i) => {
      const d = new Date(h.time);
      const day = d.toDateString() === new Date().toDateString() ? 'Today'
        : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? 'Yesterday'
        : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      if (day !== lastDay) { body.insertAdjacentHTML('beforeend', `<div class="group-label">${esc(day)}</div>`); lastDay = day; }
      body.appendChild(row({
        icon: favImg(h.url), title: h.title || h.url,
        sub: `${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · ${hostOf(h.url)}`,
        onOpen: () => { navigate(h.url); closeTray(); },
        actions: [['newtab', 'Open in new tab', () => createTab(h.url)],
                  ['delete', 'Remove', () => { history.splice(history.indexOf(h), 1); store.set('history', history); renderTray(filter); }]]
      }, i * 15));
    });
    const foot = document.createElement('div');
    foot.className = 'tray-footer';
    foot.innerHTML = '<button class="btn danger">Clear history</button>';
    foot.querySelector('button').onclick = () => { history = []; store.set('history', history); renderTray(); toast('History cleared'); };
    body.appendChild(foot);
  }

  if (kind === 'downloads') { closeTray(); openDownloads(); return; }

  if (kind === 'settings') {
    renderSettings(body);
    BinkxTranslate.settingsCard(langCard(body, settings, (code) => { saveSettings(); setLanguage(code); renderTray(); }));
    body.prepend(body.lastElementChild);
    { const top = body.querySelector('[data-top]'); if (top) body.prepend(top); } // account + profiles always on top
    BinkxRemix.card(body);
    resetCard(body, () => api.factoryReset());
    legalCard(body, ' through Electron');
    settingsNav(body, body.scrollHeight > body.clientHeight || getComputedStyle(body).overflowY !== 'visible' ? body : body.parentElement); }
}

function renderSettings(body) {
  const section = (title, sub = '') => {
    const c = document.createElement('div');
    c.className = 'set-card';
    const hs = HUES[body.querySelectorAll('.set-card').length % HUES.length];
    c.style.setProperty('--card-c', tones(hs.h, hs.s).primary);
    c.style.animation = `rowIn .55s var(--spring) ${body.querySelectorAll('.set-card').length * 35}ms both`;
    c.innerHTML = `<h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}`;
    body.appendChild(c);
    return c;
  };
  const switchRow = (card, key, label, sub = '', after) => {
    const r = document.createElement('div');
    r.className = 'switch-row';
    r.innerHTML = `<span><span class="sr-label">${esc(label)}</span>${sub ? `<span class="sr-sub">${esc(sub)}</span>` : ''}</span>
      <button class="switch ${settings[key] ? 'on' : ''}" role="switch" aria-label="${esc(label)}"></button>`;
    const sw = r.querySelector('.switch');
    r.addEventListener('click', () => {
      settings[key] = !settings[key];
      sw.classList.toggle('on', settings[key]);
      saveSettings();
      after && after(settings[key]);
    });
    card.appendChild(r);
    return r;
  };
  const segRow = (card, label, key, opts, after) => {
    const r = document.createElement('div');
    r.className = 'seg-row';
    r.innerHTML = `${label ? `<div class="sr-label">${esc(label)}</div>` : ''}<div class="segmented">${opts.map(([v, l]) =>
      `<button data-v="${esc(String(v))}" class="${String(v) === String(settings[key]) ? 'sel' : ''}">${esc(l)}</button>`).join('')}</div>`;
    r.querySelectorAll('.segmented button').forEach((b) => b.onclick = () => {
      const opt = opts.find(([v]) => String(v) === b.dataset.v);
      settings[key] = opt[0];
      r.querySelectorAll('.segmented button').forEach((x) => x.classList.toggle('sel', x === b));
      saveSettings();
      after && after(opt[0]);
    });
    card.appendChild(r);
    return r;
  };
  const restartRow = (card) => {
    let r = card.querySelector('.restart-row');
    if (r) return;
    r = document.createElement('div');
    r.className = 'restart-row';
    r.innerHTML = '<span>Restart Binkx to apply</span><button class="btn tonal">Restart now</button>';
    r.querySelector('button').onclick = () => { saveSession(true); api.relaunch(); };
    card.appendChild(r);
    springIn(r, { transform: 'scale(.8)', opacity: 0 }, 500);
  };

  // You
  const you = section('You');
  you.insertAdjacentHTML('beforeend', `<input class="set-input" maxlength="24" value="${esc(settings.name)}" placeholder="Your name for the new tab page">`);
  you.querySelector('input').addEventListener('input', (e) => { settings.name = e.target.value.trim(); saveSettings(); renderNtp(); });

  // Account
  const ac = section('Account', 'Sign in with Google to show your name and picture in Binkx.');
  ac.insertAdjacentHTML('beforeend', account
    ? `<div class="about"><img src="${esc(account.picture || '')}" alt="" referrerpolicy="no-referrer" style="border-radius:50%"><div><b>${esc(account.name)}</b><br><span>${esc(account.email || '')}</span></div></div>
       <div class="btn-row"><button class="btn tonal" data-a="out">Sign out</button></div>`
    : `<div class="btn-row"><button class="btn filled" data-a="in">Sign in with Google</button></div>`);
  const ain = ac.querySelector('[data-a=in]'); if (ain) ain.onclick = signIn;
  const aout = ac.querySelector('[data-a=out]'); if (aout) aout.onclick = () => { signOut(); renderTray(); };
  BinkxProfiles.card(ac); ac.dataset.top = '1';

  // Look & feel
  const look = section('Look & feel', 'Rainbow gives every tab its own colour, and Binkx repaints itself to match the tab you’re on. Living takes on the colours of the site itself.');
  const sw = document.createElement('div');
  sw.className = 'swatches';
  THEMES.forEach((t) => {
    const w = document.createElement('div');
    w.className = 'swatch-wrap';
    const bg = themeSwatchBg(t);
    w.innerHTML = `<button class="swatch ${settings.theme === t.id ? 'sel' : ''}" style="background:${bg}" title="${esc(t.name)}"></button><div class="swatch-label">${esc(t.name)}</div>`;
    w.querySelector('button').onclick = () => {
      settings.theme = t.id; saveSettings(); refreshTheme(); { const x = activeTab(); if (x) BinkxLiving.sample(x); }
      sw.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('sel', x === w.querySelector('button')));
    };
    sw.appendChild(w);
  });
  look.appendChild(sw);
  segRow(look, 'Tabs', 'tabsSide', [['top', 'Along the top'], ['side', 'Down the side']], () => themeSwap(applyTabsSide));
  segRow(look, 'Appearance', 'mode', [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']], () => themeSwap(applyMode));
  switchRow(look, 'oled', 'OLED black', 'Pure black in dark mode — easy on your eyes (and battery) at night', () => themeSwap(applyMode));
  segRow(look, 'Animations', 'motion', [['bouncy', 'Smooth'], ['off', 'Off']], (v) => applyMotion(v));
  switchRow(look, 'compact', 'Compact mode', 'Slimmer tabs and toolbar', applyLook);
  switchRow(look, 'showClaude', 'Show AI button', 'Your pinned AI, one click away in the toolbar', applyLook);
  aiCard(body, settings, () => { saveSettings(); renderAIButton(); toast(`${pinnedAI(settings).name} is your AI`); });
  switchRow(look, 'showHome', 'Show home button', '', applyLook);
  switchRow(look, 'bookmarkBar', 'Show bookmarks bar', '', applyLook);

  // New tab page
  const ntp = section('New tab page');
  switchRow(ntp, 'ntpGreeting', 'Greeting', '', renderNtp);
  switchRow(ntp, 'ntpShortcuts', 'Shortcuts', '', renderNtp);
  switchRow(ntp, 'ntpGlow', 'Colourful background glow', '', renderNtp);
  const rs = document.createElement('div');
  rs.className = 'btn-row';
  rs.innerHTML = '<button class="btn tonal">Reset shortcuts</button>';
  rs.querySelector('button').onclick = () => { shortcuts = DEFAULT_SHORTCUTS.slice(); store.set('shortcuts', shortcuts); renderShortcuts(); toast('Shortcuts reset'); };
  ntp.appendChild(rs);

  // Startup
  const st = section('When Binkx starts');
  const urlRow = document.createElement('input');
  urlRow.className = 'set-input';
  urlRow.placeholder = 'e.g. youtube.com';
  urlRow.value = settings.startupUrl;
  urlRow.hidden = settings.startup !== 'page';
  urlRow.addEventListener('input', () => { settings.startupUrl = urlRow.value.trim(); saveSettings(); });
  segRow(st, '', 'startup', [['continue', 'My tabs'], ['newtab', 'New tab'], ['page', 'A page']], (v) => {
    if (v === 'page') { springIn(urlRow, { transform: 'scaleY(.6)', opacity: 0 }, 450); urlRow.focus(); } else urlRow.hidden = true;
  });
  st.appendChild(urlRow);

  // Search
  const se = section('Search');
  segRow(se, 'Search engine', 'engine', Object.entries(ENGINES).map(([k, v]) => [k, v.name]));
  switchRow(se, 'suggestions', 'Search suggestions', 'Live suggestions as you type in the address bar');

  // Browsing
  const br = section('Browsing');
  segRow(br, 'Default page zoom', 'defaultZoom', ZOOM_STEPS.map((z) => [z, zoomPct(z) + '%']), (v) => {
    tabs.forEach((t) => { t.zoom = v; guest(t, (w) => w.setZoomLevel(v)); });
    updateChrome();
  });
  switchRow(br, 'spellcheck', 'Spell check', 'Underline typos when you type on websites');
  switchRow(br, 'confirmClose', 'Ask before closing lots of tabs');
  switchRow(br, 'smoothScroll', 'Smooth scrolling', '', () => restartRow(br));
  switchRow(br, 'hwAccel', 'Use graphics acceleration', 'Turn off if pages flicker or look glitchy', () => restartRow(br));

  // Privacy
  const pr = section('Privacy & security');
  const adRow = switchRow(pr, 'adblock', 'Block ads & trackers', 'Basic blocker — catches common ad networks, not YouTube ads');
  api.appInfo && api.appInfo().then((info) => {
    if (info && info.blocked) adRow.querySelector('.sr-sub').textContent += ` · ${info.blocked} blocked so far`;
  }).catch(() => {});
  switchRow(pr, 'adblockStrict', 'Advanced blocking', 'Also hides ad boxes and sponsored bits left on the page');
  switchRow(pr, 'blockPopups', 'Block pop-up windows', 'Some “Sign in with…” buttons need pop-ups');
  switchRow(pr, 'countMe', 'Count me as an active user', 'One anonymous tick a day. Never what you browse');
  switchRow(pr, 'dnt', 'Ask sites not to track me', 'Sends “Do Not Track” — sites can ignore it');
  switchRow(pr, 'clearOnExit', 'Clear history & cookies when I quit', 'You’ll be signed out of sites each time');
  const cl = document.createElement('div');
  cl.className = 'btn-row';
  cl.innerHTML = '<button class="btn danger">Clear browsing data now</button>';
  cl.querySelector('button').onclick = async () => {
    if (!(await ask('Clear browsing data?', 'This deletes your history, cookies and cache. You’ll be signed out of websites.', 'Clear', 'Cancel'))) return;
    await api.clearData();
    history = []; store.set('history', history);
    toast('Browsing data cleared');
  };
  pr.appendChild(cl);

  // Downloads
  const dl = section('Downloads');
  switchRow(dl, 'askDownload', 'Ask where to save each file', 'Off = straight to your Downloads folder');

  // Updates
  const up = section('Updates');
  up.insertAdjacentHTML('beforeend', `<p class="upd-ver">You’re on <b>Binkx Browse ${esc(APP.version)}</b>${APP.isUpdate ? ' (installed update)' : ''}.<br>
    Download a new Binkx zip from Claude in Binkx and it’ll offer to install itself — or pick one here.</p>
    <div class="btn-row"><button class="btn filled" data-a="pick">Install update from file…</button>
    ${APP.isUpdate ? '<button class="btn text" data-a="reset">Go back to original version</button>' : ''}</div>`);
  up.querySelector('[data-a=pick]').onclick = async () => {
    const pth = await api.pickUpdate();
    if (pth) installUpdateFrom(pth);
  };
  const resetBtn = up.querySelector('[data-a=reset]');
  if (resetBtn) resetBtn.onclick = async () => {
    if (!(await ask('Go back to the original version?', 'Binkx will restart using the version it was first installed with.', 'Go back', 'Cancel'))) return;
    await api.resetUpdate();
    saveSession(true);
    api.relaunch();
  };

  // About
  const ab = section('About');
  ab.insertAdjacentHTML('beforeend', `<div class="about"><img src="../assets/icon.png" alt="">
    <div><b>Binkx Browse</b><br><span>${esc(window.BINKX_RELEASE || 'Version ' + APP.version)} · built on Chromium via Electron</span></div></div>`);
}

const ZOOM_STEPS = [-1.2239, -0.5779, 0, 0.5228, 1.2239]; // ≈ 80%, 90%, 100%, 110%, 125%

/* applies the look-and-feel switches */
function applyLook() {
  const root = document.documentElement;
  root.classList.toggle('compact', !!settings.compact);
  root.classList.add('ui-blur');
  $('#homeBtn').hidden = !settings.showHome;
  $('#claudeBtn').hidden = !settings.showClaude;
  renderBookmarkBar();
  layoutTabs();
}

/* ---------------- dialogs ---------------- */
function ask(title, text, okLabel = 'OK', cancelLabel = 'Cancel', { input = null, danger = false } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form class="dialog-card">
      <h3>${esc(title)}</h3>${text ? `<p class="dialog-text">${esc(text)}</p>` : ''}
      ${input !== null ? `<input class="dialog-input" value="${esc(input)}" />` : ''}
      <div class="dialog-actions">
        ${cancelLabel ? `<button type="button" value="no" class="btn text">${esc(cancelLabel)}</button>` : ''}
        <button type="submit" value="yes" class="btn ${danger ? 'danger' : 'filled'}">${esc(okLabel)}</button>
      </div></form>`;
    document.body.appendChild(d);
    const card = d.querySelector('.dialog-card');
    const inp = d.querySelector('.dialog-input');
    let done = false;
    const finish = (ok) => {
      if (done) return; done = true;
      const value = ok ? (inp ? inp.value.trim() : true) : (inp ? null : false);
      // spring out: tiny swell, then shrink away
      const a = card.animate([
        { transform: 'none', opacity: 1 },
        { transform: 'scale(1.03)', opacity: 1, offset: 0.3 },
        { transform: 'scale(.85)', opacity: 0 }
      ], { duration: dur(300), easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
      a.onfinish = () => { d.close(); d.remove(); resolve(value); };
    };
    d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); finish(true); });
    const cancel = d.querySelector('button[value=no]');
    if (cancel) cancel.onclick = () => finish(false);
    d.addEventListener('cancel', (e) => { e.preventDefault(); finish(false); });
    d.showModal();
    setTimeout(() => (inp ? (inp.focus(), inp.select()) : d.querySelector('button[type=submit]').focus()), 30);
  });
}

/* ---------------- updates ---------------- */
let APP = { version: '1.3.0', isUpdate: false };
async function installUpdateFrom(zipPath) {
  notify({ title: 'Installing update…', icon: 'download', timeout: 0 });
  const r = await api.installUpdate(zipPath);
  if (r && r.ok) {
    saveSession(true);
    notify({ title: `Updated to ${r.version}`, sub: 'Restarting Binkx…', icon: 'check', timeout: 0 });
    setTimeout(() => api.relaunch(), 900);
  } else {
    ask('Couldn’t install that update', (r && r.reason) || 'Something went wrong.', 'OK', '');
  }
}
if (api.onUpdateFound) api.onUpdateFound(({ path: p, version }) => {
  notify({ title: `Binkx ${version} is ready`, sub: 'Restarts and reopens your tabs', icon: 'download', action: 'Install', onAction: () => installUpdateFrom(p), timeout: 0 });
});
if (api.onPopupBlocked) api.onPopupBlocked((url) => notify({ title: 'Pop-up blocked', sub: hostOf(url), icon: 'warn', action: 'Open', onAction: () => createTab(url) }));

/* ---------------- downloads: compact popover under the button ---------------- */
const fmtBytes = (b) => !b ? '0 B' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';
const EXT_HUES = { zip: 4, rar: 4, '7z': 4, pdf: 1, png: 3, jpg: 3, jpeg: 3, gif: 3, webp: 3, mp4: 5, mov: 5, mp3: 6, wav: 6, exe: 0, msi: 0, doc: 0, docx: 0, xls: 3, xlsx: 3, ppt: 7, pptx: 7, mcaddon: 3, mcpack: 3, mcworld: 3 };
let dlOpen = false;
function extBadge(name) {
  const ext = (name.split('.').pop() || '').toLowerCase().slice(0, 4);
  const hs = HUES[EXT_HUES[ext] ?? 0];
  const t = tones(hs.h, hs.s);
  return `<div class="dl-ext" style="--x-bg:${t.container};--x-fg:${t.onContainer}">${esc((ext || 'FILE').toUpperCase())}</div>`;
}
function renderDownloads() {
  const pop = $('#dlpop');
  const list = downloads.length ? downloads.map((d) => {
    const pct = d.total ? Math.round((d.received / d.total) * 100) : 0;
    const sub = d.state === 'completed' ? fmtBytes(d.total || d.received)
      : d.state === 'progressing' ? `${fmtBytes(d.received)}${d.total ? ' of ' + fmtBytes(d.total) : ''}`
      : d.state === 'cancelled' ? 'Cancelled' : 'Failed';
    return `<div class="dl-row ${d.state === 'interrupted' ? 'failed' : ''}" data-id="${d.id}">
      ${extBadge(d.name)}
      <div class="dl-info"><div class="dl-name">${esc(d.name)}</div><div class="dl-sub">${esc(sub)}</div>
        ${d.state === 'progressing' ? `<div class="dl-bar"><i style="width:${pct}%"></i></div>` : ''}</div>
      ${d.state === 'completed' ? '<button class="icon-btn small" title="Show in folder"><svg><use href="#i-folder"/></svg></button>' : ''}
    </div>`;
  }).join('') : '<div class="dl-empty">No downloads yet</div>';
  pop.innerHTML = `<div class="dl-head"><span>Downloads</span>${downloads.some((d) => d.state !== 'progressing') ? '<button class="btn text">Clear</button>' : ''}</div><div class="dl-list">${list}</div>`;
  pop.querySelectorAll('.dl-row').forEach((row) => {
    const d = downloads.find((x) => String(x.id) === row.dataset.id);
    row.addEventListener('click', (e) => {
      if (e.target.closest('.icon-btn')) { api.showInFolder(d.path); return; }
      if (d.state === 'completed') { api.openFile(d.path); closeDownloads(); }
    });
  });
  const clr = pop.querySelector('.dl-head .btn');
  if (clr) clr.onclick = () => { downloads = downloads.filter((d) => d.state === 'progressing'); renderDownloads(); };
}
function openDownloads() {
  if (dlOpen) { closeDownloads(); return; }
  closeMenu(); closeTray();
  const btn = $('#downloadsBtn');
  if (btn.hidden) springIn(btn, { transform: 'scale(0)', opacity: 0 }, 420);
  dlOpen = true;
  renderDownloads();
  const pop = $('#dlpop');
  const r = btn.getBoundingClientRect();
  pop.style.top = r.bottom + 8 + 'px';
  pop.style.right = Math.max(10, window.innerWidth - r.right - 4) + 'px';
  $('#scrim').hidden = false; $('#scrim').classList.add('clear');
  btn.classList.add('active-toggle');
  springIn(pop, { transform: 'scale(.6)', opacity: 0 }, 440);
}
function closeDownloads() {
  if (!dlOpen) return;
  dlOpen = false;
  $('#downloadsBtn').classList.remove('active-toggle');
  $('#scrim').classList.remove('clear');
  if (!trayKind && $('#menu').hidden) $('#scrim').hidden = true;
  springOut($('#dlpop'), { transform: 'scale(1.03)' }, { transform: 'scale(.6)', opacity: 0 }, 300);
}
api.onDownload((d) => {
  const i = downloads.findIndex((x) => x.id === d.id);
  const was = i >= 0 ? downloads[i].state : null;
  if (i < 0) downloads.unshift(d); else downloads[i] = d;
  const btn = $('#downloadsBtn');
  if (btn.hidden) springIn(btn, { transform: 'scale(0)', opacity: 0 }, 420);
  if (was !== 'completed' && d.state === 'completed') {
    btn.classList.remove('done'); void btn.offsetWidth; btn.classList.add('done');
    if (!dlOpen && !/binkx/i.test(d.name)) notify({ title: d.name, sub: 'Downloaded · ' + fmtBytes(d.total || d.received), icon: 'check', action: 'Open', onAction: () => api.openFile(d.path) });
  } else if (was && was !== d.state && d.state === 'interrupted') {
    notify({ title: d.name, sub: 'Download failed', icon: 'warn' });
  }
  const active = downloads.filter((x) => x.state === 'progressing');
  btn.classList.toggle('downloading', active.length > 0);
  const tot = active.reduce((a, x) => a + (x.total || 0), 0);
  const rec = active.reduce((a, x) => a + (x.received || 0), 0);
  btn.querySelector('.dl-ring circle').style.strokeDashoffset = String(106.8 * (1 - (tot ? rec / tot : 0.15)));
  const badge = btn.querySelector('.badge');
  badge.hidden = active.length < 2;
  badge.textContent = active.length;
  if (dlOpen) renderDownloads();
});

/* =========================================================
   MENU
   ========================================================= */
const zoomPct = (lvl) => Math.round(Math.pow(1.2, lvl) * 100);
function setZoom(delta) {
  const tab = activeTab();
  if (!tab || !tab.wv) return;
  tab.zoom = delta === 0 ? 0 : Math.max(-5, Math.min(5, tab.zoom + delta));
  guest(tab, (w) => w.setZoomLevel(tab.zoom));
  updateChrome();
  const z = $('#menu .zval');
  if (z) z.textContent = zoomPct(tab.zoom) + '%';
}

function openMenu() {
  const m = $('#menu');
  if (!m.hidden) { closeMenu(); return; }
  closeTray();
  const tab = activeTab();
  const items = [
    ['newtab', 'New tab', 'Ctrl+T', () => createTab()],
    ['ghost', 'New ghost tab', 'Ctrl+Shift+N', () => createTab(null, { ghost: true })],
    ['home', 'Home', '', () => goHome()],
    ['undo', 'Reopen closed tab', 'Ctrl+Shift+T', reopenClosed],
    'sep',
    ['history', 'History', 'Ctrl+H', () => openTray('history')],
    ['download', 'Downloads', 'Ctrl+J', openDownloads],
    ['bookmarks', 'Bookmarks', 'Ctrl+B', () => openTray('bookmarks')],
    'sep',
    'zoom',
    ['search', 'Find in page', 'Ctrl+F', openFind],
    ['remix', 'Remix this site', '', () => BinkxRemix.start()],
    ['fullscreen', 'Full screen', 'F11', () => api.fullscreen()],
    'sep',
    ['settings', 'Settings', 'Ctrl+,', () => openTray('settings')]
  ];
  // v1.1 menu: two big tiles for new tabs, then calm grouped lists (same design as Android)
  m.innerHTML = '';
  m.classList.add('mx-desk');
  const tiles = document.createElement('div'); tiles.className = 'mx-tiles';
  [items[0], items[1]].forEach(([ic, label, kbd, fn], i) => {
    const b = document.createElement('button'); b.className = 'mx-tile' + (i ? ' ghost' : '');
    b.innerHTML = `<svg><use href="#i-${ic}"/></svg><span>${esc(i ? 'Ghost tab' : label)}<kbd>${kbd}</kbd></span>`;
    b.onclick = () => { closeMenu(); fn(); }; tiles.appendChild(b);
  });
  m.appendChild(tiles);
  let group = null;
  const newGroup = () => { group = document.createElement('div'); group.className = 'mx-list'; m.appendChild(group); };
  newGroup();
  items.slice(2).forEach((it, idx) => {
    if (it === 'sep') { if (group.childElementCount) newGroup(); return; }
    if (it === 'zoom') {
      const z = document.createElement('div');
      z.className = 'mx-zoom';
      z.innerHTML = `<svg><use href="#i-search"/></svg><span class="lbl">Zoom</span><div class="mx-zseg"><button data-d="-1" aria-label="Zoom out">−</button><span class="zval">${zoomPct(tab?.zoom || 0)}%</span><button data-d="1" aria-label="Zoom in">+</button></div>`;
      z.querySelectorAll('button').forEach((b) => b.onclick = () => setZoom(Number(b.dataset.d)));
      group.appendChild(z);
      return;
    }
    const [ic, label, kbd, fn] = it;
    const b = document.createElement('button');
    b.className = 'mx-row';
    b.innerHTML = `<svg><use href="#i-${ic}"/></svg><span>${esc(label)}</span>${kbd ? `<kbd>${kbd}</kbd>` : ''}`;
    b.onclick = () => { closeMenu(); fn(); };
    const hs = HUES[(idx + 2) % HUES.length];
    b.style.setProperty('--mi-c', tones(hs.h, hs.s).primary);
    group.appendChild(b);
  });
  [...m.children].forEach((c, i) => {
    if (MOTION_SCALE) c.animate([{ opacity: 0, transform: 'translateY(-8px) scale(.97)' }, { opacity: 1, transform: 'none' }],
      { duration: dur(380), delay: 20 + i * 30, easing: EASE_SPRING, fill: 'backwards' });
  });
  microTag(m); microPlay(m, 30, 140);
  const r = $('#menuBtn').getBoundingClientRect();
  m.style.top = r.bottom + 8 + 'px';
  m.style.right = window.innerWidth - r.right + 'px';
  $('#scrim').hidden = false;
  $('#scrim').classList.add('clear');
  springIn(m, { transform: 'scale(.6)', opacity: 0 }, 420);
  $('#menuBtn').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(90deg)' }], { duration: 500, easing: EASE_SPRING, fill: 'forwards' });
}
function closeMenu() {
  const m = $('#menu');
  if (m.hidden) return;
  $('#scrim').classList.remove('clear');
  if (!trayKind) $('#scrim').hidden = true;
  springOut(m, { transform: 'scale(1.03)' }, { transform: 'scale(.6)', opacity: 0 }, 280);
  $('#menuBtn').animate([{ transform: 'rotate(90deg)' }, { transform: 'rotate(0)' }], { duration: 500, easing: EASE_SPRING, fill: 'forwards' });
}

function openDevtools() {
  const tab = activeTab();
  const id = guest(tab, (w) => w.getWebContentsId(), null);
  if (id != null) api.devtools(id);
}

/* =========================================================
   FIND IN PAGE
   ========================================================= */
function openFind() {
  const tab = activeTab();
  if (!tab || !tab.wv) return;
  const fb = $('#findbar');
  if (fb.hidden) springIn(fb, { transform: 'translateY(-70px) scale(.8)', opacity: 0 }, 560);
  const inp = $('#findInput');
  inp.focus(); inp.select();
}
function closeFind(instant) {
  const fb = $('#findbar');
  if (fb.hidden) return;
  tabs.forEach((t) => guest(t, (w) => w.stopFindInPage('clearSelection')));
  if (instant) { fb.hidden = true; return; }
  springOut(fb, { transform: 'translateY(6px)' }, { transform: 'translateY(-70px) scale(.8)', opacity: 0 }, 340);
}
function doFind(forward = true, findNext = true) {
  const tab = activeTab();
  const q = $('#findInput').value;
  if (!tab || !tab.wv || !tab.ready) return;
  if (!q) { guest(tab, (w) => w.stopFindInPage('clearSelection')); $('#findCount').textContent = '0/0'; return; }
  guest(tab, (w) => w.findInPage(q, { forward, findNext }));
}
$('#findInput').addEventListener('input', () => doFind(true, false));
$('#findInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doFind(!e.shiftKey, true);
  if (e.key === 'Escape') closeFind();
});
$('#findNext').onclick = () => doFind(true, true);
$('#findPrev').onclick = () => doFind(false, true);
$('#findClose').onclick = () => closeFind();

/* =========================================================
   BUTTONS + SHORTCUTS
   ========================================================= */
$('#newTabBtn').onclick = () => createTab();
$('#backBtn').onclick = () => guest(activeTab(), (w) => w.canGoBack() && w.goBack());
$('#fwdBtn').onclick = () => guest(activeTab(), (w) => w.canGoForward() && w.goForward());
$('#reloadBtn').onclick = () => {
  const t = activeTab();
  if (!t || !t.wv) return;
  if (t.ready === false && !t.loading) { const u = t.url; t.wv.remove(); t.wv = null; loadIn(t, u); return; }
  if (t.loading) guest(t, (w) => w.stop());
  else { t.error = null; guest(t, (w) => w.reload()); const b = $('#reloadBtn'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); }
};
$('#starBtn').onclick = toggleBookmark;
$('#zoomChip').onclick = () => setZoom(0);
$('#downloadsBtn').onclick = openDownloads;
$('#menuBtn').onclick = openMenu;
$('#errRetry').onclick = () => {
  const t = activeTab();
  if (!t || !t.url) return;
  const u = t.url;
  if (t.wv) { t.wv.remove(); t.wv = null; t.ready = false; }
  loadIn(t, u); // fresh page — also recovers from crashed pages
};
$('#minBtn').onclick = () => api.minimize();
$('#maxBtn').onclick = () => api.maximize();
$('#homeBtn').onclick = () => goHome();
// Claude button: jump to an open Claude tab, or open a new one
const isClaude = (u) => { try { return /(^|\.)claude\.ai$/.test(new URL(u).hostname); } catch { return false; } };
// the AI button wears your pinned AI's colours + logo (ChatNeo by default)
function renderAIButton() {
  const ai = pinnedAI(settings), b = $('#claudeBtn');
  b.style.setProperty('--ai-bg', ai.bg); b.style.setProperty('--ai-fg', ai.fg);
  b.innerHTML = `${aiBadgeHtml(ai, 22)}<span>${ai.name}</span>`;
  b.title = `Open ${ai.name}`;
}
renderAIButton();
$('#trBtn').onclick = () => BinkxTranslate.key();
$('#claudeBtn').onclick = () => {
  const ai = pinnedAI(settings);
  const open = tabs.find((t) => t.url && isAIUrl(t.url, ai));
  if (open) activate(open.id);
  else createTab(ai.url, { after: activeTab() });
};
$('#claudeBtn').addEventListener('auxclick', (e) => { if (e.button === 1) createTab(pinnedAI(settings).url, { background: true }); });
$('#closeBtn').onclick = async () => {
  if (settings.confirmClose && tabs.length > 2 &&
      !(await ask(`Close ${tabs.length} tabs?`, settings.startup === 'continue' ? 'They’ll reopen next time you start Binkx.' : 'Your open tabs will be closed.', 'Close Binkx', 'Cancel'))) return;
  saveSession(true);
  api.close();
};
api.onWinState(({ maximized }) => {
  $('#maxBtn').innerHTML = `<svg><use href="#i-${maximized ? 'restore' : 'max'}"/></svg>`;
  $('#maxBtn').title = maximized ? 'Restore' : 'Maximise';
});
api.onOpenTab(({ url, background }) => createTab(url, { background, after: activeTab() }));
api.onSearch((q) => createTab(searchUrl(q), { after: activeTab() }));

function runShortcut(name) {
  const t = activeTab();
  switch (name) {
    case 'new-tab': createTab(); break;
    case 'close-tab': if (t) closeTab(t.id); break;
    case 'reopen-tab': reopenClosed(); break;
    case 'ghost-tab': createTab(null, { ghost: true }); break;
    case 'focus-omnibox': urlInput.focus(); break;
    case 'reload': $('#reloadBtn').click(); break;
    case 'find': openFind(); break;
    case 'bookmark': toggleBookmark(); break;
    case 'history': openTray('history'); break;
    case 'downloads': openDownloads(); break;
    case 'bookmarks': openTray('bookmarks'); break;
    case 'settings': openTray('settings'); break;
    case 'account': openAcct(); break;
    case 'next-tab': case 'prev-tab': {
      if (tabs.length < 2) break;
      const i = tabs.indexOf(t);
      activate(tabs[(i + (name === 'next-tab' ? 1 : -1) + tabs.length) % tabs.length].id);
      break;
    }
    case 'zoom-in': setZoom(1); break;
    case 'zoom-out': setZoom(-1); break;
    case 'zoom-reset': setZoom(0); break;
    case 'back': $('#backBtn').click(); break;
    case 'forward': $('#fwdBtn').click(); break;
    case 'fullscreen': api.fullscreen(); break;
    case 'devtools': openDevtools(); break;
    case 'escape':
      if (acctOpen) closeAcct();
      else if (dlOpen) closeDownloads();
      else if (!$('#menu').hidden) closeMenu();
      else if (trayKind) closeTray();
      else if (!$('#findbar').hidden) closeFind();
      else if (t && t.loading) guest(t, (w) => w.stop());
      break;
    default:
      if (name.startsWith('tab-')) {
        const n = Number(name.slice(4));
        const target = n === 9 ? tabs[tabs.length - 1] : tabs[n - 1];
        if (target) activate(target.id);
      }
  }
}
api.onShortcut(runShortcut);
document.addEventListener('keydown', (e) => {
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  let name = null;
  if (ctrl && e.shiftKey && k === 't') name = 'reopen-tab';
  else if (ctrl && e.shiftKey && k === 'n') name = 'ghost-tab';
  else if (ctrl && e.shiftKey && k === 'i') name = 'devtools';
  else if (ctrl && k === 't') name = 'new-tab';
  else if (ctrl && k === 'w') name = 'close-tab';
  else if (ctrl && k === 'l') name = 'focus-omnibox';
  else if (ctrl && k === 'r') name = 'reload';
  else if (ctrl && k === 'f') name = 'find';
  else if (ctrl && k === 'd') name = 'bookmark';
  else if (ctrl && k === 'h') name = 'history';
  else if (ctrl && k === 'j') name = 'downloads';
  else if (ctrl && k === 'b') name = 'bookmarks';
  else if (ctrl && k === ',') name = 'settings';
  else if (ctrl && k === 'tab') name = e.shiftKey ? 'prev-tab' : 'next-tab';
  else if (ctrl && (k === '=' || k === '+')) name = 'zoom-in';
  else if (ctrl && k === '-') name = 'zoom-out';
  else if (ctrl && k === '0') name = 'zoom-reset';
  else if (ctrl && /^[1-9]$/.test(k)) name = 'tab-' + k;
  else if (e.altKey && k === 'arrowleft') name = 'back';
  else if (e.altKey && k === 'arrowright') name = 'forward';
  else if (k === 'f5') name = 'reload';
  else if (k === 'f11') name = 'fullscreen';
  else if (k === 'f12') name = 'devtools';
  else if (k === 'escape' && document.activeElement !== urlInput && document.activeElement !== $('#findInput')) name = 'escape';
  if (name) { e.preventDefault(); runShortcut(name); }
});

/* =========================================================
   SESSION + STARTUP
   ========================================================= */
let saveTimer;
function saveSession(now) {
  const write = () => { const keep = tabs.filter((t) => !t.ghost); store.set('session', { urls: keep.map((t) => t.url), favs: keep.map((t) => t.favicon || null), active: Math.max(0, keep.indexOf(activeTab())) }); };
  clearTimeout(saveTimer);
  if (now) write(); else saveTimer = setTimeout(write, 400);
}
window.addEventListener('beforeunload', () => saveSession(true));

async function applyMode() {
  isDark = settings.mode === 'dark' || (settings.mode === 'system' && await api.systemDark());
  document.documentElement.classList.toggle('dark', isDark);
  refreshTheme();
  renderShortcuts();
}
api.onThemeChanged(() => { if (settings.mode === 'system') applyMode(); });


/* light/dark switch: the new look spreads out in a circle from where you tapped */
let lastPoint = [innerWidth / 2, 0];
addEventListener('pointerdown', (e) => { lastPoint = [e.clientX, e.clientY]; }, true);
function themeSwap(fn) {
  // v1.1 light/dark switch: the new theme bursts out in a circle from where you tapped while the old one
  // sinks back and dims behind it, then everything settles with a little spring.
  const on = (typeof MOTION_SCALE !== 'undefined' ? MOTION_SCALE : MOTION) > 0;
  if (!on) return fn();
  const [x, y] = lastPoint, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 24;
  if (typeof haptic === 'function') try { haptic('soft'); } catch (e) {}
  const root = document.documentElement;
  if (!document.startViewTransition) { fn(); return; }
  root.classList.add('theme-swapping');
  const t = document.startViewTransition(() => fn());
  const NEW = '::view-transition-new(root)', OLD = '::view-transition-old(root)';
  root.style.setProperty('--vt-x', x + 'px'); root.style.setProperty('--vt-y', y + 'px');
  t.ready.then(() => {
    // burst with a soft, feathered edge and a hint of colour fringing (chromatic aberration) that settles as it grows
    root.animate({ '--vt-r': ['0px', r + 120 + 'px'] }, { duration: 900, easing: 'cubic-bezier(.22,0,0,1)', pseudoElement: NEW, fill: 'forwards' }); // forwards: no flash on the last frame
    root.animate({ filter: ['drop-shadow(5px 0 0 rgba(255,40,80,.55)) drop-shadow(-5px 0 0 rgba(40,140,255,.55))', 'drop-shadow(2px 0 0 rgba(255,40,80,.3)) drop-shadow(-2px 0 0 rgba(40,140,255,.3))', 'drop-shadow(0 0 0 rgba(255,40,80,0)) drop-shadow(0 0 0 rgba(40,140,255,0))'], transform: ['scale(1.03)', 'none'] },
      { duration: 900, easing: 'cubic-bezier(.22,0,0,1)', pseudoElement: NEW, fill: 'forwards' });
    root.animate({ transform: ['scale(1)', 'scale(.97)'], filter: ['brightness(1)', 'brightness(.7)'] }, { duration: 900, easing: 'cubic-bezier(.3,0,0,1)', pseudoElement: OLD, fill: 'forwards' });
  }).catch(() => {});
  t.finished.finally(() => root.classList.remove('theme-swapping'));
}

/* copy the address in one click (button in the address bar + Ctrl+Shift+C) */
function copyAddress() {
  const t = activeTab();
  if (!t || !t.url) return;
  api.clipWrite(t.url);
  const b = $('#copyBtn');
  b.classList.add('done'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('done'), 1400);
  toast('Link copied');
}
$('#copyBtn').onclick = copyAddress;
addEventListener('keydown', (e) => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'c') { e.preventDefault(); copyAddress(); } });

/* press feedback: things squish slightly and spring back (no ripples) */
document.addEventListener('pointerdown', (e) => {
  if (!MOTION_SCALE || e.button !== 0) return;
  const host = e.target.closest('.icon-btn, .btn, .m-item, .bm-chip, .bm-all, .sc, .bm-tile, .segmented button, .claude-btn, .acct-btn, .go-btn');
  if (!host) return;
  host.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }], { duration: 90, easing: 'ease-out', fill: 'forwards' });
  const up = () => {
    host.getAnimations().forEach((a) => a.cancel());
    host.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: dur(420), easing: EASE_SPRING });
    window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
});
// arrows nudge in the direction you're going
const nudge = (btn, x) => btn.querySelector('svg').animate([{ transform: `translateX(${x}px)` }, { transform: 'none' }], { duration: dur(500), easing: EASE_SPRING });
$('#backBtn').addEventListener('click', () => nudge($('#backBtn'), -6));
$('#fwdBtn').addEventListener('click', () => nudge($('#fwdBtn'), 6));


/* =========================================================
   ACCOUNT + BINKX SHARE
   ========================================================= */
let account = store.get('account', null);   // { sub, email, name, picture }
let shareStatus = 'off';
let shareDevices = [];
const shareInbox = store.get('share-inbox', []);
let linkExpT = 0;
function linkArchiveExtra() {
  const old = shareInbox.map((i, n) => [i, n]).filter(([i]) => !linkFresh(i.at));
  return { count: old.length, html: old.map(([i, n]) => `<button class="ls-arc" data-arc="${n}"><span class="lt-ico"><svg><use href="#i-${i.kind === 'file' ? 'download' : i.kind === 'text' ? 'copy' : 'globe'}"/></svg></span><span class="lt-text"><b>${esc(i.title || '')}</b><small>${esc(i.from || '')} · ${timeAgo(i.at)}</small></span></button>`).join('') };
}
window.linkArchiveExtra = linkArchiveExtra;
let acctOpen = false;
let deviceName = 'Windows laptop';

function paintAcctBtn() {
  const b = $('#acctBtn');
  if (account && account.picture) b.innerHTML = `<img src="${esc(account.picture)}" alt="" referrerpolicy="no-referrer"><span class="acct-dot ${shareStatus}"></span>`;
  else if (account) b.innerHTML = `<span class="acct-letter">${esc((account.name || '?')[0].toUpperCase())}</span><span class="acct-dot ${shareStatus}"></span>`;
  else b.innerHTML = '<svg><use href="#i-person"/></svg>';
  b.title = account ? account.name : 'Sign in to Binkx';
  const img = b.querySelector('img');
  if (img) img.onerror = () => { img.replaceWith(Object.assign(document.createElement('span'), { className: 'acct-letter', textContent: (account.name || '?')[0].toUpperCase() })); };
}

async function startShare() {
  if (!account || !window.BinkxShare) return;
  try {
    deviceName = (api.deviceName && await api.deviceName()) || deviceName;
    let devId = store.get('device-id', null);
    if (!devId) { devId = crypto.randomUUID(); store.set('device-id', devId); }
    await BinkxShare.start(account, { id: devId, name: deviceName, platform: 'windows' }, {
      onStatus: (s) => { shareStatus = s; paintAcctBtn(); if (acctOpen) renderAcct(); },
      onDevices: (d) => { shareDevices = d; if (acctOpen) renderAcct(); },
      onTransfer: (t) => linkTransfer(t, notify),
      createSink: async ({ name }) => {
        const id = await api.linkOpen(name);
        return { write: (u8) => api.linkWrite(id, u8), close: () => api.linkClose(id), abort: () => api.linkAbort(id) };
      },
      onMessage: (m) => {
        const from = m.fromName || 'Another device';
        if (m.type === 'tab') {
          pushInbox({ kind: 'tab', title: m.title || hostOf(m.url), url: m.url, from });
          notify({ title: m.title || hostOf(m.url), sub: `From ${from}`, icon: 'send', action: 'Open', onAction: () => createTab(m.url), timeout: 8000 });
        } else if (m.type === 'text') {
          pushInbox({ kind: 'text', title: m.text.slice(0, 80), text: m.text, from });
          notify({ title: m.text.slice(0, 60), sub: `Text from ${from}`, icon: 'send', action: 'Copy', onAction: () => navigator.clipboard.writeText(m.text), timeout: 8000 });
        }
      },
      onFile: async (f) => {
        const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(new Blob([f.bytes])); });
        const p = await api.saveShared(f.name, b64);
        pushInbox({ kind: 'file', title: f.name, path: p, from: f.fromName });
        notify({ title: f.name, sub: `From ${f.fromName || 'another device'} · saved to Downloads`, icon: 'download', action: 'Open', onAction: () => api.openFile(p), timeout: 8000 });
      },
      onError: (msg) => notify({ title: msg, icon: 'warn' })
    });
  } catch (e) { console.error(e); shareStatus = 'offline'; paintAcctBtn(); }
}
function pushInbox(item) {
  shareInbox.unshift({ ...item, at: Date.now() });
  shareInbox.length = Math.min(shareInbox.length, 20);
  store.set('share-inbox', shareInbox);
  if (acctOpen) renderAcct();
}

async function signIn() {
  const wait = notify({ title: 'Continue in your browser', sub: 'Pick your Google account, then come back', icon: 'person', timeout: 0 });
  const r = await api.googleSignIn({});
  if (wait && wait.dismiss) wait.dismiss();
  if (!r || !r.ok) { notify({ title: 'Sign-in didn’t finish', sub: (r && r.reason) || '', icon: 'warn' }); return; }
  const p = parseIdToken(r.idToken);
  if (!p) return;
  account = p;
  store.set('account', account);
  paintAcctBtn();
  notify({ title: `Signed in as ${p.name}`, icon: 'check' });
  startShare();
  if (acctOpen) renderAcct();
}
function signOut() {
  account = null;
  store.set('account', null);
  if (window.BinkxShare) BinkxShare.stop();
  shareStatus = 'off'; shareDevices = [];
  paintAcctBtn();
  if (acctOpen) renderAcct();
  notify({ title: 'Signed out', icon: 'person' });
}

const timeAgo = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; };
function renderAcct() {
  const pop = $('#acctpop');
  pop.classList.add('link-m3');
  // Binkx Link is gone: the account card is just who you are
  pop.innerHTML = account
    ? `<div class="ap-me">${account.picture ? `<img src="${esc(account.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="acct-letter big">${esc(account.name[0])}</span>`}
        <div><b>${esc(account.name)}</b><small>${esc(account.email || '')}</small></div></div>
       <div class="ap-actions"><button class="btn text" data-a="out">Sign out</button></div>`
    : `<div class="ap-hero"><div class="ap-blob"><svg viewBox="0 0 100 100"><path d="${SHAPES[2]}"/></svg><svg class="ap-ico"><use href="#i-person"/></svg></div>
        <h3>Your Binkx account</h3><p>Sign in with Google to show your name and picture in Binkx.</p>
        <button class="btn filled ap-signin"><svg><use href="#i-person"/></svg>Sign in with Google</button></div>`;
  const so = pop.querySelector('[data-a=out]'); if (so) so.onclick = () => { signOut(); renderAcct(); };
  const si = pop.querySelector('.ap-signin'); if (si) si.onclick = signIn;
  if (true) return;
  if (!account) {
    pop.innerHTML = `<div class="ap-hero"><div class="ap-blob"><svg viewBox="0 0 100 100"><path d="${SHAPES[2]}"/></svg><svg class="ap-ico"><use href="#i-send"/></svg></div>
      <h3>Binkx Link</h3><p>Sign in with Google on your laptop and phone to send tabs, text and files between them — instantly, end-to-end encrypted.</p>
      <button class="btn filled ap-signin"><svg><use href="#i-person"/></svg>Sign in with Google</button></div>`;
    pop.querySelector('.ap-signin').onclick = signIn;
    return;
  }
  const tab = activeTab();
  const canSendTab = tab && tab.url && !tab.ghost;
  const devs = shareDevices.length ? shareDevices.map((d) => `<button class="ap-dev" data-dev="${esc(d.id)}" ${canSendTab ? '' : 'data-idle="1"'} title="Send this tab to ${esc(d.name)}">
      <span class="ap-dev-ico"><svg><use href="#i-${d.platform === 'android' ? 'phone' : 'laptop'}"/></svg></span>
      <span class="ap-dev-text"><b>${esc(d.name)}</b><small>${Date.now() - d.seen > 864e5 ? 'Inactive · ' : ''}Seen ${timeAgo(d.seen)}</small></span><span class="dev-rm" data-rm="${esc(d.id)}" role="button" title="Remove ${esc(d.name)}"><svg><use href="#i-close"/></svg></span><svg class="ap-send"><use href="#i-send"/></svg></button>`).join('')
    : `<div class="ap-empty">Sign in to Binkx on your phone with the same Google account and it’ll show up here.</div>`;
  const inbox = shareInbox.map((i, n) => [i, n]).filter(([i]) => linkFresh(i.at)).slice(0, 5).map(([i, n]) => `<button class="ap-in" data-in="${n}"><span class="ap-in-ico"><svg><use href="#i-${i.kind === 'file' ? 'download' : i.kind === 'text' ? 'copy' : 'globe'}"/></svg></span>
      <span class="ap-dev-text"><b>${esc(i.title)}</b><small>${esc(i.from || '')} · ${timeAgo(i.at)}</small></span></button>`).join('');
  pop.innerHTML = `<div class="ap-me">${account.picture ? `<img src="${esc(account.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="acct-letter big">${esc(account.name[0])}</span>`}
      <div><b>${esc(account.name)}</b><small>${esc(account.email || '')}</small></div>
      <span class="ap-status ${shareStatus}">${shareStatus === 'online' ? 'Link on' : 'Connecting…'}</span></div>
    ${linkRadarHtml(shareDevices, 'windows')}
    ${transfersHtml(linkArchiveExtra())}
    <div class="ap-label">Send ${canSendTab ? 'this tab' : ''} to</div>
    <div class="ap-devs">${devs}</div>
    <div class="ap-actions"><button class="btn tonal" data-a="file"><svg><use href="#i-add"/></svg>Send a file</button>
      <button class="btn text" data-a="out">Sign out</button></div>
    ${inbox ? `<div class="ap-label">Received</div><div class="ap-inbox">${inbox}</div>` : ''}`;
  pop.querySelectorAll('.dev-rm').forEach((x) => x.addEventListener('click', (e) => {
    e.stopPropagation(); e.preventDefault();
    const d = shareDevices.find((v) => v.id === x.dataset.rm); BinkxShare.forget(x.dataset.rm); shareDevices = BinkxShare.devices(); renderAcct();
    notify({ title: `${d ? d.name : 'Device'} removed`, sub: 'It’ll come back if you use Binkx on it again', icon: 'check' });
  }, true));
  pop.querySelectorAll('.ap-dev[data-dev]').forEach((b) => b.onclick = async () => {
    if (b.dataset.idle) return;
    try {
      await BinkxShare.sendTab(tab.url, tab.title, b.dataset.dev);
      b.classList.add('sent');
      notify({ title: 'Sent', sub: `${tab.title} → ${shareDevices.find((d) => d.id === b.dataset.dev).name}`, icon: 'check' });
    } catch (e) { notify({ title: 'Couldn’t send', sub: e.message, icon: 'warn' }); }
  });
  clearTimeout(linkExpT); const ms = linkNextExpiry([...shareInbox.map((i) => i.at), ...linkSent.map((t) => t.at)]);
  if (ms) linkExpT = setTimeout(() => { if (pop.isConnected && pop.offsetParent) renderAcct(); }, ms);
  pop.querySelectorAll('.ap-in, [data-arc]').forEach((b) => b.onclick = () => {
    const i = shareInbox[b.dataset.in ?? b.dataset.arc];
    if (i.kind === 'tab') { createTab(i.url); closeAcct(); }
    else if (i.kind === 'file') api.openFile(i.path);
    else navigator.clipboard.writeText(i.text).then(() => notify({ title: 'Copied', icon: 'check' }));
  });
  pop.querySelector('[data-a=file]').onclick = () => $('#shareFile').click();
  pop.querySelector('[data-a=out]').onclick = signOut;
}
$('#shareFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const n = notify({ title: `Sending ${f.name}…`, icon: 'send', timeout: 0 });
  try { await BinkxShare.sendFile(f, 'all'); n.dismiss(); notify({ title: `${f.name} sent`, sub: 'To your other Binkx devices', icon: 'check' }); }
  catch (err) { n.dismiss(); notify({ title: 'Couldn’t send that file', sub: err.message, icon: 'warn' }); }
});
function openAcct() {
  if (acctOpen) { closeAcct(); return; }
  closeMenu(); closeTray(); closeDownloads();
  acctOpen = true;
  renderAcct();
  const pop = $('#acctpop'), r = $('#acctBtn').getBoundingClientRect();
  pop.style.top = r.bottom + 8 + 'px';
  pop.style.right = Math.max(10, window.innerWidth - r.right - 4) + 'px';
  $('#scrim').hidden = false; $('#scrim').classList.add('clear');
  springIn(pop, { transform: 'scale(.6)', opacity: 0 }, 440);
  [...pop.children].forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: dur(380), delay: 40 + i * 30, easing: EASE_SPRING, fill: 'backwards' }));
}
function closeAcct() {
  if (!acctOpen) return;
  acctOpen = false;
  $('#scrim').classList.remove('clear');
  if (!trayKind && $('#menu').hidden && !dlOpen) $('#scrim').hidden = true;
  springOut($('#acctpop'), { transform: 'scale(1.03)' }, { transform: 'scale(.6)', opacity: 0 }, 280);
}
$('#acctBtn').onclick = openAcct;
$('#scrim').addEventListener('click', closeAcct);
$('#ghostBlob') && $('#ghostBlob').setAttribute('d', blobPath(7, 5, 44));


/* =========================================================
   FIRST-RUN SETUP: welcome → sign in → features → look
   ========================================================= */
const ONBOARD_VERSION = 2;
function showOnboarding() {
  const wrap = document.createElement('div');
  wrap.id = 'onboard';
  wrap.innerHTML = '<div class="ob-card"><div class="ob-step"></div><div class="ob-nav"><div class="ob-dots"><i></i><i></i><i></i><i></i></div><div class="ob-btns"></div></div></div>';
  document.body.appendChild(wrap);
  const card = wrap.querySelector('.ob-card'), stepEl = wrap.querySelector('.ob-step'), btns = wrap.querySelector('.ob-btns');
  let step = 0;
  const feat = (hue, icon, title, text) => { const t = tones(HUES[hue].h, HUES[hue].s); return `<div class="ob-feat"><i style="--f-bg:${t.container};--f-fg:${t.onContainer}"><svg><use href="#i-${icon}"/></svg></i><div><b>${title}</b><span>${text}</span></div></div>`; };
  const steps = [
    () => ({ html: `<h1 class="wordmark">${$('#wordmark').innerHTML || ''}</h1><h2>Welcome to Binkx</h2><p>A colourful, bouncy browser that's a bit different. Let's get you set up — it takes a few seconds.</p>`, next: 'Get started' }),
    () => ({ html: `<div class="ap-blob" style="width:96px;height:96px"><svg viewBox="0 0 100 100" style="width:96px;height:96px"><path d="${SHAPES[2]}"/></svg><svg class="ap-ico"><use href="#i-person"/></svg></div>
        <h2>${account ? `Hi ${esc(account.name.split(' ')[0])}!` : 'Sign in'}</h2>
        <p>${account ? 'You’re signed in.' : 'Sign in with Google to send tabs, text and files between Binkx on your laptop and phone.'}</p>
        ${account ? '' : '<button class="ob-google"><b>G</b>Sign in with Google</button>'}`, next: account ? 'Next' : 'Skip for now' }),
    () => ({ html: `<h2>Meet Binkx</h2><div class="ob-feats">
        ${feat(0, 'newtab', 'Rainbow tabs', 'Every tab gets its own colour and Binkx repaints to match.')}
        ${feat(5, 'ghost', 'Ghost mode', 'Private tabs that vanish without a trace. Ctrl+Shift+N.')}
        ${feat(7, 'spark', 'Claude, one tap away', 'The Claude button sits right in your toolbar.')}
      </div>`, next: 'Next' }),
    () => ({ html: `<h2>Pick your look</h2><p>You can change this any time in Settings.</p><div class="ob-modes">
        ${[['system', 'Match system'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button class="ob-mode ${settings.mode === v ? 'sel' : ''}" data-mode="${v}">
          <div class="ob-prev" style="background:${v === 'dark' ? '#1b1b22' : v === 'light' ? '#f4f2fa' : 'linear-gradient(135deg,#f4f2fa 50%,#1b1b22 50%)'};color:${v === 'dark' ? '#fff' : '#000'}"></div><b>${l}</b></button>`).join('')}
      </div>`, next: 'Start browsing' })
  ];
  function show(dir = 1) {
    const s = steps[step]();
    stepEl.innerHTML = s.html;
    btns.innerHTML = `${step > 0 ? '<button class="btn text" data-b="back">Back</button>' : ''}<button class="btn filled" data-b="next">${s.next}</button>`;
    wrap.querySelectorAll('.ob-dots i').forEach((d, i) => d.classList.toggle('on', i === step));
    stepEl.animate([{ opacity: 0, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: dur(480), easing: EASE_SPRING });
    const g = stepEl.querySelector('.ob-google');
    if (g) g.onclick = async () => { await signIn(); if (account) show(0); };
    stepEl.querySelectorAll('[data-mode]').forEach((b) => b.onclick = async () => {
      settings.mode = b.dataset.mode; saveSettings(); await applyMode();
      stepEl.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('sel', x === b));
    });
    btns.querySelector('[data-b=next]').onclick = () => { if (step < steps.length - 1) { step++; show(1); } else finish(); };
    const back = btns.querySelector('[data-b=back]');
    if (back) back.onclick = () => { step--; show(-1); };
  }
  function finish() {
    store.set('onboarded', ONBOARD_VERSION);
    card.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.03)', offset: .3 }, { transform: 'scale(.9)', opacity: 0 }], { duration: dur(360), easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
    wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(420), delay: 120, fill: 'forwards' }).onfinish = () => wrap.remove();
  }
  card.animate([{ transform: 'translateY(30px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(620), easing: EASE_SPRING });
  show(0);
}

(async function start() {
  applyMotion(settings.motion);
  try {
    const sysDark = settings.mode === 'system'
      ? await Promise.race([api.systemDark(), new Promise((r) => setTimeout(() => r(false), 800))])
      : false;
    isDark = settings.mode === 'dark' || !!sysDark;
  } catch { isDark = false; }
  document.documentElement.classList.toggle('dark', isDark);
  try { if (api.appInfo) APP = await api.appInfo(); } catch {}
  if (settings.clearOnExit) { history = []; store.set('history', history); }
  saveSettings(); // sync prefs to the main process
  try { applyLook(); } catch (e) { console.error(e); }
  try {
    const sess = store.get('session', null);
    if (settings.startup === 'continue' && !settings.clearOnExit && sess && Array.isArray(sess.urls) && sess.urls.length) {
      sess.urls.forEach((u, i) => {
        const t = createTab(u, { background: true });
        // site icons come back straight away on restart (they used to vanish until each tab was opened)
        const fav = (sess.favs && sess.favs[i]) || (u && /^https?:/.test(u) ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(u).hostname)}&sz=64` : null);
        if (t && fav && !t.favicon) { t.favicon = fav; try { paintTab(t); } catch (e) {} }
      });
      activate(tabs[Math.max(0, Math.min(sess.active, tabs.length - 1))].id);
    } else if (settings.startup === 'page' && settings.startupUrl) {
      createTab(resolveInput(settings.startupUrl));
    }
  } catch (e) { console.error('Startup tabs failed', e); }
  if (!tabs.length) createTab();
  refreshTheme();
  paintNextColour();
  paintAcctBtn();
  startShare();
  applyHoliday();
  if (store.get('onboarded', 0) < 3) BinkxSetup.start({
    settings, save: saveSettings,
    wordmark: () => { const l = document.querySelector('#ntp .wm-letter'); return l ? l.parentElement.innerHTML : 'Binkx'; },
    themes: THEMES, swatchBg: themeSwatchBg, engines: ENGINES,
    applyTheme: () => refreshTheme(), applyMode: () => themeSwap(applyMode), onAI: () => renderAIButton(),
    account: () => account,
    signIn: async () => { await signIn(); return !!account; },
    features: [['ghost', 'Ghost tabs', 'Browse without leaving a trace.'], ['max', 'Tab Pairs', 'Drop a tab onto another to see both side by side.'],
      ['lock', 'Ad blocker', 'Faster pages with fewer ads.']],
    onDone: () => { store.set('onboarded', 3); renderNtp(); applyHoliday(); }
  });
  window.__binkxStarted = true;
  // opened Binkx on an old version: update first (one click, silent install, reopens itself)
})();
BinkxUpdate.init({
  wordmark: () => { const l = document.querySelector('.wm-letter'); return l ? l.parentElement.innerHTML : 'Binkx'; },
  install: (i) => { if (i.exe) api.ghInstall(i.exe); else api.openExternal ? api.openExternal(i.page) : createTab(i.page); },
  manual: (i) => createTab(i.page || 'https://github.com/oscarowkr/Binkx-Browser/releases/latest'),
  installingText: 'Installing — Binkx will reopen in a sec…',
  hint: 'Binkx closes for a few seconds, then reopens right where you left off.'
});
if (api.onFileOpen) api.onFileOpen((url) => createTab(url));
if (api.onGhState) api.onGhState((d) => BinkxUpdate.state(d));
if (api.onGhShow) api.onGhShow((i) => BinkxUpdate.show(i));
if (api.onGhFound) api.onGhFound((i) => notify({ title: `${i.name || 'Binkx ' + i.version} is here`, sub: 'Update in one click — your tabs stay put', icon: 'download', action: 'Update', onAction: () => BinkxUpdate.show(i), timeout: 15000 }));
new MutationObserver(() => microTag($('#trayBody'))).observe($('#trayBody'), { childList: true, subtree: true });

// holiday logos follow the new tab page around
{ const _rn = renderNtp; renderNtp = function (...a) { const v = _rn.apply(this, a); applyHoliday(); return v; }; }
// new Pixel-style notifications, bottom-left with a close button
BinkxToast.init({ platform: 'windows' });
notify = (o) => BinkxToast.show(o);
toast = (msg, actionLabel, action) => BinkxToast.show({ title: msg, action: actionLabel || '', onAction: action, icon: 'info' });
$('#omnibox').appendChild($('#loadbar')); // loading wave lives inside the address bar now (like Android)

// move any sign-in setup from older builds out of Settings (then forget it here)
(async () => {
  try {
    const old = store.get('settings', {});
    if (old.googleClientId && old.googleClientSecret && api.googleMigrate) await api.googleMigrate({ id: old.googleClientId, secret: old.googleClientSecret });
    delete settings.googleClientId; delete settings.googleClientSecret; saveSettings();
  } catch (e) {}
})();

window.binkxTester = { get: () => api.ghTester ? api.ghTester(null) : Promise.resolve(false), set: async (on) => { await api.ghTester(on); if (api.ghCheck) api.ghCheck(); } };

setTimeout(() => { if (api.appVersion) api.appVersion().then((v) => BinkxPre.check(v)).catch(() => {}); }, 1200);

/* =========================================================
   v1.1 — vertical tabs: a sidebar on the left that collapses to just favicons
   ========================================================= */
function applyTabsSide() {
  const side = settings.tabsSide === 'side';
  const root = document.documentElement;
  let bar = $('#vside');
  if (side && !bar) {
    bar = document.createElement('aside');
    bar.id = 'vside';
    bar.innerHTML = `<div class="vs-head"><button id="vsCollapse" class="icon-btn small" title="Collapse tabs (Ctrl+Shift+E)"><svg><use href="#i-back"/></svg></button><span class="vs-count"></span></div>`;
    $('#app').insertBefore(bar, $('#toolbar'));
    $('#vsCollapse').onclick = () => toggleSideTabs();
    // drag the right edge to resize the sidebar
    const grip = document.createElement('div'); grip.className = 'vs-grip'; bar.appendChild(grip);
    grip.addEventListener('pointerdown', (e) => {
      const root = document.documentElement;
      grip.setPointerCapture(e.pointerId); root.classList.add('vs-resizing');
      // drag it narrow enough and it snaps to just the site icons; drag back out to open it again
      const move = (ev) => {
        const small = ev.clientX < 120;
        if (small !== !!settings.sideCollapsed) { settings.sideCollapsed = small; root.classList.toggle('vcollapsed', small); sideGlide(); }
        if (!small) { settings.sideW = Math.round(Math.min(380, Math.max(170, ev.clientX))); root.style.setProperty('--vtw', settings.sideW + 'px'); }
      };
      const up = () => { grip.removeEventListener('pointermove', move); root.classList.remove('vs-resizing'); saveSettings(); };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up, { once: true });
    });
    grip.addEventListener('dblclick', () => { settings.sideW = 216; document.documentElement.style.setProperty('--vtw', '216px'); saveSettings(); });
  }
  const strip = $('#tabstrip');
  if (side) { bar.appendChild(strip); }
  else if (bar) { $('#titlebar').insertBefore(strip, $('#titlebar .drag-space')); bar.remove(); }
  root.style.setProperty('--vtw', (settings.sideW || 216) + 'px');
  root.classList.toggle('vtabs', side);
  root.classList.toggle('vcollapsed', side && !!settings.sideCollapsed);
  tabs.forEach((t) => t.el && t.el.classList.remove('narrow'));
  paintSideCount();
}
function toggleSideTabs() {
  if (settings.tabsSide !== 'side') return;
  settings.sideCollapsed = !settings.sideCollapsed; saveSettings();
  document.documentElement.classList.toggle('vcollapsed', settings.sideCollapsed);
  sideGlide();
  $('#vsCollapse').title = settings.sideCollapsed ? 'Expand tabs (Ctrl+Shift+E)' : 'Collapse tabs (Ctrl+Shift+E)';
}
function paintSideCount() { const c = document.querySelector('#vside .vs-count'); if (c) c.textContent = `${tabs.filter((t) => !t.ghost).length} tabs`; }
addEventListener('keydown', (e) => { if (e.ctrlKey && e.shiftKey && (e.key === 'E' || e.key === 'e')) { e.preventDefault(); toggleSideTabs(); } });
setInterval(paintSideCount, 1500);
applyTabsSide();

/* v1.2: profiles + No AI */
window.binkxBeforeSwitch = () => { try { saveSession(true); } catch (e) {} };
syncNoAI(settings);
setTimeout(() => BinkxProfiles.gate(), 300);
if (!settings.themeAnim) settings.themeAnim = 'burst';

requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => BinkxBoot.done(), 200)));

// the sidebar snaps to its new width in one go (cheap), and its tabs glide in so it still feels smooth
function sideGlide() {
  if (!MOTION_SCALE) return;
  const items = [...document.querySelectorAll('#vside .tab, #vside #newTabBtn, #vside .vs-head')];
  items.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateX(-10px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: dur(300), delay: Math.min(i, 8) * 18, easing: EASE_SPRING, fill: 'backwards' }));
}

// Windows: no intro / what's new after updates
