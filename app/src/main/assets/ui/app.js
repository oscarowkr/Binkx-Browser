try { window.BinkxNative && BinkxNative.setProfile && BinkxNative.setProfile(BX_PROFILE); } catch (e) {} // profile 2/3 get their own cookies
/* =========================================================
   Binkx for Android — UI logic
   Pages are real Android WebViews (MainActivity.java); this file draws everything around them.
   ========================================================= */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  // each profile keeps its own data (profile 1 keeps the original keys so nothing is lost)
  get(k, d) { try { const v = localStorage.getItem('binkx:' + (BX_PROFILE > 1 ? 'p' + BX_PROFILE + ':' : '') + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('binkx:' + (BX_PROFILE > 1 ? 'p' + BX_PROFILE + ':' : '') + k, JSON.stringify(v)); } catch {} }
};

/* ---------------- native bridge (with a stand-in so the UI can be previewed in a normal browser) ---------------- */
const N = window.BinkxNative || (() => {
  const fake = (ev, d, ms = 250) => setTimeout(() => window.fromNative && window.fromNative(ev, d), ms);
  return {
    ready() {}, version: () => '1.0.0 (preview)',
    newTab(id, url) { if (url) this.load(id, url); },
    load(id, url) {
      fake('loading', { id, on: true, url }, 30);
      fake('progress', { id, p: 60 }, 120);
      fake('title', { id, title: (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } })() }, 200);
      fake('nav', { id, url, canBack: true, canFwd: false }, 220);
      fake('loading', { id, on: false, url }, 320);
    },
    showTab() {}, closeTab() {}, goBack() {}, goForward() {}, reload() {}, stop() {},
    setUi() {}, setSystemBars() {}, setBackEnabled() {}, capture() {},
    suggest(q, token) { fake('suggest', { token, list: [q + ' meaning', q + ' near me', q + ' 2026'] }, 120); },
    share() {}, setPrefs() {}, clearData() {}, openDownload() {}, openDownloadsFolder() {}, exitApp() {},
    newGhostTab(id, url) { if (url) this.load(id, url); }, ghostIsolated: () => true, wipeGhost() {}, setSecure() {}, haptic() {},
    signIn() {}, deviceName: () => 'Preview phone', setPageStyle() {}, saveFile: () => ''
  };
})();
const IS_APP = !!window.BinkxNative;

/* ---------------- motion ---------------- */
function springEasing(zeta, samples = 48) {
  const omega = 14, wd = omega * Math.sqrt(1 - zeta * zeta), T = Math.log(500) / (zeta * omega);
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * T;
    const x = 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + (zeta * omega / wd) * Math.sin(wd * t));
    pts.push(i === samples ? '1' : x.toFixed(4));
  }
  return `linear(${pts.join(', ')})`;
}
// phones get a calmer spring: a small overshoot, then settle
const SPRING = springEasing(0.74), SPRING_SUBTLE = SPRING; // one style everywhere: smooth with a slight bounce
const springOk = CSS.supports('transition-timing-function', SPRING);
let EASE = springOk ? SPRING : 'cubic-bezier(.34,1.56,.64,1)';
let MOTION = 1;
function applyMotion(mode) {
  document.documentElement.classList.toggle('no-motion', mode === 'off');
  MOTION = mode === 'off' ? 0 : 1;
  if (springOk) {
    EASE = SPRING;
    document.documentElement.style.setProperty('--spring', EASE);
  }
}
const dur = (ms) => Math.max(1, ms * MOTION);
function springIn(el, from, d = 440) {
  el.hidden = false;
  return el.animate([from, { transform: 'none', opacity: 1 }], { duration: dur(d), easing: EASE });
}
// close: a small anticipation the other way, then away — and only then hide
function springOut(el, bounce, to, d = 300) {
  return new Promise((res) => {
    const a = el.animate([
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,0,.4,1)' },
      { ...bounce, offset: 0.3, easing: 'cubic-bezier(.5,0,.9,.5)' },
      to
    ], { duration: dur(d), fill: 'forwards' });
    a.onfinish = () => { el.hidden = true; a.cancel(); res(); };
  });
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- shapes ---------------- */
function blobPath(n, amp, R = 44, steps = 160) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2, r = n ? R + amp * Math.cos(n * a) : R;
    d += (i ? 'L' : 'M') + (50 + r * Math.cos(a - Math.PI / 2)).toFixed(2) + ' ' + (50 + r * Math.sin(a - Math.PI / 2)).toFixed(2);
  }
  return d + 'Z';
}
const SHAPES = [blobPath(8, 3.6, 45), blobPath(4, 8, 41), blobPath(6, 5, 44), blobPath(12, 2.2, 46), blobPath(5, 5.5, 43), blobPath(0, 0, 47), blobPath(3, 6, 42), blobPath(2, 5, 43)];
const FLOWER = blobPath(5, 9, 38);
$('#errPath').setAttribute('d', blobPath(9, 4, 45));
const LOGO = window.BINKX_LOGO || {};

/* ---------------- colour ---------------- */
const HUES = [
  { h: 217, s: 89 }, { h: 4, s: 81 }, { h: 44, s: 97 }, { h: 140, s: 60 },
  { h: 328, s: 80 }, { h: 266, s: 72 }, { h: 178, s: 70 }, { h: 24, s: 95 }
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
function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}

// OLED: true-black surfaces for night time (dark mode only)
function oledize(t, h) {
  if (!isDark || !settings.oled) return t;
  return Object.assign(t, { surface: '#000', c: hsl(h, 12, 5.5), ch: hsl(h, 10, 8.5), chh: hsl(h, 9, 12), secondaryContainer: hsl(h, 22, 15), container: hsl(h, 45, 20) },
    t.dimL ? { dimL: [h, 0, 0] } : { surfaceDim: '#000' });
}
function tones(h, s) { return oledize(baseTones(h, s), h); }
function baseTones(h, s) {
  const y = h >= 35 && h <= 75, k = Math.min(1, s / 50); // k: quiet themes (Graphite) stay quiet
  if (!isDark) return {
    primary: hsl(h, Math.min(s, 85), y ? 33 : 42), onPrimary: '#fff', container: hsl(h, 96 * Math.max(k, .25), y ? 76 : 84), onContainer: hsl(h, 75, 17),
    secondaryContainer: hsl(h, 72 * k, 86), tertiary: hsl((h + 70) % 360, 60, 42), tertiaryContainer: hsl((h + 70) % 360, 85, 90),
    surface: hsl(h, 80 * k, 98.4), dimL: [h, 68 * k, 90], c: hsl(h, 72 * k, 94), ch: hsl(h, 62 * k, 90.5), chh: hsl(h, 52 * k, 86.5),
    onSurface: hsl(h, 18, 11), onSurfaceVariant: hsl(h, 10, 31), outline: hsl(h, 8, 50), outlineVariant: hsl(h, 16, 81)
  };
  return {
    primary: hsl(h, Math.min(s, 90), 77), onPrimary: hsl(h, 80, 15), container: hsl(h, 64 * Math.max(k, .2), 33), onContainer: hsl(h, 90, 91),
    secondaryContainer: hsl(h, 40 * k, 27), tertiary: hsl((h + 70) % 360, 70, 78), tertiaryContainer: hsl((h + 70) % 360, 40, 28),
    surface: hsl(h, 30 * k, 11), dimL: [h, 36 * k, 7], c: hsl(h, 31 * k, 14.5), ch: hsl(h, 30 * k, 19), chh: hsl(h, 27 * k, 25),
    onSurface: hsl(h, 16, 91), onSurfaceVariant: hsl(h, 10, 75), outline: hsl(h, 8, 56), outlineVariant: hsl(h, 10, 30)
  };
}
const THEME_VARS = ['--primary', '--on-primary', '--primary-container', '--on-primary-container', '--secondary-container', '--tertiary', '--tertiary-container',
  '--surface', '--surface-dim', '--surface-container', '--surface-container-high', '--surface-container-highest', '--on-surface', '--on-surface-variant', '--outline', '--outline-variant'];
// the brightest version of a hue that white text still reads on (dark mode uses its pale tones instead)
function vivid(h, s) {
  for (let l = 62; l > 30; l -= 2) {
    const a = (s / 100) * Math.min(l, 100 - l) / 100, k = (n) => (n + h / 30) % 12, f = (n) => { const v = l / 100 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
    if (1.05 / (.2126 * f(0) + .7152 * f(8) + .0722 * f(4) + .05) >= 3.7) return hsl(h, s, l);
  }
  return hsl(h, s, 32);
}
// two companion colours either side of the theme's own, for the playful bits
function funColours(hs, set) {
  const sat = hs.s < 20 ? hs.s : Math.max(70, hs.s);
  [['2', 48], ['3', -62]].forEach(([n, by]) => { const t = tones((hs.h + by + 360) % 360, sat); set('--a' + n, t.primary); set('--a' + n + 'c', t.container); set('--a' + n + 'on', t.onContainer); });
  set('--g1', isDark ? tones(hs.h, hs.s).primary : vivid(hs.h, Math.min(sat, 88))); set('--g2', isDark ? tones((hs.h + 48) % 360, sat).primary : vivid((hs.h + 48) % 360, Math.min(sat, 92)));
}
function applyTheme() {
  const cur = activeTab();
  const r = document.documentElement.style;
  if (cur && cur.ghost) { // ghost mode has its own fixed purple-night palette (in style.css)
    THEME_VARS.forEach((k) => r.removeProperty(k));
    document.documentElement.classList.add('ghost');
    N.setSystemBars(false, '#2b2142');
    return;
  }
  document.documentElement.classList.remove('ghost');
  const hs = themeHue(cur);
  const t = tones(hs.h, hs.s);
  const set = (k, v) => r.setProperty(k, v);
  set('--primary', t.primary); set('--on-primary', t.onPrimary); set('--primary-container', t.container); set('--on-primary-container', t.onContainer);
  set('--secondary-container', t.secondaryContainer); set('--tertiary', t.tertiary); set('--tertiary-container', t.tertiaryContainer);
  set('--surface', t.surface); set('--surface-dim', hsl(...t.dimL)); set('--surface-container', t.c); set('--surface-container-high', t.ch);
  set('--surface-container-highest', t.chh); set('--on-surface', t.onSurface); set('--on-surface-variant', t.onSurfaceVariant);
  set('--outline', t.outline); set('--outline-variant', t.outlineVariant);
  funColours(hs, set);
  N.setSystemBars(!isDark, hslHex(...t.dimL)); // window colour behind the status bar + page card (like the Windows app)
  const next = settings.theme === 'rainbow' ? HUES[hueCursor % HUES.length] : hs;
  document.documentElement.style.setProperty('--next-c', tones(next.h, next.s).primary);
}
function themeHue(tab) {
  if (settings.theme === 'living') return (tab && BinkxLiving.hue(tab)) || (tab ? HUES[tab.hue] : HUES[0]);
  if (settings.theme === 'rainbow') return tab ? HUES[tab.hue] : HUES[0];
  const mt = THEMES.find((t) => t.id === settings.theme);
  if (mt && mt.hues) { const [h, s] = mt.hues[(tab ? tab.hue : 0) % mt.hues.length]; return { h, s }; }
  return THEMES.find((t) => t.id === settings.theme) || THEMES.find((t) => t.id === 'eden');
}
function tabTones(tab) { const hs = themeHue(tab); return tones(hs.h, hs.s); }

/* ---------------- settings + data ---------------- */
const ENGINES = {
  google: { name: 'Google', url: 'https://www.google.com/search?q=' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
  ddg: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=' }
};
const DEFAULT_SHORTCUTS = [
  { name: 'Google', url: 'https://www.google.com' }, { name: 'YouTube', url: 'https://m.youtube.com' },
  { name: 'Gmail', url: 'https://mail.google.com' }, { name: 'Maps', url: 'https://maps.google.com' },
  { name: 'Wikipedia', url: 'https://en.m.wikipedia.org' }, { name: 'BBC', url: 'https://www.bbc.co.uk' }, { name: 'Claude', url: 'https://claude.ai' }
];
const settings = Object.assign({
  haptics: true, trKey: false, trLang: 'en', trAuto: false, trNever: [], trSites: [], trFx: true, countMe: true, name: '', oled: false, ai: 'chatneo', lang: 'en', fest: 'auto', adblockStrict: false, theme: 'rainbow', mode: 'system', motion: 'bouncy', engine: 'google', suggestions: true,
  showClaude: true, ntpGreeting: true, ntpShortcuts: true, startup: 'continue', desktop: false, adblock: false, textSize: '100', darkPages: true
}, store.get('settings', {}));
if (settings.motion === 'subtle') settings.motion = 'bouncy'; // old mode folded into the single smooth style
function saveSettings() {
  store.set('settings', settings);
  pushPrefs();
}
function pushPrefs() {
  N.setPrefs(JSON.stringify({ adblock: settings.adblock, adblockStrict: !!settings.adblockStrict, desktop: settings.desktop, textZoom: +settings.textSize || 100, pageDark: !!(isDark && settings.darkPages) }));
}
let shortcuts = store.get('shortcuts', DEFAULT_SHORTCUTS);
let bookmarks = store.get('bookmarks', []);
let history = store.get('history', []);
let downloads = [];

const faviconFor = (url) => { try { return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`; } catch { return ''; } };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u || ''; } };
const searchUrl = (q) => (ENGINES[settings.engine] || ENGINES.google).url + encodeURIComponent(q);
function resolveInput(s) {
  s = String(s || '').trim();
  if (!s) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^(about|data|mailto|tel):/i.test(s)) return s;
  if (/^localhost(:\d+)?(\/|$)/i.test(s) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/|$)/.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /^[^\s/?#]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s)) return 'https://' + s;
  return searchUrl(s);
}
const isClaude = (u) => { try { return /(^|\.)claude\.ai$/.test(new URL(u).hostname); } catch { return false; } };

/* =========================================================
   TABS
   ========================================================= */
let tabs = [];
let activeId = null;
let nextId = 1;
let hueCursor = 0;
const activeTab = () => tabs.find((t) => t.id === activeId);
const normalTabs = () => tabs.filter((t) => !t.ghost);
const ghostTabs = () => tabs.filter((t) => t.ghost);
const GHOST_OK = (() => { try { return N.ghostIsolated ? !!N.ghostIsolated() : true; } catch { return true; } })();

function makeTab(id, url, extra = {}) {
  return Object.assign({ id, url: null, pending: url || null, title: url ? hostOf(url) : 'New tab', hue: hueCursor++ % HUES.length, thumb: (url && typeof thumbCache !== 'undefined' && thumbCache[url]) || null,
    canBack: false, canFwd: false, loading: false, progress: 0, error: null, opener: null, created: false, fromNtp: false, ghost: false }, extra);
}
function createTab(url = null, { background = false, after = null, ghost = false } = {}) {
  const tab = makeTab(nextId++, url, { ghost });
  if (ghost) tab.title = url ? hostOf(url) : 'Ghost tab';
  const idx = after ? tabs.indexOf(after) + 1 : tabs.length;
  tabs.splice(idx, 0, tab);
  if (ghost) N.newGhostTab ? N.newGhostTab(tab.id, '') : N.newTab(tab.id, '');
  else N.newTab(tab.id, '');
  tab.created = true;
  if (!background && !overlayOpen('switcher')) setTimeout(() => newTabReveal(url), 0);
  if (url && !background) startLoad(tab, url);
  if (!background || !activeId) activate(tab.id);
  else render();
  saveSession();
  return tab;
}
function newTabReveal(url) {
  if (!MOTION) return;
  if (url) return pageMotion('open');
  const b = $('.tabs-btn') && $('.tabs-btn').getBoundingClientRect();
  const scr = document.querySelector('.screen:not([hidden])');
  if (!scr || !b) return;
  const x = b.left + b.width / 2, y = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), y);
  scr.animate([{ clipPath: `circle(20px at ${x}px ${y}px)`, transform: 'scale(.96)' }, { clipPath: `circle(${r}px at ${x}px ${y}px)`, transform: 'none' }],
    { duration: dur(560), easing: 'cubic-bezier(.2,0,0,1)' });
  const tb = $('.tabs-btn span');
  if (tb) tb.animate([{ transform: 'none' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'none' }], { duration: dur(500), easing: EASE });
}
function startLoad(tab, url) {
  if (!tab.url) tab.fromNtp = true;
  tab.url = url; tab.pending = null; tab.error = null; tab.loading = true; tab.progress = 10;
  tab.title = hostOf(url);
  N.load(tab.id, url);
  expandBar();
}
function activate(id) {
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return;
  const prev = activeTab();
  if (prev && prev !== tab && prev.url) N.capture(prev.id);
  activeId = id;
  if (tab.pending) startLoad(tab, tab.pending); // restored tabs load the first time you open them
  expandBar();
  applyTheme();
  render();
  saveSession();
}
function closeTab(id) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return;
  const tab = tabs[i];
  if (tab.pair) { const mate = tabs.find((t) => t.id === tab.pair); if (mate) mate.pair = null; tab.pair = null; }
  if (tab.url && !tab.ghost) closedStack.push(tab.url);
  tabs.splice(i, 1);
  const wasShown = activeId === id && !overlayOpen('switcher');
  if (wasShown && tab.url) pageMotion('close');
  N.closeTab(id);
  if (tab.ghost && !ghostTabs().length && N.wipeGhost) {
    N.wipeGhost(); // last ghost tab gone: wipe its cookies & storage
    notify({ title: 'Ghost tabs closed', sub: 'Everything from them is gone', icon: 'ghost' });
  }
  if (!tabs.length) { createTab(); return; }
  if (activeId === id) {
    const opener = tab.opener && tabs.find((t) => t.id === tab.opener);
    const sameKind = tabs.filter((t) => t.ghost === tab.ghost);
    const next = opener || sameKind[Math.min(i, sameKind.length - 1)] || tabs[Math.min(i, tabs.length - 1)];
    activate(next.id);
    if (wasShown) setTimeout(() => pageMotion('open'), tab.url ? 120 : 0);
  } else render();
  saveSession();
}
const closedStack = [];
function pageMotion(kind) {
  if (!MOTION) return;
  if (N.animatePage) N.animatePage(kind);
  // the new-tab page / UI screens get the same motion
  const scr = document.querySelector('.screen:not([hidden])');
  if (!scr) return;
  const k = { open: [{ transform: 'translateY(48px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    left: [{ transform: 'translateX(-70px) scale(.96)', opacity: .4 }, { transform: 'none', opacity: 1 }],
    right: [{ transform: 'translateX(70px) scale(.96)', opacity: .4 }, { transform: 'none', opacity: 1 }] }[kind];
  if (k) scr.animate(k, { duration: dur(460), easing: EASE });
}

function navigate(input) {
  const url = resolveInput(input);
  if (!url) return;
  const tab = activeTab() || createTab();
  startLoad(tab, url);
  closeAllOverlays();
  render();
}
function goHome() {
  const tab = activeTab();
  if (!tab) return;
  Object.assign(tab, { url: null, title: tab.ghost ? 'Ghost tab' : 'New tab', loading: false, error: null, fromNtp: false });
  render();
}

/* ---------------- events from Android ---------------- */
window.fromNative = (ev, d) => {
  const tab = d && d.id != null ? tabs.find((t) => t.id === d.id) : null;
  switch (ev) {
    case 'insets': {
      const r = document.documentElement.style;
      r.setProperty('--st', d.top + 'px'); r.setProperty('--sb', d.bottom + 'px'); r.setProperty('--gb', (d.gest === undefined ? d.bottom : d.gest) + 'px');
      r.setProperty('--sl', d.left + 'px'); r.setProperty('--sr', d.right + 'px'); r.setProperty('--ime', d.ime + 'px');
      break;
    }
    case 'dark': if (settings.mode === 'system') { isDark = !!d.on; applyMode(); } break;
    case 'paneTap': if (tab && tab.id !== activeId) { activeId = tab.id; haptic('soft'); render(); } break;
    case 'loading':
      if (!tab) return;
      if (typeof BinkxTranslate !== 'undefined') d.on ? BinkxTranslate.onNavigate(tab.id) : BinkxTranslate.auto(tab.id);
      if (d.on) BinkxRemix.onNavigate(tab.id); else { BinkxRemix.apply(tab); BinkxLiving.sample(tab); }
      tab.loading = d.on;
      if (d.on) { tab.error = null; tab.progress = Math.max(tab.progress, 8); }
      else tab.progress = 100;
      if (tab.id === activeId) renderBar();
      if (!d.on) { saveSession(); scheduleProbe(tab, 900); }
      else if (tab.smart) { tab.smart = false; if (tab.id === activeId) syncUi(); } // new page: start fresh
      break;
    case 'progress': if (tab) { tab.progress = d.p; if (tab.id === activeId) renderProgress(); } break;
    case 'title':
      if (!tab) return;
      tab.title = d.title || hostOf(tab.url);
      if (!tab.ghost && history[0] && history[0].url === tab.url) { history[0].title = tab.title; store.set('history', history); }
      if (tab.id === activeId) renderBar(); else renderStrip();
      break;
    case 'nav':
      if (!tab) return;
      if (/^https?:/.test(d.url)) { tab.url = d.url; if (!tab.ghost) addHistory(d.url, tab.title); }
      tab.canBack = d.canBack; tab.canFwd = d.canFwd;
      if (tab.id === activeId) render();
      break;
    case 'bottomProbe': if (tab) onBottomProbe(tab, d.hit); break;
    case 'drag': // a finger moved on the page: also covers sites that scroll inside a box
      if (!tab || tab.id !== activeId || overlay) return;
      if (smartPeek) { smartPeek = false; clearTimeout(smartPeekT); if (d.down) barCollapsed = true; syncUi(); }
      else if (d.down) collapseBar();
      else if (!smartOn()) expandBar();
      break;
    case 'scroll':
      if (tab && tab.id === activeId) scheduleProbe(tab);
      if (!tab || tab.id !== activeId || overlay) return;
      if (d.y < 24 || d.dy < -6) expandBar();
      else if (d.dy > 6 && d.y > 80) { if (smartPeek) { smartPeek = false; clearTimeout(smartPeekT); } if (barCollapsed) syncUi(); else collapseBar(); }
      break;
    case 'error':
      if (!tab || d.code === -3) return;
      tab.error = { desc: d.desc, url: d.url };
      tab.loading = false;
      if (tab.id === activeId) render();
      break;
    case 'adopt': {
      const opener = tabs.find((t) => t.id === d.opener);
      const t = makeTab(d.id, null, { opener: d.opener, created: true, url: 'about:blank', title: 'Loading…', ghost: !!d.ghost });
      tabs.splice(opener ? tabs.indexOf(opener) + 1 : tabs.length, 0, t);
      activate(t.id);
      break;
    }
    case 'closed': closeTab(d.id); break;
    case 'thumb': if (tab) { tab.thumb = d.data; thumbSave(tab.url, d.data); if (thumbWaiter && thumbWaiter.id === tab.id) thumbWaiter.done(); if (overlay === 'switcher') updateCardThumb(tab); } break;
    case 'suggest': onSuggest(d); break;
    case 'dl': onDownload(d); break;
    case 'open': { const target = resolveInput(d.url); if (target) createTab(target); break; }
    case 'back': handleBack(); break;
    case 'evalDone': case 'httpDone': window.bxNativeDone && bxNativeDone(d); break;
    case 'toast': notify({ title: d.title }); break;
    case 'pause': saveSession(true); pausedAt = Date.now(); break;
    case 'resume': if (Date.now() - lastUpdateCheck > 10 * 60e3 || d.fromUpdateNotification) checkUpdate(true); break;
    case 'openUpdate': checkUpdate(true); break;
    case 'update': onUpdateInfo(d); break;
    case 'hold': onHold(d); break;
    case 'widget': if (d.what === 'ai') openClaude(); else { createTab(); setTimeout(openSearch, 250); } break;
    case 'key': onKey(d.k); break;
    case 'updateState': BinkxUpdate.state(d); break;
    case 'account': onAccount(d); break;
    case 'shareIn': onShareIn(d); break;
  }
};

/* ---------------- back button / gesture ---------------- */
function handleBack() {
  if (typeof BinkxTranslate !== 'undefined' && BinkxTranslate.closeSheet()) return;
  if (BinkxRemix.back()) return;
  if (overlay) { closeTopOverlay(); return; }
  const tab = activeTab();
  if (!tab) return N.exitApp();
  if (tab.url && tab.canBack) { N.goBack(tab.id); return; }
  if (tab.opener && tabs.some((t) => t.id === tab.opener)) { closeTab(tab.id); return; }
  if (tab.url && tab.fromNtp) { goHome(); return; }
  N.exitApp();
}
function backAvailable() {
  const tab = activeTab();
  return !!overlay || BinkxRemix.on || !!(tab && ((tab.url && tab.canBack) || tab.opener || (tab.url && tab.fromNtp)));
}

/* =========================================================
   LAYOUT SYNC — tells Android how much screen the UI needs
   ========================================================= */
const BAR_FULL = 70, BAR_MINI = 48, BAR_TABLET = 100;
const PAGE_BOTTOM = 0; // pages run right down to the gesture bar; the bar floats over them
// the page floats as a rounded card: radius, side margin, top gap
const pageCard = () => isTablet() ? { r: 32, side: 10, gap: 6 } : { r: 36, side: 0, gap: 0 };
function applyPageStyle() { const c = pageCard(); if (N.setPageStyle) N.setPageStyle(c.r, c.side, c.gap); }
let barCollapsed = false, lastImm = null;
let lastUi = '', lastSpan = '';
let lastShown = null;
let lastSecure = null;
const isTablet = () => window.innerWidth >= 720;
function pageVisible() { const t = activeTab(); return !!(t && t.url && !t.error); }
function syncUi() {
  const tab = activeTab();
  const visible = pageVisible();
  const full = !visible || !!overlay;
  const tablet = isTablet();
  document.documentElement.classList.toggle('tablet', tablet);
  const collapsed = !tablet && (barCollapsed || smartOn()) && visible && !overlay && !smartPeek;
  $('#bar').classList.toggle('smart', smartOn() && !overlay);
  $('#bar').classList.toggle('collapsed', collapsed);
  $('#bar').classList.toggle('page', visible);
  const remixing = visible && !overlay && BinkxRemix.on; // the remix tools take the bar's place
  document.documentElement.classList.toggle('remixing', remixing);
  const barH = tablet ? BAR_TABLET : remixing ? 0 : collapsed ? BAR_MINI : BAR_FULL;
  document.documentElement.style.setProperty('--bar-h', barH + 'px');
  const nEl = $('#notifs');
  const notifH = nEl.childElementCount ? nEl.getBoundingClientRect().height + 16 : 0;
  // page always keeps the slim bar's space; the full bar floats over the bottom of the page (like Safari)
  const key = [full, barH + notifH, tablet, smartOn(), pageLift()].join();
  if (key !== lastUi) {
    lastUi = key;
    N.setUi(full, Math.ceil(barH + notifH), tablet ? BAR_TABLET : 0, tablet ? 0 : (pageLift() ? BAR_MINI : PAGE_BOTTOM));
  }
  // the slim bar is a small pill in the middle: only the pill itself catches taps, either side of it belongs to the page
  const slimW = Math.round(Math.min(230, Math.max(116, 58 + (barLabel(tab) || '').length * 7.6)));
  $('#bar').style.setProperty('--slim-w', slimW + 'px');
  if (N.setTouchSpan) {
    const half = collapsed && !notifH ? slimW / 2 + 6 : 0;
    const span = remixing && !tablet ? [0, 0] : half ? [Math.floor(innerWidth / 2 - half), Math.ceil(innerWidth / 2 + half)] : [-1, -1];
    if (span.join() !== lastSpan) { lastSpan = span.join(); N.setTouchSpan(span[0], span[1]); }
  }
  const imm = visible && !tablet; // the page keeps its full-screen size even while a menu or panel is open
  if (imm !== lastImm && N.setImmersive) { lastImm = imm; N.setImmersive(imm); }
  const mate = visible && tablet && tab.pair ? tabs.find((t) => t.id === tab.pair && t.url && !t.error) : null;
  if (mate && N.showPair) {
    const [l, r] = tabs.indexOf(tab) < tabs.indexOf(mate) ? [tab, mate] : [mate, tab];
    const key = `p${l.id}:${r.id}`;
    if (key !== lastShown) { lastShown = key; N.showPair(l.id, r.id, pairRatio, tab.id); } else if (N.setPairFocus) N.setPairFocus(tab.id);
  } else {
    const shown = visible ? tab.id : -1;
    if (shown !== lastShown) { lastShown = shown; N.showTab(shown); }
  }
  placePairDivider(mate && !overlay ? (tabs.indexOf(tab) < tabs.indexOf(mate) ? tab : mate) : null);
  const secure = !!(tab && tab.ghost) || (overlay === 'switcher' && switcherGhost);
  if (secure !== lastSecure && N.setSecure) { lastSecure = secure; N.setSecure(secure); }
  N.setBackEnabled(backAvailable());
  syncGlass(visible, tablet);
}
/* ---------- frosted glass ----------
   Websites live in their own layer, so Android draws the frosted glass: we tell it where the bar is, every frame while it's moving. */
const blurOn = () => document.documentElement.classList.contains('ui-blur') && !document.documentElement.classList.contains('no-frost');
let glassRaf = 0, glassUntil = 0, lastGlass = '', lastPageBlur = false;
function applyUiStyle() {
  const root = document.documentElement, can = !N.canBlur || N.canBlur();
  root.classList.add('ui-blur');
  root.classList.toggle('no-frost', !can || (typeof LOW_END !== 'undefined' && !!LOW_END)); // older or slower phones stay nearly solid over websites
  syncUi();
}
function glassSpec() {
  const out = [];
  document.querySelectorAll('#bar .nav-island, #bar .tools-island, #notifs .notif').forEach((e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    if (r.width < 6 || r.height < 6 || +c.opacity < .35) return;
    const lim = Math.min(r.width, r.height) / 2;
    out.push([r.left, r.top, r.right, r.bottom, Math.min(lim, parseFloat(c.borderTopLeftRadius) || 0), Math.min(lim, parseFloat(c.borderTopRightRadius) || 0)].map((n) => n.toFixed(1)).join());
  });
  return out.join(';');
}
function syncGlass(visible, tablet) {
  if (!N.setGlass) return;
  const pb = blurOn() && visible && ['sheet', 'panel', 'action', 'search'].includes(overlay);
  if (pb !== lastPageBlur) { lastPageBlur = pb; N.setPageBlur(pb); }
  const want = blurOn() && visible && !tablet && !overlay && !BinkxRemix.on;
  if (!want) { cancelAnimationFrame(glassRaf); glassRaf = 0; if (lastGlass) { lastGlass = ''; N.setGlass(''); } return; }
  glassUntil = performance.now() + 750;
  if (glassRaf) return;
  const tick = () => {
    const g = glassSpec();
    if (g !== lastGlass) { lastGlass = g; N.setGlass(g); }
    glassRaf = performance.now() < glassUntil || document.querySelector('#notifs .notif') ? requestAnimationFrame(tick) : 0;
  };
  glassRaf = requestAnimationFrame(tick);
}
function openSlimBar() {
  if (isTablet() || overlay) return;
  if (smartOn()) { smartPeek = true; haptic('soft'); clearTimeout(smartPeekT); smartPeekT = setTimeout(() => { smartPeek = false; syncUi(); }, 5000); }
  if (barCollapsed) expandBar(); else syncUi();
}
// tapping the slim (scrolled) bar opens it back up instead of doing whatever's under your finger
$('#bar').addEventListener('click', (e) => {
  if ($('#bar').classList.contains('collapsed') && !$('#bar').dataset.held) { e.stopPropagation(); e.preventDefault(); openSlimBar(); }
}, true);
/* ---------- smart bar ----------
   If the website has its own fixed buttons along the bottom (nav bars, cookie banners, chat buttons…),
   Binkx's bar slims down and the page makes room above it, so nothing important is ever hidden. */
let smartPeek = false, smartPeekT = 0, probeTimer = 0;
const pageLift = () => { const t = activeTab(); return !!(t && t.smart === 2 && !isTablet()); }; // only when something sits right under the slim bar
const smartOn = () => { const t = activeTab(); return !!(t && t.smart && !isTablet()); };
function scheduleProbe(tab, wait = 350) {
  if (!N.probeBottom || isTablet()) return;
  clearTimeout(probeTimer);
  // check a few times: lots of sites (and web apps) only draw their bottom nav after a loading screen
  const steps = [wait, 2500, 5000, 9000];
  const run = (i) => { probeTimer = setTimeout(() => { if (tab.id !== activeId || !tab.url || tab.smart === 2) return; N.probeBottom(tab.id, BAR_FULL + 12); if (i + 1 < steps.length) run(i + 1); }, i ? steps[i] - steps[i - 1] : steps[0]); };
  run(0);
}
function onBottomProbe(tab, hit) {
  hit = +hit || 0;
  if (hit <= (+tab.smart || 0)) return;
  tab.smart = hit;
  if (tab.id === activeId) { smartPeek = false; syncUi(); }
}
// press and hold the bar to tuck it away any time (swiping down at the screen edge clashes with Android's one-handed mode); tap the slim bar to bring it back
(() => {
  let t = 0, x0 = 0, y0 = 0;
  const bar = $('#bar');
  const cancel = () => clearTimeout(t);
  bar.addEventListener('touchstart', (e) => {
    if (barCollapsed || overlay || isTablet()) return;
    const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY;
    t = setTimeout(() => { haptic('confirm'); bar.dataset.held = '1'; collapseBar(); setTimeout(() => { delete bar.dataset.held; }, 400); }, 480);
  }, { passive: true });
  bar.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (Math.hypot(p.clientX - x0, p.clientY - y0) > 10) cancel(); }, { passive: true });
  bar.addEventListener('touchend', cancel, { passive: true });
  bar.addEventListener('touchcancel', cancel, { passive: true });
  // the hold shouldn't also count as a tap on whatever button was under your finger
  bar.addEventListener('click', (e) => { if (bar.dataset.held) { e.stopPropagation(); e.preventDefault(); } }, true);
  bar.addEventListener('contextmenu', (e) => e.preventDefault());
})();
// no buzz when the smart bar tucks itself away for a site's own buttons — only when you do it
const barBuzz = () => { if (!smartOn()) haptic('soft'); };
function collapseBar() { if (!barCollapsed && !isTablet()) { barCollapsed = true; barBuzz(); syncUi(); } }
function expandBar() { if (barCollapsed) { barCollapsed = false; barBuzz(); syncUi(); } }
window.addEventListener('resize', () => {
  const was = document.documentElement.classList.contains('tablet');
  if (was !== isTablet()) { lastUi = ''; render(); applyPageStyle(); } // folded / unfolded / rotated
});
let lastHaptic = 0;
const haptic = (k) => { if (settings.haptics === false) return; lastHaptic = performance.now(); try { N.haptic && N.haptic(k); } catch {} };
// every control answers your finger: switches click on/off, pickers tick, everything else gets a light tap (unless it already buzzed)
document.addEventListener('click', (e) => {
  const el = e.target.closest && e.target.closest('button, [role=button], .row, .sugg, summary'); if (!el || el.disabled) return;
  const at = performance.now();
  setTimeout(() => {
    if (lastHaptic >= at - 60) return;
    const sw = el.classList.contains('ux-sw') ? el : el.querySelector('.switch');
    if (sw) return haptic(sw.classList.contains('on') ? 'on' : 'off');
    haptic(el.closest('.segmented, .lang-grid, .swatches, .ai-grid, .pick-swatches') ? 'segment' : 'soft');
  }, 0);
}, true);

/* =========================================================
   RENDER
   ========================================================= */
function render() {
  const tab = activeTab();
  const ghost = !!(tab && tab.ghost);
  document.documentElement.classList.toggle('ghost', ghost);
  const ntp = !(tab && tab.url);
  $('#ntp').hidden = !ntp || ghost;
  $('#ghostNtp').hidden = !ntp || !ghost;
  $('#ghostWarn').hidden = GHOST_OK;
  $('#errorPage').hidden = !(tab && tab.url && tab.error);
  if (tab && tab.error) $('#errDetail').textContent = `${hostOf(tab.error.url)} — ${tab.error.desc || 'something went wrong'}`;
  if (ntp && !ghost) renderNtp();
  renderBar();
  renderStrip();
  syncUi();
}
function barLabel(tab) {
  if (!tab || !tab.url) return null;
  try {
    const u = new URL(tab.url);
    if ((u.hostname.includes('google.') && u.pathname === '/search') || /bing\.com|duckduckgo\.com|ecosia\.org/.test(u.hostname)) {
      const q = u.searchParams.get('q');
      if (q) return q;
    }
  } catch {}
  return hostOf(tab.url);
}
function iconFor(tab) {
  if (!tab || !tab.url) return tab && tab.ghost ? 'ghost' : 'search';
  if (tab.ghost) return 'ghost';
  return tab.url.startsWith('https://') ? 'lock' : tab.url.startsWith('http://') ? 'warn' : 'globe';
}
function faceHtml(tab) {
  const label = barLabel(tab);
  return `<span class="omni-icon ${tab && tab.url && tab.url.startsWith('http://') ? 'insecure' : ''}"><svg><use href="#i-${iconFor(tab)}"/></svg></span>
    <span class="omni-text ${label ? '' : 'placeholder'}">${esc(label || (tab && tab.ghost ? 'Search privately' : 'Search or type a web address'))}</span>`;
}
function renderBar() {
  const tab = activeTab();
  const label = barLabel(tab);
  // phone pill
  const face = $('#pillFace');
  face.innerHTML = faceHtml(tab);
  // reload stays the same element so it can animate (spin on tap, morph into stop while loading)
  document.querySelectorAll('.pill-reload').forEach((rl) => {
    if (!rl.classList.contains('t-reload')) rl.hidden = !(tab && tab.url);
    rl.classList.toggle('loading', !!(tab && tab.loading));
    rl.setAttribute('aria-label', tab && tab.loading ? 'Stop' : 'Reload');
  });
  // tablet
  document.querySelectorAll('.t-omni').forEach((o) => { o.innerHTML = faceHtml(tab); });
  // collapsed mini label
  $('#bar .mini-icon').innerHTML = `<svg><use href="#i-${iconFor(tab)}"/></svg>`;
  $('#bar .mini-text').textContent = label || '';
  // buttons
  const count = (tab && tab.ghost ? ghostTabs() : normalTabs()).length;
  document.querySelectorAll('.tab-count').forEach((c) => { c.textContent = count > 99 ? ':D' : count; });
  document.querySelectorAll('[data-act=back]').forEach((b) => { b.disabled = !(tab && tab.canBack); });
  document.querySelectorAll('[data-act=fwd]').forEach((b) => { b.disabled = !(tab && tab.canFwd); });
  document.querySelectorAll('[data-act=claude]').forEach((b) => { b.hidden = !settings.showClaude || !!(tab && tab.ghost); });
  renderProgress();
}
// Material 3 Expressive wavy progress: the wave travels while loading and fills as the page loads,
// then flattens out and fades when done
function renderProgress() {
  const tab = activeTab();
  const on = !!(tab && tab.url && tab.loading);
  document.querySelectorAll('.pill-progress, .t-progress').forEach((p) => bxWave(p, on, on ? Math.max(6, tab.progress || 0) / 100 : null));
}
function spinReload(btn) {
  if (!btn || !MOTION) return;
  btn.querySelector('.ic-reload, svg').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: dur(650), easing: EASE });
  btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82)', offset: 0.25 }, { transform: 'scale(1)' }], { duration: dur(420), easing: 'ease-out' });
}
function renderStrip() {
  if (!isTablet()) return;
  const strip = $('#tabstrip');
  const before = new Map([...strip.querySelectorAll('.strip-tab')].map((el) => [el.dataset.id, el.getBoundingClientRect().left]));
  strip.innerHTML = '';
  const cur = activeTab();
  const list = cur && cur.ghost ? ghostTabs() : normalTabs();
  list.forEach((t, i) => {
    const tt = tabTones(t);
    const b = document.createElement('div');
    const mate = t.pair && list.find((x) => x.id === t.pair);
    const pairSide = mate ? (list.indexOf(mate) > i ? ' pair-l' : ' pair-r') : '';
    b.className = 'strip-tab' + (t.id === activeId || (mate && mate.id === activeId) ? ' active' : '') + (t.id === activeId ? ' focus' : '') + pairSide;
    b.dataset.id = t.id;
    b.style.setProperty('--tab-c', t.ghost ? '#b89cff' : tt.primary);
    b.style.setProperty('--tab-container', t.ghost ? '#3b2a5c' : tt.container);
    b.style.setProperty('--tab-on', t.ghost ? '#efe6ff' : tt.onContainer);
    b.innerHTML = `${t.ghost ? '<svg class="flower"><use href="#i-ghost"/></svg>' : t.url && t.url !== 'about:blank' ? `<img class="fav" src="${esc(faviconFor(t.url))}" alt="">` : `<svg class="flower" viewBox="0 0 100 100"><path d="${FLOWER}"/></svg>`}
      <span class="st-title">${esc(t.title)}</span><button class="st-x" aria-label="Close tab"><svg><use href="#i-close"/></svg></button>`;
    const img = b.querySelector('img');
    if (img) img.onerror = () => { img.style.visibility = 'hidden'; };
    b.addEventListener('click', (e) => { if (b._dragged) return; if (e.target.closest('.st-x')) stripClose(b, t); else activate(t.id); });
    stripDrag(b, t);
    strip.appendChild(b);
    // springs, like Windows: new tabs grow in, the others glide to their new spots
    if (!MOTION) return;
    const was = before.get(String(t.id));
    if (was == null) b.animate([{ opacity: 0, transform: 'translateY(8px) scale(.85)', maxWidth: '0px' }, { opacity: 1, transform: 'none', maxWidth: '240px' }], { duration: dur(460), easing: EASE });
    else { const dx = was - b.getBoundingClientRect().left; if (Math.abs(dx) > 1) b.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: dur(480), easing: EASE }); }
  });
  const nb = document.createElement('button');
  nb.className = 'strip-new';
  nb.setAttribute('aria-label', 'New tab');
  nb.innerHTML = `<svg><use href="#i-${cur && cur.ghost ? 'ghost' : 'add'}"/></svg>`;
  nb.onclick = () => createTab(null, { ghost: !!(cur && cur.ghost) });
  strip.appendChild(nb);
  const act = strip.querySelector('.focus');
  if (act) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function stripClose(b, t) {
  haptic('tick');
  if (!MOTION) return closeTab(t.id);
  b.style.pointerEvents = 'none';
  b.animate([{ opacity: 1, transform: 'none', maxWidth: b.offsetWidth + 'px' }, { opacity: 0, transform: 'scale(.8)', maxWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }], { duration: dur(220), easing: 'cubic-bezier(.3,0,.8,.15)', fill: 'forwards' }).onfinish = () => closeTab(t.id);
}
// hold a tab, then drag: drop on a tab's edge to move it there, or on its middle to make a Tab Pair (just like Windows)
function stripDrag(el, t) {
  let hold = 0, sx = 0, dragging = false, startX = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.st-x')) return;
    sx = e.clientX; el._dragged = false;
    hold = setTimeout(() => { dragging = true; startX = sx; haptic('confirm'); el.classList.add('lifted'); el.setPointerCapture(e.pointerId); }, 300);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) { if (Math.abs(e.clientX - sx) > 8) clearTimeout(hold); return; }
    el._dragged = true;
    el.style.transform = `translateX(${e.clientX - startX}px) scale(1.05)`;
    const over = [...$('#tabstrip').querySelectorAll('.strip-tab')].find((o) => { if (o === el) return false; const r = o.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right; });
    $('#tabstrip').querySelectorAll('.strip-tab').forEach((o) => o.classList.remove('drop-l', 'drop-r', 'drop-pair'));
    if (over) { const r = over.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; over.classList.add(x < .3 ? 'drop-l' : x > .7 ? 'drop-r' : 'drop-pair'); }
  });
  const end = () => {
    clearTimeout(hold);
    if (!dragging) return;
    dragging = false; el.classList.remove('lifted'); el.style.transform = '';
    const over = $('#tabstrip').querySelector('.drop-l, .drop-r, .drop-pair');
    // dragging a paired tab anywhere else splits the pair
    if (t.pair && !(over && over.classList.contains('drop-pair'))) { const m = tabs.find((x) => x.id === t.pair); if (m) m.pair = null; t.pair = null; haptic('soft'); }
    if (over) {
      const target = tabs.find((x) => x.id === Number(over.dataset.id));
      if (over.classList.contains('drop-pair')) pairTabs(target, t);
      else { const from = tabs.indexOf(t); tabs.splice(from, 1); tabs.splice(tabs.indexOf(target) + (over.classList.contains('drop-r') ? 1 : 0), 0, t); saveSession(); }
      over.classList.remove('drop-l', 'drop-r', 'drop-pair');
    }
    setTimeout(() => { el._dragged = false; }, 50);
    renderStrip(); syncUi();
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
/* ---------------- Tab Pairs (tablets) ---------------- */
var pairRatio = 0.5;
function pairTabs(a, b) {
  if (!a || !b || a === b || !isTablet()) return;
  [a, b].forEach((x) => { if (x.pair) { const m = tabs.find((y) => y.id === x.pair); if (m) m.pair = null; } });
  a.pair = b.id; b.pair = a.id;
  tabs.splice(tabs.indexOf(b), 1); tabs.splice(tabs.indexOf(a) + 1, 0, b); // pairs sit together
  if (b.pending) startLoad(b, b.pending);
  activeId = b.id; haptic('confirm');
  notify({ title: 'Tab Pair made', sub: 'Drag the middle bar to resize · hold a tab to split them', icon: 'check' });
  render(); saveSession();
}
function unpairTab(t) { const m = t && t.pair && tabs.find((x) => x.id === t.pair); if (m) m.pair = null; if (t) t.pair = null; render(); }
function placePairDivider(left) {
  let d = $('#pairDiv');
  if (!left) { if (d) d.hidden = true; return; }
  if (!d) {
    d = document.createElement('div'); d.id = 'pairDiv'; d.innerHTML = '<i></i>';
    document.body.appendChild(d);
    let sx = 0, r0 = 0, raf = 0;
    d.addEventListener('pointerdown', (e) => { d.setPointerCapture(e.pointerId); sx = e.clientX; r0 = pairRatio; d.classList.add('drag'); haptic('tick'); });
    d.addEventListener('pointermove', (e) => {
      if (!d.classList.contains('drag')) return;
      const pr = pageRect();
      pairRatio = Math.min(.75, Math.max(.25, r0 + (e.clientX - sx) / (pr.width - 12)));
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; N.setPairRatio(pairRatio); placePairDivider(tabs.find((t) => t.pair) && $('#pairDiv')._left); });
    });
    const up = () => {
      if (!d.classList.contains('drag')) return;
      d.classList.remove('drag');
      const snap = [1 / 3, .5, 2 / 3].find((s) => Math.abs(s - pairRatio) < .04); // gentle snap to thirds and half
      if (snap) { pairRatio = snap; N.setPairRatio(snap); }
      haptic('soft'); placePairDivider(d._left);
    };
    d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
  }
  d._left = left;
  const pr = pageRect();
  const x = pr.left + (pr.width - 12) * pairRatio;
  Object.assign(d.style, { left: x - 10 + 'px', top: pr.top + 'px', height: pr.height + 'px' });
  d.hidden = false;
}

/* ---------------- bar buttons ---------------- */
$('#bar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) {
    const t = activeTab();
    switch (b.dataset.act) {
      case 'back': if (t) N.goBack(t.id); break;
      case 'fwd': if (t) N.goForward(t.id); break;
      case 'reload': if (t && t.url) { if (t.loading) N.stop(t.id); else { spinReload(b); N.reload(t.id); } } break;
      case 'claude': openClaude(); break;
      case 'translate': BinkxTranslate.key(); break;
      case 'tabs': haptic('tick'); openSwitcher(); break;
      case 'menu': openSheet(); break;
    }
    return;
  }
  if (e.target.closest('.pill-reload')) { const t = activeTab(); if (t && t.url) { if (t.loading) N.stop(t.id); else { spinReload(e.target.closest('.pill-reload')); haptic('tap'); N.reload(t.id); } } return; }
  if (e.target.closest('#mini')) { expandBar(); return; }
  if (e.target.closest('.t-omni')) openSearch();
});

/* ---------------- the pill: tap to search, swipe sideways to flip tabs (like Safari) ---------------- */
(() => {
  const pill = $('#pill'), face = $('#pillFace'), peekL = $('#peekL'), peekR = $('#peekR');
  let sx = null, sy = 0, dx = 0, mode = null, w = 0;
  const siblings = () => {
    const cur = activeTab();
    const list = cur && cur.ghost ? ghostTabs() : normalTabs();
    const i = list.indexOf(cur);
    return { list, i, prev: list[i - 1], next: list[i + 1] };
  };
  const peekLabel = (t) => t ? esc(barLabel(t) || (t.ghost ? 'Ghost tab' : 'New tab')) : '<span style="opacity:.6">New tab</span>';
  let slimAtDown = false;
  pill.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.pill-reload')) return;
    sx = e.clientX; sy = e.clientY; dx = 0; mode = null; w = pill.offsetWidth;
    pill.classList.add('pressed');
    slimAtDown = $('#bar').classList.contains('collapsed');
    const s = siblings();
    peekL.innerHTML = s.prev ? peekLabel(s.prev) : '';
    peekR.innerHTML = peekLabel(s.next); // swiping past the last tab makes a new one
  });
  pill.addEventListener('pointermove', (e) => {
    if (sx === null) return;
    dx = e.clientX - sx;
    if (!mode && (Math.abs(dx) > 8 || Math.abs(e.clientY - sy) > 8)) {
      mode = Math.abs(dx) > Math.abs(e.clientY - sy) ? 'swipe' : 'none';
      if (mode === 'swipe') pill.setPointerCapture(e.pointerId);
    }
    if (mode !== 'swipe') return;
    const s = siblings();
    const resist = (dx > 0 && !s.prev) ? 0.35 : 1; // rubber-band at the first tab
    const x = dx * resist;
    const past = dx < -70 || (dx > 70 && !!s.prev); if (past !== pill.bxPast) { if (pill.bxPast !== undefined || past) haptic(past ? 'edge' : 'soft'); pill.bxPast = past; }
    face.style.transform = `translateX(${x}px)`;
    peekL.style.transform = `translateX(${x - w}px)`;
    peekR.style.transform = `translateX(${x + w}px)`;
  });
  const end = () => {
    if (sx === null) return;
    sx = null;
    pill.classList.remove('pressed'); pill.bxPast = undefined;
    if (mode !== 'swipe') { if (mode) return;
      if (slimAtDown) { openSlimBar(); return; }                          // slim bar: first tap only opens it back up
      if ($('#bar').classList.contains('collapsed')) return;              // you just held it to tuck it away
      haptic('tap'); openSearch(); return; }
    const s = siblings();
    const go = dx < -70 ? 'next' : dx > 70 && s.prev ? 'prev' : null;
    const anim = (el, to, d = 360) => el.animate([{ transform: el.style.transform || 'none' }, { transform: to }], { duration: dur(d), easing: EASE, fill: 'forwards' });
    pill.classList.add('swiping');
    if (!go) {
      [[face, 'none'], [peekL, 'translateX(-100%)'], [peekR, 'translateX(100%)']].forEach(([el, to]) => { anim(el, to).onfinish = function () { el.style.transform = ''; this.cancel(); pill.classList.remove('swiping'); }; });
      return;
    }
    haptic('tick');
    const out = go === 'next' ? -w : w;
    const inc = go === 'next' ? peekR : peekL;
    const a1 = face.animate([{ transform: face.style.transform }, { transform: `translateX(${out}px)` }], { duration: dur(220), easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' });
    inc.animate([{ transform: inc.style.transform }, { transform: 'translateX(0)' }], { duration: dur(220), easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' });
    a1.onfinish = () => {
      if (go === 'next') { if (s.next) activate(s.next.id); else createTab(null, { ghost: !!(activeTab() && activeTab().ghost) }); }
      else activate(s.prev.id);
      pageMotion(go === 'next' ? 'right' : 'left');
      face.getAnimations().forEach((a) => a.cancel()); peekL.getAnimations().forEach((a) => a.cancel()); peekR.getAnimations().forEach((a) => a.cancel());
      face.style.transform = peekL.style.transform = peekR.style.transform = '';
      pill.classList.remove('swiping');
      face.animate([{ transform: `translateX(${go === 'next' ? 24 : -24}px)`, opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: dur(420), easing: EASE });
    };
  };
  pill.addEventListener('pointerup', end);
  pill.addEventListener('pointercancel', () => { sx = null; pill.classList.remove('pressed'); face.style.transform = peekL.style.transform = peekR.style.transform = ''; });
})();

/* ---------------- new tab page ---------------- */
let shortcutsKey = '';
function renderNtp() {
  const wm = $('#wordmark');
  if (!wm.childElementCount) wm.innerHTML = wordmarkHtml();
  const h = new Date().getHours();
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  $('#greeting').textContent = `${part}${settings.name ? ', ' + settings.name : ''}`;
  $('#greeting').hidden = !settings.ntpGreeting;
  const wrap = $('#shortcuts');
  wrap.hidden = !settings.ntpShortcuts;
  const key = JSON.stringify(shortcuts) + isDark;
  if (key === shortcutsKey && wrap.childElementCount) return;
  shortcutsKey = key;
  wrap.innerHTML = '';
  shortcuts.forEach((s, i) => {
    const hs = HUES[i % HUES.length], t = tones(hs.h, hs.s);
    const el = document.createElement('button');
    el.className = 'sc';
    el.style.setProperty('--sc-container', t.container); el.style.setProperty('--sc-on', t.onContainer);
    el.style.animationDelay = 80 + i * 35 + 'ms';
    el.innerHTML = `<div class="sc-shape"><svg class="shape" viewBox="0 0 100 100"><path d="${SHAPES[i % SHAPES.length]}"/></svg><img alt=""></div><div class="sc-name">${esc(s.name)}</div>`;
    const img = el.querySelector('img');
    img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'letter', textContent: (s.name[0] || '?').toUpperCase() }));
    img.src = faviconFor(s.url);
    el.onclick = () => navigate(s.url);
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); haptic('long'); openPanel('shortcut', i); });
    wrap.appendChild(el);
  });
  if (shortcuts.length < 12) {
    const add = document.createElement('button');
    add.className = 'sc add';
    add.innerHTML = `<div class="sc-shape"><svg class="shape" viewBox="0 0 100 100"><path d="${SHAPES[1]}"/></svg><svg style="position:relative;color:var(--on-surface-variant)"><use href="#i-add"/></svg></div><div class="sc-name">Add</div>`;
    add.onclick = () => openPanel('shortcut', -1);
    wrap.appendChild(add);
  }
}
function wordmarkHtml(animate = true) {
  const H = 427;
  const parts = [{ f: 'b', w: 277, gap: 0, c: '#4285f4' }, { f: 'i', w: 97, gap: 5, c: '#ea4335' }, { f: 'n', w: 249, gap: 16, c: '#fbbc04' },
    { f: 'k', w: 251, gap: 23, c: '#4285f4' }, { f: 'x', w: 251, gap: 0, c: '#34a853' }];
  return parts.map((p, i) => `<span class="wm-letter" style="--w:${p.w / H};--g:${p.gap / H};--c:${p.c};-webkit-mask-image:url(${LOGO[p.f]});${animate ? `animation-delay:${i * 55}ms` : 'animation:none'}"></span>`).join('');
}
$('#ghostBlob').setAttribute('d', blobPath(7, 5, 44));
$('#ghostSearch').onclick = () => openSearch();

/* =========================================================
   OVERLAYS (search, tabs, menu, panels)
   ========================================================= */
let overlay = null;
const overlayStack = [];
const overlayOpen = (n) => overlayStack.includes(n);
$('#pill').addEventListener('contextmenu', (e) => { e.preventDefault(); const t = activeTab(); if (t && t.url) copyText(t.url, 'Link copied'); });
async function showOverlay(name) {
  overlayStack.push(name);
  overlay = name;
  syncUi();            // grow the UI to full screen first…
  await nextFrame();   // …then animate inside it
}
function hideOverlay(name) {
  const i = overlayStack.lastIndexOf(name);
  if (i >= 0) overlayStack.splice(i, 1);
  overlay = overlayStack[overlayStack.length - 1] || null;
  syncUi();
}
function closeTopOverlay() {
  if (overlay === 'setup') return;
  if (overlay === 'update') return; // can't back out of a required update
  if (overlay === 'prelock') return; // test builds stay locked until the code is entered
  if (overlay === 'profiles') return; // pick who's browsing first
  if (overlay === 'boot') return;
  if (overlay === 'whatsnew') return;
  if (overlay === 'action') return closeActionCard();
  if (overlay === 'search') closeSearch();
  else if (overlay === 'switcher') closeSwitcher();
  else if (overlay === 'sheet') closeSheet();
  else if (overlay === 'panel') { if (panelKind === 'settings' && window.bxSetBack && bxSetBack()) return; closePanel(); }
  else if (overlay === 'onboard') N.exitApp();
}
function closeAllOverlays() {
  ['#search', '#switcher', '#sheet', '#panel', '#zoomer'].forEach((s) => { $(s).hidden = true; });
  $('#scrim').hidden = true;
  overlayStack.length = 0;
  overlay = null;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  syncUi();
}

/* ---------------- search ---------------- */
let suggToken = 0;
/* copy + paste made easy: chips above the search field */
function renderSearchChips(tab) {
  const box = $('#searchChips');
  const clip = (N.getClipboard ? N.getClipboard() : '').trim();
  const chips = [];
  if (tab && tab.url) chips.push(['copy', 'Copy link', () => { copyText(tab.url, 'Link copied'); }]);
  if (clip && clip.length < 2000 && !/\n/.test(clip) && !(tab && clip === tab.url)) {
    chips.push(['search', 'Paste & go', () => navigate(resolveInput(clip))]);
    chips.push(['edit', 'Paste', () => { const i = $('#searchInput'); i.value = clip; i.focus(); $('#searchClear').hidden = false; buildSuggestions(clip); }]);
  }
  if (tab && tab.url) chips.push(['send', 'Share', () => { closeSearch(); shareCurrent(); }]);
  box.innerHTML = chips.map(([ic, l], i) => `<button class="s-chip" data-c="${i}"><svg><use href="#i-${ic}"/></svg>${esc(l)}</button>`).join('');
  box.querySelectorAll('.s-chip').forEach((b) => b.onclick = () => { haptic('tap'); chips[b.dataset.c][2](); });
  microTag(box);
  if (MOTION) [...box.children].forEach((c, i) => c.animate([{ transform: 'translateY(10px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: dur(420), delay: dur(120 + i * 40), easing: EASE, fill: 'backwards' }));
}
function copyText(text, msg) {
  if (N.setClipboard) N.setClipboard(text); else navigator.clipboard && navigator.clipboard.writeText(text);
  haptic('tap');
  notify({ title: msg || 'Copied', sub: text.length > 60 ? text.slice(0, 60) + '…' : text, icon: 'copy', timeout: 2200 });
}

/* long-press an image or link on a web page */
function onHold(d) {
  const t = tabs.find((x) => x.id === d.id) || activeTab();
  if (d.kind === 'image') {
    actionCard({ img: d.src, title: 'Image', sub: d.src.startsWith('data:') ? 'Embedded image' : hostOf(d.src), actions: [
      ['download', 'Download image', () => { N.downloadImage(d.id, d.src); notify({ title: 'Downloading image', icon: 'download', timeout: 2200 }); }],
      ['newtab', 'Open image in new tab', () => createTab(d.src, { after: t })],
      ['copy', 'Copy image link', () => copyText(d.src, 'Image link copied')]
    ] });
  } else {
    actionCard({ title: hostOf(d.url), sub: d.url, actions: [
      ['newtab', 'Open in new tab', () => { createTab(d.url, { background: true, after: t }); notify({ title: 'Opened in a new tab', icon: 'newtab', timeout: 2000 }); }],
      ['ghost', 'Open in ghost tab', () => createTab(d.url, { ghost: true })],
      ['copy', 'Copy link', () => copyText(d.url, 'Link copied')],
      ['send', 'Share link', () => { pendingShare = { text: d.url }; shareCurrent(); }]
    ] });
  }
}
async function actionCard({ img, title, sub, actions }) {
  const el = $('#actionCard');
  el.querySelector('.ac-head').innerHTML = `${img ? `<img class="ac-img" src="${esc(img)}" alt="">` : ''}<div class="ac-text"><b>${esc(title || '')}</b><small>${esc(sub || '')}</small></div>`;
  const list = el.querySelector('.ac-list');
  list.innerHTML = actions.map(([ic, l], i) => `<button class="m-item" data-a="${i}"><svg><use href="#i-${ic}"/></svg>${esc(l)}</button>`).join('');
  list.querySelectorAll('[data-a]').forEach((b) => b.onclick = async () => { haptic('tap'); await closeActionCard(); actions[b.dataset.a][2](); });
  microTag(list);
  await showOverlay('action');
  el.hidden = false;
  springIn(el.querySelector('.ac-card'), { transform: 'translateY(110%)' }, 480);
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(200) });
  microPlay(list, 40, 180);
}
async function closeActionCard() {
  const el = $('#actionCard');
  if (el.hidden) return;
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(260), fill: 'forwards' });
  await springOut(el.querySelector('.ac-card'), { transform: 'translateY(-10px)' }, { transform: 'translateY(110%)' }, 300);
  el.getAnimations().forEach((a) => a.cancel());
  el.hidden = true;
  hideOverlay('action');
}
$('#actionCard').addEventListener('click', (e) => { if (e.target.id === 'actionCard') closeActionCard(); });

let searchFrom = null; // where the search field grows out of (pill or new-tab search box)
async function openSearch() {
  const tab = activeTab();
  const src = [$('#ntpSearch'), $('#pill'), $('.t-omni')].find((el) => el && el.offsetParent && el.getBoundingClientRect().height);
  searchFrom = src ? src.getBoundingClientRect() : null;
  await showOverlay('search');
  const sr = $('#search');
  sr.hidden = false;
  const inp = $('#searchInput');
  inp.value = tab && tab.url && tab.url !== 'about:blank' ? tab.url : '';
  inp.placeholder = tab && tab.ghost ? 'Search privately' : 'Search or type a web address';
  $('#searchClear').hidden = !inp.value;
  renderSearchChips(tab);
  $('#suggestions').innerHTML = '';
  buildSuggestions('');
  inp.focus();
  inp.select();
  if (N.showKeyboard) N.showKeyboard();
  if (!MOTION) return;
  sr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(200), easing: 'ease-out' });
  const field = $('.search-field');
  const to = field.getBoundingClientRect();
  if (searchFrom && to.width) { // the pill stretches into the search field, with a little overshoot
    const f = searchFrom;
    field.animate([
      { transform: `translate(${f.left + f.width / 2 - (to.left + to.width / 2)}px, ${f.top + f.height / 2 - (to.top + to.height / 2)}px) scale(${f.width / to.width}, ${f.height / to.height})` },
      { transform: 'none' }
    ], { duration: dur(520), easing: EASE });
  }
  $('#searchBack').animate([{ transform: 'scale(.4) rotate(-90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(480), delay: dur(60), easing: EASE, fill: 'backwards' });
}
async function closeSearch() {
  $('#searchInput').blur();
  const sr = $('#search');
  if (!MOTION) { sr.hidden = true; hideOverlay('search'); return; }
  [...$('#suggestions').children].forEach((c, i) => c.animate([
    { transform: 'none', opacity: 1 }, { transform: 'translateY(-6px)', opacity: 1, offset: 0.3 }, { transform: 'translateY(40px) scale(.94)', opacity: 0 }
  ], { duration: dur(260), delay: dur(i * 14), easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }));
  $('.search-field').animate([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.02)', offset: 0.3 }, { transform: 'translateY(50px) scale(.9)' }],
    { duration: dur(300), easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
  await springOut(sr, { opacity: 1 }, { opacity: 0 }, 320);
  sr.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  hideOverlay('search');
}
$('#ntpSearch').onclick = openSearch;
$('#searchBack').onclick = closeSearch;
$('#searchClear').onclick = () => { const i = $('#searchInput'); i.value = ''; i.focus(); $('#searchClear').hidden = true; buildSuggestions(''); };
$('#searchInput').addEventListener('input', (e) => { $('#searchClear').hidden = !e.target.value; buildSuggestions(e.target.value); });
$('#searchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); navigate(e.target.value); } });

let localSugg = [];
function buildSuggestions(q) {
  q = q.trim();
  const token = ++suggToken;
  const ql = q.toLowerCase();
  const items = [];
  const ghost = !!(activeTab() && activeTab().ghost);
  if (q) {
    const direct = resolveInput(q);
    const isSearch = direct.startsWith((ENGINES[settings.engine] || ENGINES.google).url);
    items.push(isSearch ? { kind: 'search', main: q, go: q } : { kind: 'url', main: direct, sub: 'Go to site', go: direct });
  }
  const seen = new Set();
  const pool = q ? [...bookmarks.map((b) => ({ ...b, bm: true })), ...(ghost ? [] : history)] : (ghost ? [] : history.slice(0, 40));
  pool.filter((h) => !q || (h.title || '').toLowerCase().includes(ql) || h.url.toLowerCase().includes(ql))
    .filter((h) => !seen.has(h.url) && seen.add(h.url))
    .slice(0, q ? 4 : 6)
    .forEach((h) => items.push({ kind: h.bm ? 'bookmark' : 'history', main: h.title || h.url, sub: hostOf(h.url), go: h.url }));
  if (!q && items.length < 6 && !ghost) shortcuts.filter((c) => !seen.has(c.url) && seen.add(c.url)).slice(0, 6 - items.length).forEach((c) => items.push({ kind: 'url', main: c.name, sub: hostOf(c.url), go: c.url }));
  localSugg = items;
  paintSuggestions(items);
  if (q && settings.suggestions) N.suggest(q, token);
}
function onSuggest(d) {
  if (d.token !== suggToken) return;
  const q = $('#searchInput').value.trim().toLowerCase();
  const extra = (d.list || []).filter((s) => s.toLowerCase() !== q).slice(0, 6).map((s) => ({ kind: 'search', main: s, go: s }));
  paintSuggestions([...localSugg, ...extra]);
}
function paintSuggestions(items) {
  const typed = $('#searchInput').value.trim();
  reconcileList($('#suggestions'), items, (s) => s.kind + '|' + s.go, (s) => {
    const b = document.createElement('div');
    b.className = 'sugg';
    b.setAttribute('role', 'button');
    const icon = s.kind === 'search' ? '<svg><use href="#i-search"/></svg>'
      : s.kind === 'bookmark' ? '<svg style="color:#f4b400"><use href="#i-star"/></svg>'
      : s.kind === 'history' ? '<svg><use href="#i-history"/></svg>' : `<img src="${esc(faviconFor(s.go))}" alt="">`;
    b.innerHTML = `<span class="s-ic">${icon}</span><div class="s-text"><div class="s-main">${esc(s.main)}</div>${s.sub ? `<div class="s-sub">${esc(s.sub)}</div>` : ''}</div>
      ${s.kind === 'search' ? '<button class="s-fill" aria-label="Use this"><svg><use href="#i-back"/></svg></button>' : ''}`;
    const fav = b.querySelector('.s-ic img'); if (fav) fav.onerror = () => { fav.outerHTML = '<svg><use href="#i-globe"/></svg>'; };
    b.addEventListener('click', (e) => {
      if (e.target.closest('.s-fill')) { const inp = $('#searchInput'); inp.value = s.main + ' '; inp.focus(); buildSuggestions(inp.value); return; }
      haptic('tap');
      navigate(s.go);
    });
    return b;
  }, (el, s, i) => el.classList.toggle('top', i === 0 && !!typed && (s.kind === 'search' || s.kind === 'url')), { reverse: true });
}

/* =========================================================
   TAB SWITCHER — the page zooms into its card, and back out
   ========================================================= */
let switcherGhost = false;
let thumbWaiter = null;
// low-res page previews are kept between launches so restored tabs still show their page
let thumbCache = {}; try { thumbCache = JSON.parse(localStorage.getItem('binkx:thumbs') || '{}'); } catch (e) {}
function thumbSave(url, data) {
  if (!url || !data) return;
  delete thumbCache[url]; thumbCache[url] = data;
  const keys = Object.keys(thumbCache); while (keys.length > 40) delete thumbCache[keys.shift()];
  // if storage is full, drop the oldest previews a few at a time instead of losing them all
  for (let tries = 0; tries < 8; tries++) {
    try { localStorage.setItem('binkx:thumbs', JSON.stringify(thumbCache)); return; }
    catch (e) { const k = Object.keys(thumbCache); if (k.length <= 1) return; k.slice(0, Math.ceil(k.length / 4)).forEach((x) => { if (x !== url) delete thumbCache[x]; }); }
  }
}
function waitForThumb(tab, ms = 260) {
  return new Promise((res) => {
    if (!tab || !tab.url) return res();
    const timer = setTimeout(() => { thumbWaiter = null; res(); }, ms);
    thumbWaiter = { id: tab.id, done: () => { clearTimeout(timer); thumbWaiter = null; res(); } };
    N.capture(tab.id);
  });
}
function pageRect() {
  const cs = getComputedStyle(document.documentElement);
  const st = parseFloat(cs.getPropertyValue('--st')) || 0;
  const sb = parseFloat(cs.getPropertyValue('--sb')) || 0;
  const c = pageCard();
  const top = (isTablet() ? st + BAR_TABLET : st) + c.gap;
  const bottom = window.innerHeight - (isTablet() ? sb : sb + PAGE_BOTTOM);
  return { left: c.side, top, width: window.innerWidth - c.side * 2, height: Math.max(100, bottom - top) };
}
// cheaper phones: fewer moving parts in the tabs page so opening/closing stays smooth
const LOW_END = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const decoded = new Set();
async function decodeThumb(src) { if (!src || decoded.has(src)) return; try { const i = new Image(); i.src = src; await i.decode(); decoded.add(src); } catch (e) {} }
function setZoomer(tab) {
  const z = $('#zoomer');
  if (tab && tab.url && tab.thumb) { z.style.backgroundImage = `url(${tab.thumb})`; z.innerHTML = ''; }
  else {
    z.style.backgroundImage = 'none';
    z.innerHTML = tab && tab.ghost ? '<div class="z-ntp" style="background:#1b1429;color:#6f5a99"><svg style="width:60px;height:60px"><use href="#i-ghost"/></svg></div>'
      : `<div class="z-ntp"><div class="wordmark" style="--wm-h:40px">${wordmarkHtml(false)}</div></div>`;
  }
  return z;
}
// animate the zoomer between two rects: uniform scale (so the page picture never squashes) + a clip for the height
function zoomBetween(from, to, radiusFrom, radiusTo, d) {
  const z = $('#zoomer');
  z.hidden = false;
  const s0 = from.width / to.width;
  const hFrom = from.height / s0, H = Math.max(to.height, hFrom);
  Object.assign(z.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: H + 'px', borderRadius: '0' });
  return z.animate([
    { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${s0})`, clipPath: `inset(0 0 ${H - hFrom}px 0 round ${radiusFrom / s0}px)` },
    { transform: 'none', clipPath: `inset(0 0 ${H - to.height}px 0 round ${radiusTo}px)` }
  ], { duration: dur(d), easing: EASE, fill: 'forwards' });
}
async function openSwitcher() {
  const tab = activeTab();
  switcherGhost = !!(tab && tab.ghost);
  await waitForThumb(tab);
  await showOverlay('switcher');
  renderSwitcher();
  const sw = $('#switcher');
  sw.hidden = false;
  setSwitcherMode(switcherGhost);
  const grid = $('#swGrid');
  const card = grid.querySelector('.card.active');
  if (card) { const r = card.getBoundingClientRect(), g = grid.getBoundingClientRect(); if (r.bottom > g.bottom || r.top < g.top) grid.scrollTop += r.top - g.top - 80; }
  if (!MOTION) return;
  // v1.1: one calm motion. The background fades in, the cards rise into place a few at a time,
  // and the page you were on shrinks straight into its own preview (only when we have a real picture of it).
  sw.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(180), easing: 'linear' });
  $('.sw-head').animate([{ transform: 'translateY(-10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(360), easing: EASE, fill: 'backwards' });
  if (tab && tab.thumb) await decodeThumb(tab.thumb);
  [...grid.children].forEach((c, i) => {
    if (LOW_END && i > 3) return;
    if (c === card && tab && tab.url && tab.thumb) return;
    c.animate([{ transform: 'translateY(18px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(380), delay: dur(Math.min(i, 7) * 22), easing: EASE, fill: 'backwards' });
  });
  if (!card || !tab || !tab.url || !tab.thumb) return;
  const body = card.querySelector('.card-body');
  const to = body.getBoundingClientRect();
  body.style.visibility = 'hidden';
  setZoomer(tab);
  const a = zoomBetween(pageRect(), to, pageCard().r, 20, 420);
  $('#zoomer').animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(110), easing: 'linear' }); // the live page melts into its picture
  a.onfinish = () => { body.style.visibility = ''; $('#zoomer').hidden = true; a.cancel(); };
}
async function closeSwitcher(target = activeTab()) {
  const sw = $('#switcher');
  const card = target && [...$('#swGrid').children].find((c) => c.dataset.id === String(target.id));
  if (target && target.id !== activeId) activate(target.id);
  const zoom = MOTION && card && target.url && !target.error && target.thumb;
  if (!MOTION) { sw.hidden = true; hideOverlay('switcher'); return; }
  if (!zoom) {
    // new tab page / no picture yet: the tabs page simply lifts away and Binkx is already underneath
    hideOverlay('switcher');
    sw.hidden = false;
    await sw.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.03)' }], { duration: dur(220), easing: 'cubic-bezier(.3,0,.8,.15)', fill: 'forwards' }).finished.catch(() => {});
    sw.hidden = true; sw.getAnimations().forEach((x) => x.cancel());
    return;
  }
  await decodeThumb(target.thumb);
  const body = card.querySelector('.card-body');
  const from = body.getBoundingClientRect();
  body.style.visibility = 'hidden';
  setZoomer(target);
  const a = zoomBetween(from, pageRect(), 20, pageCard().r, 320);
  sw.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(220), delay: dur(60), easing: 'linear', fill: 'forwards' });
  await a.finished.catch(() => {});
  sw.hidden = true; sw.getAnimations().forEach((x) => x.cancel()); body.style.visibility = '';
  hideOverlay('switcher');
  // give the real page a moment to draw, then let the picture melt away instead of cutting
  await wait(30);
  const z = $('#zoomer');
  await z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(120), easing: 'linear', fill: 'forwards' }).finished.catch(() => {});
  z.hidden = true; z.getAnimations().forEach((x) => x.cancel());
}
function updateCardThumb(tab) {
  const card = [...$('#swGrid').children].find((c) => c.dataset.id === String(tab.id));
  const body = card && card.querySelector('.card-body');
  if (body && tab.thumb) body.innerHTML = `<img class="c-shot" src="${tab.thumb}" alt="">`;
}
// a picture taken before the page had drawn is just one flat colour: show the site's icon instead
const flatShots = new Map();
function checkShot(im, t, u) {
  const src = im.src;
  const swap = () => { const b = im.parentNode; if (b) b.innerHTML = `<div class="c-empty"><img class="c-big" src="${esc(faviconFor(u))}" alt=""><span>${esc(hostOf(u))}</span></div>`; };
  const test = () => {
    if (!flatShots.has(src)) {
      let flat = false;
      try {
        const c = document.createElement('canvas'); c.width = 16; c.height = 32;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 16, 32);
        const d = x.getImageData(0, 0, 16, 32).data; let lo = 765, hi = 0;
        for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
        flat = hi - lo < 14;
      } catch (e) {}
      if (flatShots.size > 80) flatShots.clear();
      flatShots.set(src, flat);
    }
    if (flatShots.get(src)) { if (t.thumb === src) t.thumb = null; if (thumbCache[u] === src) delete thumbCache[u]; swap(); }
  };
  if (im.complete && im.naturalWidth) test(); else im.addEventListener('load', test, { once: true });
}
function setSwitcherMode(ghost) {
  switcherGhost = ghost;
  const sw = $('#switcher');
  sw.classList.toggle('ghosts', ghost);
  $('#segTabs').classList.toggle('sel', !ghost);
  $('#segGhost').classList.toggle('sel', ghost);
  const pill = $('.sw-seg-pill'), target = ghost ? $('#segGhost') : $('#segTabs');
  pill.style.width = target.offsetWidth + 'px';
  pill.style.transform = `translateX(${target.offsetLeft - 4}px)`;
  $('#swNewLabel').textContent = ghost ? 'New ghost tab' : 'New tab';
  $('#swNew').querySelector('svg').innerHTML = `<use href="#i-${ghost ? 'ghost' : 'add'}"/>`;
  syncUi();
}
function renderSwitcher() {
  const list = switcherGhost ? ghostTabs() : normalTabs();
  $('#swTitle').textContent = `${normalTabs().length} tab${normalTabs().length === 1 ? '' : 's'}`;
  $('#swGhostTitle').textContent = ghostTabs().length ? `Ghost ${ghostTabs().length}` : 'Ghost';
  setSwitcherMode(switcherGhost);
  const grid = $('#swGrid');
  const scroll = grid.scrollTop;
  grid.innerHTML = '';
  if (!list.length) {
    grid.innerHTML = switcherGhost
      ? `<div class="sw-empty"><svg><use href="#i-ghost"/></svg><div>No ghost tabs. Open one to browse without leaving a trace.</div></div>`
      : `<div class="sw-empty">No tabs</div>`;
  }
  list.forEach((t, i) => {
    const tt = tabTones(t);
    const c = document.createElement('div');
    c.className = 'card' + (t.id === activeId ? ' active' : '') + (t.ghost ? ' ghost' : '');
    c.dataset.id = t.id;
    c.style.setProperty('--tab-c', tt.primary); c.style.setProperty('--tab-container', tt.container); c.style.setProperty('--tab-on', tt.onContainer);
    c.style.animation = 'none';
    // v1.9.2: the page preview fills the card; a floating label (site icon + title) sits at the bottom, close button top-right
    const icon = t.ghost ? '<svg class="c-ico"><use href="#i-ghost"/></svg>' : (t.url || t.pending) ? `<img class="c-ico" src="${esc(faviconFor(t.url || t.pending))}" alt="">` : `<svg class="c-ico flower" viewBox="0 0 100 100"><path d="${FLOWER}"/></svg>`;
    const u = t.url || t.pending;
    const shot = t.thumb || (u && thumbCache[u]);
    c.style.setProperty('--i', i);
    c.innerHTML = `<div class="card-body">${u && shot ? `<img class="c-shot" src="${shot}" alt="" loading="lazy">`
        : t.ghost ? '<div class="c-ghost"><svg><use href="#i-ghost"/></svg></div>'
        : u ? `<div class="c-empty"><img class="c-big" src="${esc(faviconFor(u))}" alt=""><span>${esc(hostOf(u))}</span></div>`
        : `<div class="c-ntp"><div class="wordmark">${wordmarkHtml(false)}</div></div>`}</div>
      <div class="card-head">${icon}<span class="c-txt"><span class="c-title">${esc(t.title)}</span><span class="c-host">${esc(t.ghost && !u ? 'Ghost tab' : u ? hostOf(u) : 'Home')}</span></span></div>
      <button class="c-x" aria-label="Close tab"><svg><use href="#i-close"/></svg></button>`;
    if (u && !t.ghost && t.title === hostOf(u)) c.classList.add('one-line');
    const im = c.querySelector('.c-shot'); if (im) checkShot(im, t, u);
    c.querySelector('.c-x').onclick = (e) => { e.stopPropagation(); flingCard(c, t, 1); };
    c.addEventListener('click', () => { haptic('tap'); closeSwitcher(t); });
    swipeToClose(c, t);
    grid.appendChild(c);
  });
  grid.scrollTop = scroll;
}
function flingCard(card, t, dir) {
  haptic('tick');
  const rest = [...$('#swGrid').children].filter((c) => c !== card);
  const before = new Map(rest.map((c) => [c, c.getBoundingClientRect()]));
  card.animate([{ transform: card.style.transform || 'none', opacity: 1 }, { transform: `translateX(${dir * 125}%) rotate(${dir * 14}deg) scale(.9)`, opacity: 0 }],
    { duration: dur(260), easing: 'cubic-bezier(.3,0,.8,.4)', fill: 'forwards' }).onfinish = () => {
    const wasActive = t.id === activeId;
    closeTab(t.id);
    renderSwitcher();
    // the other cards glide into the gap
    [...$('#swGrid').children].forEach((c) => {
      const old = [...before.entries()].find(([el]) => el.dataset.id === c.dataset.id);
      if (!old) return;
      const now = c.getBoundingClientRect();
      const dx = old[1].left - now.left, dy = old[1].top - now.top;
      if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: dur(520), delay: dur(Math.abs(dy) > 0 ? 30 : 0), easing: EASE, fill: 'backwards' });
    });
    if (wasActive && !(switcherGhost ? ghostTabs() : normalTabs()).length && switcherGhost) setSwitcherMode(true);
  };
}
function swipeToClose(card, t) {
  let sx = null, sy = 0, dx = 0, horizontal = null;
  card.addEventListener('pointerdown', (e) => { if (e.target.closest('.c-x')) return; sx = e.clientX; sy = e.clientY; dx = 0; horizontal = null; });
  card.addEventListener('pointermove', (e) => {
    if (sx === null) return;
    dx = e.clientX - sx;
    if (horizontal === null && (Math.abs(dx) > 8 || Math.abs(e.clientY - sy) > 8)) {
      horizontal = Math.abs(dx) > Math.abs(e.clientY - sy);
      if (horizontal) card.setPointerCapture(e.pointerId);
    }
    if (horizontal) { const past = Math.abs(dx) > 100; if (past !== !!card.bxPast) { haptic(past ? 'edge' : 'soft'); card.bxPast = past; } card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; card.style.opacity = String(1 - Math.min(0.7, Math.abs(dx) / 400)); }
  });
  const end = () => {
    if (sx === null) return;
    sx = null;
    card.bxPast = false;
    if (!horizontal) return;
    card.addEventListener('click', (e) => e.stopImmediatePropagation(), { capture: true, once: true });
    if (Math.abs(dx) > 100) { flingCard(card, t, Math.sign(dx)); return; }
    card.animate([{ transform: card.style.transform, opacity: card.style.opacity }, { transform: 'none', opacity: 1 }], { duration: dur(420), easing: EASE });
    card.style.transform = ''; card.style.opacity = '';
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}
$('#swDone').onclick = () => closeSwitcher();
// grid ⇄ list view for the tabs page: cards glide (FLIP) from one layout to the other
let swList = !!store.get('swList', false);
function paintSwView() { $('#swGrid').classList.toggle('list', swList); $('#swView').classList.toggle('on', swList); $('#swView').setAttribute('aria-label', swList ? 'Grid view' : 'List view'); }
paintSwView();
let swBusy = false;
$('#swView').onclick = async () => {
  if (swBusy) return; swBusy = true; haptic('tap');
  const grid = $('#swGrid');
  const shown = () => [...grid.children].filter((c) => { const r = c.getBoundingClientRect(); return r.bottom > -20 && r.top < innerHeight + 20; });
  $('#swView').animate([{ transform: 'scale(1)' }, { transform: 'scale(.82) rotate(-12deg)', offset: .35 }, { transform: 'scale(1.08) rotate(4deg)', offset: .7 }, { transform: 'none' }], { duration: dur(480), easing: 'ease-out' });
  // mode A: everything swipes up and fades away
  const out = shown();
  await Promise.all(out.map((c, i) => c.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-48px)', opacity: 0 }],
    { duration: dur(220), delay: Math.min(i, 8) * 22, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.catch(() => {})));
  swList = !swList; store.set('swList', swList); paintSwView();
  out.forEach((c) => c.getAnimations().forEach((x) => x.cancel()));
  const act = grid.querySelector('.card.active'); if (act) act.scrollIntoView({ block: 'center' });
  // mode B: drops back down with a little bounce
  shown().forEach((c, i) => c.animate([{ transform: 'translateY(-56px)', opacity: 0 }, { transform: 'translateY(6px)', opacity: 1, offset: .65 }, { transform: 'translateY(-2px)', offset: .85 }, { transform: 'none', opacity: 1 }],
    { duration: dur(520), delay: Math.min(i, 10) * 30, easing: 'cubic-bezier(.2,0,.2,1)', fill: 'backwards' }));
  setTimeout(() => { swBusy = false; }, dur(520) + 300);
};
$('#segTabs').onclick = () => { if (switcherGhost) { haptic('tick'); switcherGhost = false; renderSwitcher(); } };
$('#segGhost').onclick = () => { if (!switcherGhost) { haptic('tick'); switcherGhost = true; renderSwitcher(); } };
$('#swNew').onclick = async () => {
  const ghost = switcherGhost;
  const sw = $('#switcher');
  await springOut(sw, { transform: 'scale(1.01)' }, { transform: 'scale(.96)', opacity: 0 }, 240);
  hideOverlay('switcher');
  createTab(null, { ghost });
};

/* ---------------- menu sheet ---------------- */
async function openSheet() {
  await showOverlay('sheet');
  const tab = activeTab();
  const page = !!(tab && tab.url);
  const starred = page && bookmarks.some((b) => b.url === tab.url);
  const body = $('#sheetBody');
  const q = [
    ['back', 'Back', !(tab && tab.canBack), () => N.goBack(tab.id)],
    ['forward', 'Forward', !(tab && tab.canFwd), () => N.goForward(tab.id)],
    [starred ? 'star' : 'star-outline', starred ? 'Saved' : 'Bookmark', !page, toggleBookmark],
    ['reload', 'Reload', !page, () => N.reload(tab.id)],
    ['send', 'Share', false, () => shareCurrent()]
  ];
  const items = [
    ['newtab', 'New tab', () => createTab()],
    ['ghost', 'New ghost tab', () => createTab(null, { ghost: true })],
    ['spark', pinnedAI(settings).name, openClaude],
    ['bookmarks', 'Bookmarks', () => openPanel('bookmarks')],
    ['history', 'History', () => openPanel('history')],
    ['download', 'Downloads', () => openPanel('downloads')],
    ['desktop', 'Desktop site', null, 'desktop'],
    ['settings', 'Settings', () => openPanel('settings')],
    ['remix', 'Remix this site', () => BinkxRemix.start()]
  ];
  // v1.1 menu: a slim icon toolbar, a compact account chip, two big tiles for new tabs, then a calm list
  const avatar = account ? (account.picture ? `<img src="${esc(account.picture)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc(account.name[0])}</span>`) : `<span><svg><use href="#i-person"/></svg></span>`;
  const row = (i) => { const [ic, l, , sw] = items[i]; return `<button class="m-item mx-row" data-m="${i}"><svg><use href="#i-${ic}"/></svg><span>${esc(l)}</span>${sw ? `<span class="switch m-end ${settings[sw] ? 'on' : ''}"></span>` : ''}</button>`; };
  body.innerHTML = `<div class="mx">
    <div class="mx-bar">${q.map(([ic, l, dis], i) => `<button class="mx-q ${ic === 'star' ? 'on' : ''}" data-q="${i}" ${dis ? 'disabled' : ''} aria-label="${esc(l)}" title="${esc(l)}"><svg><use href="#i-${ic}"/></svg></button>`).join('')}</div>
    <button class="mx-acct" data-acct><span class="mx-av">${avatar}</span><span class="mx-who"><b>${esc(account ? account.name : 'Sign in')}</b><small>${esc(account ? (account.email || '') : 'Use your Google account')}</small></span></button>
    <div class="mx-tiles"><button class="m-item mx-tile" data-m="0"><svg><use href="#i-newtab"/></svg><span>New tab</span></button><button class="m-item mx-tile ghost" data-m="1"><svg><use href="#i-ghost"/></svg><span>Ghost tab</span></button></div>
    <div class="mx-list">${[2, 3, 4, 5].map(row).join('')}<i class="mx-div"></i>${(page ? [8, 6, 7] : [6, 7]).map(row).join('')}</div>
  </div>`;
  body.querySelector('[data-acct]').onclick = () => { if (!account) { signIn(); closeSheet(); return; } closeSheet().then(() => openPanel('settings', 'account')); };
  body.querySelectorAll('[data-q]').forEach((b, i) => {
    b.onclick = async () => { haptic('tap'); const fn = q[b.dataset.q][3]; await closeSheet(); fn(); };
    if (MOTION) b.animate([{ opacity: 0, transform: 'translateY(14px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: dur(420), delay: 30 + i * 24, easing: EASE, fill: 'backwards' });
  });
  microTag(body); microPlay(body, 35, 160);
  body.querySelectorAll('.m-item').forEach((b, i) => {
    const hs = HUES[+b.dataset.m % HUES.length];
    b.style.setProperty('--mi-c', items[b.dataset.m][0] === 'ghost' ? '#8b6fd6' : tones(hs.h, hs.s).primary);
    b.onclick = async () => {
      const [, , fn, sw] = items[b.dataset.m];
      haptic('tap');
      if (sw) {
        settings[sw] = !settings[sw]; saveSettings();
        b.querySelector('.switch').classList.toggle('on', settings[sw]);
        notify({ title: settings.desktop ? 'Showing desktop sites' : 'Showing mobile sites', icon: 'desktop' });
        return;
      }
      await closeSheet();
      fn();
    };
    if (MOTION) b.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: dur(380), delay: 90 + i * 18, easing: EASE, fill: 'backwards' });
  });
  $('#scrim').hidden = false;
  $('#scrim').animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(200) });
  springIn($('#sheet'), { transform: 'scale(.55)', opacity: 0 }, 460); // pops out of the ⋮ button like the Windows menu
}
async function closeSheet() {
  $('#scrim').animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(220), fill: 'forwards' }).onfinish = function () { $('#scrim').hidden = true; this.cancel(); };
  await springOut($('#sheet'), { transform: 'scale(1.02)' }, { transform: 'scale(.55)', opacity: 0 }, 280);
  hideOverlay('sheet');
}
// taps that start at the very edge are the system back gesture, not a tap on the dimmed background
let scrimDownX = -1;
$('#scrim').addEventListener('pointerdown', (e) => { scrimDownX = e.clientX; }, true);
$('#scrim').onclick = (e) => { const edge = 28; if (scrimDownX < edge || scrimDownX > innerWidth - edge) return; closeSheet(); };
// drag the sheet down to dismiss
(() => {
  if (!window.__sheetDrag) return; // the menu is a popover now: tap outside to close
  const sheet = $('#sheet');
  let sy = null, dy = 0;
  sheet.addEventListener('pointerdown', (e) => { if (e.target.closest('button') && !e.target.closest('.grabber')) return; sy = e.clientY; dy = 0; sheet.setPointerCapture(e.pointerId); });
  sheet.addEventListener('pointermove', (e) => { if (sy === null) return; const raw = e.clientY - sy; dy = raw > 0 ? raw : raw / 6; sheet.style.transform = `translateY(${dy}px)`; });
  const end = () => {
    if (sy === null) return;
    sy = null;
    if (dy > 90) {
      haptic('tick');
      sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(100%)' }], { duration: dur(220), easing: 'cubic-bezier(.3,0,.8,.4)', fill: 'forwards' }).onfinish = function () {
        sheet.hidden = true; this.cancel(); sheet.style.transform = '';
        $('#scrim').hidden = true; hideOverlay('sheet');
      };
    } else {
      sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: dur(420), easing: EASE });
      sheet.style.transform = '';
    }
  };
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);
})();

function openClaude() { // opens your pinned AI (ChatNeo by default)
  const ai = pinnedAI(settings);
  const open = normalTabs().find((t) => t.url && isAIUrl(t.url, ai));
  if (open) return activate(open.id);
  createTab(ai.url, { after: activeTab() });
}
function _oldOpenClaude() {
  const open = normalTabs().find((t) => t.url && isClaude(t.url));
  if (open) activate(open.id);
  else createTab('https://claude.ai/new', { after: activeTab() });
}
$('#errRetry').onclick = () => { const t = activeTab(); if (t && t.url) { t.error = null; startLoad(t, t.url); render(); } };

/* ---------------- bookmarks / history ---------------- */
function toggleBookmark() {
  const tab = activeTab();
  if (!tab || !tab.url) return;
  const i = bookmarks.findIndex((b) => b.url === tab.url);
  if (i >= 0) {
    const removed = bookmarks.splice(i, 1)[0];
    notify({ title: 'Bookmark removed', icon: 'star-outline', action: 'Undo', onAction: () => { bookmarks.splice(i, 0, removed); store.set('bookmarks', bookmarks); } });
  } else {
    bookmarks.unshift({ url: tab.url, title: tab.title, time: Date.now() });
    notify({ title: 'Added to bookmarks', sub: tab.title, icon: 'star' });
  }
  store.set('bookmarks', bookmarks);
}
function addHistory(url, title) {
  if (history[0] && history[0].url === url) return;
  history.unshift({ url, title: title || hostOf(url), time: Date.now() });
  if (history.length > 2000) history.length = 2000;
  store.set('history', history);
}

/* ---------------- downloads ---------------- */
const fmtBytes = (b) => !b || b < 0 ? '' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';
const EXT_HUES = { zip: 4, pdf: 1, png: 3, jpg: 3, jpeg: 3, gif: 3, webp: 3, mp4: 5, mov: 5, mp3: 6, apk: 3, doc: 0, docx: 0, mcaddon: 3, mcpack: 3 };
function onDownload(d) {
  const i = downloads.findIndex((x) => x.key === d.key);
  const was = i >= 0 ? downloads[i].state : null;
  if (i < 0) downloads.unshift(d); else downloads[i] = Object.assign(downloads[i], d);
  if (d.state === 'completed' && was !== 'completed') {
    notify({ title: d.name, sub: 'Downloaded' + (d.total ? ' · ' + fmtBytes(d.total) : ''), icon: 'check', action: 'Open', onAction: () => N.openDownload(d.uri) });
  } else if (d.state === 'failed') {
    notify({ title: d.name, sub: 'Download failed', icon: 'warn' });
  }
  if (overlay === 'panel' && panelKind === 'downloads') renderPanel();
}

/* ---------------- panels ---------------- */
let panelKind = null, panelArg = null;
const PANEL_TITLES = { bookmarks: 'Bookmarks', history: 'History', downloads: 'Downloads', settings: 'Settings', shortcut: 'Shortcut', share: 'Binkx Link' };
async function openPanel(kind, arg = null) {
  panelKind = kind; panelArg = arg; window.bxSetPage = kind === 'settings' ? arg : null;
  await showOverlay('panel');
  renderPanel();
  microTag($('#panelBody'));
  $('#panelBody').scrollTop = 0;
  springIn($('#panel'), { transform: 'translateX(calc(100% + 30px))' }, 520); // slides in like the Windows tray
}
async function closePanel() {
  if (panelKind === 'share') pendingShare = null;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  await springOut($('#panel'), { transform: 'translateX(-14px)' }, { transform: 'translateX(calc(100% + 30px))' }, 360);
  panelKind = null;
  hideOverlay('panel');
}
$('#panelBack').onclick = closePanel;
// tap outside the floating tray to close it
document.addEventListener('pointerdown', (e) => { if (overlay === 'panel' && !e.target.closest('#panel, #actionCard, .notifs, #notifs')) closePanel(); }, true);

const emptyHtml = (icon, text) => `<div class="empty"><svg><use href="#i-${icon}"/></svg><div>${esc(text)}</div></div>`;
function row({ icon, title, sub = '', onOpen, onHold, bg, fg, extra = '' }, i = 0) {
  const el = document.createElement('div');
  el.className = 'row';
  el.style.animationDelay = Math.min(i * 22, 300) + 'ms';
  if (bg) { el.style.setProperty('--r-bg', bg); el.style.setProperty('--r-fg', fg); }
  el.innerHTML = `<div class="r-icon">${icon}</div><div class="r-text"><div class="r-title">${esc(title)}</div>${sub ? `<div class="r-sub">${esc(sub)}</div>` : ''}${extra}</div>`;
  const img = el.querySelector('.r-icon img');
  if (img) img.onerror = () => img.replaceWith(document.createTextNode((title || '?')[0].toUpperCase()));
  if (onOpen) el.addEventListener('click', onOpen);
  if (onHold) el.addEventListener('contextmenu', (e) => { e.preventDefault(); onHold(); });
  return el;
}
function searchBox(body, placeholder, value, onInput) {
  const sb = document.createElement('div');
  sb.className = 'p-search';
  sb.innerHTML = `<svg><use href="#i-search"/></svg><input placeholder="${esc(placeholder)}" value="${esc(value)}">`;
  sb.querySelector('input').addEventListener('input', (e) => onInput(e.target.value));
  body.appendChild(sb);
}
let panelFilter = '';
function renderPanel() {
  const body = $('#panelBody');
  $('#panelTitle').textContent = PANEL_TITLES[panelKind] || '';
  $('#panel').classList.toggle('link-m3', panelKind === 'share');
  body.innerHTML = '';
  const f = panelFilter.toLowerCase();
  const match = (x) => !f || (x.title || '').toLowerCase().includes(f) || x.url.toLowerCase().includes(f);
  const listWrap = document.createElement('div');

  if (panelKind === 'bookmarks' || panelKind === 'history') {
    searchBox(body, 'Search ' + panelKind, panelFilter, (v) => { panelFilter = v; fill(); });
    body.appendChild(listWrap);
    const fill = () => {
      const fl = panelFilter.toLowerCase();
      const m = (x) => !fl || (x.title || '').toLowerCase().includes(fl) || x.url.toLowerCase().includes(fl);
      listWrap.innerHTML = '';
      if (panelKind === 'bookmarks') {
        const list = bookmarks.filter(m);
        if (!list.length) { listWrap.innerHTML = emptyHtml('star-outline', fl ? 'No matches' : 'No bookmarks yet. Tap the star in the menu.'); return; }
        list.forEach((b, i) => listWrap.appendChild(row({
          icon: `<img src="${esc(faviconFor(b.url))}" alt="">`, title: b.title || b.url, sub: hostOf(b.url),
          onOpen: () => navigate(b.url),
          onHold: () => { const idx = bookmarks.indexOf(b); bookmarks.splice(idx, 1); store.set('bookmarks', bookmarks); fill();
            notify({ title: 'Bookmark removed', icon: 'star-outline', action: 'Undo', onAction: () => { bookmarks.splice(idx, 0, b); store.set('bookmarks', bookmarks); if (panelKind === 'bookmarks') fill(); } }); }
        }, i)));
      } else {
        const list = history.filter(m).slice(0, 300);
        if (!list.length) { listWrap.innerHTML = emptyHtml('history', fl ? 'No matches' : 'No history yet'); return; }
        let lastDay = '';
        list.forEach((h, i) => {
          const d = new Date(h.time);
          const day = d.toDateString() === new Date().toDateString() ? 'Today'
            : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? 'Yesterday'
            : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
          if (day !== lastDay) { listWrap.insertAdjacentHTML('beforeend', `<div class="group-label">${esc(day)}</div>`); lastDay = day; }
          listWrap.appendChild(row({
            icon: `<img src="${esc(faviconFor(h.url))}" alt="">`, title: h.title || h.url,
            sub: `${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · ${hostOf(h.url)}`,
            onOpen: () => navigate(h.url),
            onHold: () => { history.splice(history.indexOf(h), 1); store.set('history', history); fill(); }
          }, i));
        });
        const foot = document.createElement('div');
        foot.className = 'panel-foot';
        foot.innerHTML = '<button class="btn danger">Clear history</button>';
        foot.querySelector('button').onclick = () => { history = []; store.set('history', history); fill(); notify({ title: 'History cleared', icon: 'check' }); };
        listWrap.appendChild(foot);
      }
    };
    fill();
    return;
  }

  if (panelKind === 'downloads') {
    if (!downloads.length) body.innerHTML = emptyHtml('download', 'Files you download show up here');
    downloads.forEach((d, i) => {
      const ext = (d.name.split('.').pop() || '').toLowerCase().slice(0, 4);
      const hs = HUES[EXT_HUES[ext] ?? 0], t = tones(hs.h, hs.s);
      body.appendChild(row({
        icon: esc((ext || 'file').toUpperCase()), bg: t.container, fg: t.onContainer, title: d.name,
        sub: d.state === 'completed' ? fmtBytes(d.total) || 'Done' : d.state === 'failed' ? 'Failed' : 'Downloading…',
        extra: d.state === 'progressing' ? '<div class="r-bar"><i></i></div>' : '',
        onOpen: d.state === 'completed' && d.uri ? () => N.openDownload(d.uri) : null
      }, i));
    });
    const foot = document.createElement('div');
    foot.className = 'panel-foot';
    foot.innerHTML = '<button class="btn tonal">Open Downloads folder</button>';
    foot.querySelector('button').onclick = () => N.openDownloadsFolder();
    body.appendChild(foot);
    return;
  }

  if (panelKind === 'shortcut') {
    const i = panelArg, editing = i >= 0;
    $('#panelTitle').textContent = editing ? 'Edit shortcut' : 'Add shortcut';
    const c = document.createElement('div');
    c.className = 'set-card';
    c.innerHTML = `<h3>Name</h3><input class="set-input" id="scName" maxlength="24" value="${esc(editing ? shortcuts[i].name : '')}">
      <h3 style="margin-top:14px">Web address</h3><input class="set-input" id="scUrl" inputmode="url" autocapitalize="off" value="${esc(editing ? shortcuts[i].url : '')}">
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">${editing ? '<button class="btn danger" id="scDel" style="margin-right:auto">Remove</button>' : ''}<button class="btn filled" id="scSave">Save</button></div>`;
    body.appendChild(c);
    $('#scSave').onclick = () => {
      const name = $('#scName').value.trim();
      let url = $('#scUrl').value.trim();
      if (!name || !url) return;
      if (!/^[a-z]+:\/\//i.test(url)) url = 'https://' + url;
      if (editing) shortcuts[i] = { name, url }; else shortcuts.push({ name, url });
      store.set('shortcuts', shortcuts); shortcutsKey = ''; renderNtp(); closePanel();
    };
    if (editing) $('#scDel').onclick = () => { shortcuts.splice(i, 1); store.set('shortcuts', shortcuts); shortcutsKey = ''; renderNtp(); closePanel(); };
    return;
  }

  if (panelKind === 'settings') {
    renderSettings(body);
    BinkxTranslate.settingsCard(langCard(body, settings, (code) => { saveSettings(); setLanguage(code); renderPanel(); }));
    body.prepend(body.lastElementChild); // language first
    { const top = body.querySelector('[data-top]'); if (top) body.prepend(top); } // account + profiles always on top
    BinkxRemix.card(body);
    resetCard(body, () => { N.factoryReset(); return true; });
    legalCard(body, ' through Android System WebView');
    settingsNav(body, body);
  }
  if (panelKind === 'share') renderSharePanel(body);
}

/* ---------------- settings ---------------- */
function renderSettings(body) {
  let n = 0;
  const section = (title, sub = '') => {
    const c = document.createElement('div');
    c.className = 'set-card';
    const hs = HUES[n % HUES.length];
    c.style.setProperty('--card-c', tones(hs.h, hs.s).primary);
    c.style.animationDelay = n++ * 30 + 'ms';
    c.innerHTML = `<h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}`;
    body.appendChild(c);
    return c;
  };
  const switchRow = (card, key, label, sub = '', after) => {
    const r = document.createElement('button');
    r.className = 'switch-row';
    r.innerHTML = `<span><span class="sr-label">${esc(label)}</span>${sub ? `<span class="sr-sub">${esc(sub)}</span>` : ''}</span><span class="switch ${settings[key] ? 'on' : ''}"></span>`;
    r.onclick = () => { settings[key] = !settings[key]; r.querySelector('.switch').classList.toggle('on', settings[key]); saveSettings(); after && after(); };
    card.appendChild(r);
  };
  const segRow = (card, label, key, opts, after) => {
    const r = document.createElement('div');
    r.className = 'seg-row';
    r.innerHTML = `${label ? `<span class="sr-label">${esc(label)}</span>` : ''}<div class="segmented">${opts.map(([v, l]) => `<button data-v="${esc(v)}" class="${v === settings[key] ? 'sel' : ''}">${esc(l)}</button>`).join('')}</div>`;
    r.querySelectorAll('button').forEach((b) => b.onclick = () => {
      settings[key] = b.dataset.v; saveSettings();
      r.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
      after && after();
    });
    card.appendChild(r);
  };

  const acc = section('Account');
  acc.insertAdjacentHTML('beforeend', account
    ? `<div class="about">${account.picture ? `<img src="${esc(account.picture)}" alt="" referrerpolicy="no-referrer" style="border-radius:50%">` : ''}<div><b>${esc(account.name)}</b><br><span>${esc(account.email || '')}</span></div></div><div style="margin-top:12px"><button class="btn tonal" id="setOut">Sign out</button></div>`
    : `<p>Sign in to show your Google name and picture in Binkx.</p><button class="btn filled" id="setIn">Sign in with Google</button>`);
  const so = acc.querySelector('#setOut'); if (so) so.onclick = signOut;
  const si = acc.querySelector('#setIn'); if (si) si.onclick = signIn;
  BinkxProfiles.card(acc); acc.dataset.top = '1';

  const you = section('You');
  you.insertAdjacentHTML('beforeend', `<input class="set-input" maxlength="24" value="${esc(settings.name)}" placeholder="Your name for the new tab page">`);
  you.querySelector('input').addEventListener('input', (e) => { settings.name = e.target.value.trim(); saveSettings(); });

  const look = section('Look & feel', 'Rainbow gives every tab its own colour. Living takes on the colours of the site you’re on.');
  const sw = document.createElement('div');
  sw.className = 'swatches';
  THEMES.forEach((t) => {
    const w = document.createElement('div');
    w.className = 'swatch-wrap';
    const bg = themeSwatchBg(t);
    w.innerHTML = `<button class="swatch ${settings.theme === t.id ? 'sel' : ''}" style="background:${bg}" aria-label="${esc(t.name)}"></button><div class="swatch-label">${esc(t.name)}</div>`;
    w.querySelector('button').onclick = () => {
      settings.theme = t.id; saveSettings(); applyTheme(); render(); tabs.forEach((x) => x.id === activeId && BinkxLiving.sample(x));
      sw.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('sel', x === w.querySelector('button')));
    };
    sw.appendChild(w);
  });
  look.appendChild(sw);
  segRow(look, 'Appearance', 'mode', [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']], () => themeSwap(applyMode));
  switchRow(look, 'oled', 'OLED black', 'Pure black in dark mode — easy on your eyes (and battery) at night', () => themeSwap(applyMode));
  segRow(look, 'Animations', 'motion', [['bouncy', 'Smooth'], ['off', 'Off']], () => applyMotion(settings.motion));
  switchRow(look, 'haptics', 'Vibration', 'Little taps you can feel as you use Binkx');

  const ntp = section('New tab page');
  switchRow(ntp, 'ntpGreeting', 'Greeting', '', renderNtp);
  switchRow(ntp, 'ntpShortcuts', 'Shortcuts', 'Long-press a shortcut to edit it', renderNtp);

  const st = section('When Binkx opens');
  segRow(st, '', 'startup', [['continue', 'My tabs'], ['newtab', 'New tab']]);

  const se = section('Search');
  segRow(se, 'Search engine', 'engine', Object.entries(ENGINES).map(([k, v]) => [k, v.name]));
  switchRow(se, 'suggestions', 'Search suggestions');

  const br = section('Browsing');
  segRow(br, 'Text size', 'textSize', [['85', 'S'], ['100', 'M'], ['115', 'L'], ['130', 'XL']]);
  switchRow(br, 'darkPages', 'Dark websites', 'Websites go dark when Binkx is in dark mode', applyMode);
  switchRow(br, 'desktop', 'Desktop sites', 'Ask websites for their computer version');
  switchRow(br, 'adblock', 'Block ads & trackers', 'Basic blocker — catches common ad networks');

  switchRow(br, 'adblockStrict', 'Advanced blocking', 'Also hides ad boxes and sponsored bits left on the page', () => {});
  aiCard(body, settings, () => { saveSettings(); notify({ title: `${pinnedAI(settings).name} is your AI`, sub: 'Find it in the ⋮ menu', icon: 'spark', timeout: 2500 }); });
  const pr = section('Privacy');
  switchRow(pr, 'countMe', 'Count me as an active user', 'One anonymous tick a day. Never what you browse', () => {});
  const clr = document.createElement('div');
  clr.innerHTML = '<button class="btn danger">Clear browsing data</button>';
  tapTwice(clr.querySelector('button'), 'Tap again to clear everything', () => {
    N.clearData(); history = []; store.set('history', history);
    notify({ title: 'Browsing data cleared', sub: 'History, cookies and cache', icon: 'check' });
    haptic('confirm');
  });
  pr.appendChild(clr);

  const ab = section('About');
  ab.insertAdjacentHTML('beforeend', `<div class="about"><img src="icon.png" alt=""><div><b>Binkx Browse</b><br><span>${esc(window.BINKX_RELEASE || 'Version ' + N.version())} · Android</span></div></div>`);
}

/* =========================================================
   NOTIFICATIONS — small, quiet, swipe to dismiss
   ========================================================= */
const live = [];
function notify({ title, sub = '', icon = 'info', action = '', onAction = null, timeout = 3500 } = {}) {
  const dupe = live.find((n) => n.title === title && !n.closing);
  if (dupe) return dupe;
  const box = $('#notifs');
  const el = document.createElement('div');
  el.className = 'notif';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="n-ico"><svg><use href="#i-${icon}"/></svg></span>
    <div class="n-text"><div class="n-title">${esc(title)}</div>${sub ? `<div class="n-sub">${esc(sub)}</div>` : ''}</div>
    ${action ? `<button class="n-act">${esc(action)}</button>` : ''}${timeout ? '<div class="n-timer"><i></i></div>' : ''}`;
  box.appendChild(el);
  const n = { el, title, closing: false };
  let timer = null;
  n.dismiss = (fling = 0) => {
    if (n.closing) return;
    n.closing = true;
    timer && timer.cancel();
    live.splice(live.indexOf(n), 1);
    const h = el.offsetHeight;
    const out = fling
      ? el.animate([{ transform: el.style.transform || 'none', opacity: el.style.opacity || 1 }, { transform: `translateX(${fling > 0 ? 110 : -110}%) rotate(${fling > 0 ? 5 : -5}deg)`, opacity: 0 }], { duration: dur(240), easing: 'cubic-bezier(.3,0,.8,.4)', fill: 'forwards' })
      : el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-3px) scale(1.01)', offset: 0.3 }, { transform: 'translateY(12px) scale(.94)', opacity: 0 }], { duration: dur(280), easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
    out.onfinish = () => {
      el.animate([{ height: h + 'px', marginTop: '0px' }, { height: '0px', marginTop: '-8px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px' }], { duration: dur(200), easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' })
        .onfinish = () => { el.remove(); syncUi(); };
    };
  };
  if (action) el.querySelector('.n-act').onclick = () => { n.dismiss(); onAction && onAction(); };
  let sx = null, vx = 0, lx = 0, lt = 0;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; sx = lx = e.clientX; lt = performance.now(); el.setPointerCapture(e.pointerId); timer && timer.pause(); });
  el.addEventListener('pointermove', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, now = performance.now();
    vx = (e.clientX - lx) / Math.max(1, now - lt); lx = e.clientX; lt = now;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
    el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 300));
  });
  const release = (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 80 || Math.abs(vx) > 0.6) return n.dismiss(dx || vx);
    if (Math.abs(dx) < 6 && !action) return n.dismiss(); // tap to dismiss
    el.animate([{ transform: el.style.transform, opacity: el.style.opacity }, { transform: 'none', opacity: 1 }], { duration: dur(420), easing: EASE });
    el.style.transform = ''; el.style.opacity = '';
    timer && timer.play();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  live.push(n);
  while (live.filter((x) => !x.closing).length > 3) live.find((x) => !x.closing).dismiss();
  syncUi(); // make room for it if a page is showing
  requestAnimationFrame(() => el.animate([{ transform: 'translateY(16px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(420), easing: EASE }));
  if (timeout) {
    timer = el.querySelector('.n-timer i').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: timeout, fill: 'forwards' });
    timer.onfinish = () => n.dismiss();
  }
  return n;
}


/* light/dark switch: the new look spreads out in a circle from where you tapped */
let lastPoint = [innerWidth / 2, 0];
addEventListener('pointerdown', (e) => { lastPoint = [e.clientX, e.clientY]; }, true);
// light ⇄ dark: the new look spreads out in a circle from your finger, over the old colours (Pixel-style)
try { CSS.registerProperty({ name: '--rv', syntax: '<length>', inherits: false, initialValue: '0px' }); } catch (e) {}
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
    root.animate({ filter: ['brightness(1)', 'brightness(.7)'] }, { duration: 900, easing: 'cubic-bezier(.3,0,0,1)', pseudoElement: OLD, fill: 'forwards' });
  }).catch(() => {});
  t.finished.finally(() => root.classList.remove('theme-swapping'));
}

/* subtle haptics: a soft tick when you press anything tappable, a firmer one when a switch flips */
let lastSoft = 0;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest && e.target.closest('button, .row, .sugg, .card, .pick, .s-chip, .swatch, .switch-row, .ai-opt, .lang-opt, .toast, [role=button]');
  if (!el || performance.now() - lastSoft < 70) return;
  lastSoft = performance.now();
  haptic(el.matches('.switch-row') ? 'tick' : 'soft');
}, true);
/* press feedback: things squish and spring back */
document.addEventListener('pointerdown', (e) => {
  if (!MOTION) return;
  const host = e.target.closest('.icon-btn, .btn, .m-item, .quick button, .sc, .omni, .tabs-btn, .claude-btn, .fab, .strip-tab, .ntp-search, .dev-btn, .ob-mode, .acct-row');
  if (!host) return;
  host.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }], { duration: 90, easing: 'ease-out', fill: 'forwards' });
  const up = () => {
    host.getAnimations().forEach((a) => a.cancel());
    host.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: dur(460), easing: EASE });
    window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}, { passive: true });

/* =========================================================
   ACCOUNT + BINKX SHARE
   ========================================================= */
let account = store.get('account', null);
let shareStatus = 'off', shareDevices = [];
const shareInbox = store.get('share-inbox', []);
let pendingShare = null; // something shared into Binkx from another app
const timeAgo = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; };
function pushInbox(item) { shareInbox.unshift({ ...item, at: Date.now() }); shareInbox.length = Math.min(shareInbox.length, 20); store.set('share-inbox', shareInbox); if (panelKind === 'share') renderPanel(); }
async function startShare() {
  if (!account || !window.BinkxShare) return;
  let devId = store.get('device-id', null);
  if (!devId) { devId = crypto.randomUUID(); store.set('device-id', devId); }
  const name = (N.deviceName && N.deviceName()) || 'Android phone';
  try {
    await BinkxShare.start(account, { id: devId, name, platform: 'android' }, {
      onStatus: (s) => { shareStatus = s; if (panelKind === 'share') renderPanel(); },
      onDevices: (d) => { shareDevices = d; if (panelKind === 'share') renderPanel(); },
      onTransfer: (t) => linkTransfer(t, notify),
      createSink: async ({ name, mime }) => {
        const id = N.linkOpen(name, mimeFor(name, mime));
        if (!id) throw new Error('Couldn’t save the file');
        let buf = [], size = 0;
        const flush = () => { if (!size) return; const all = new Uint8Array(size); let o = 0; buf.forEach((b) => { all.set(b, o); o += b.length; }); buf = []; size = 0; N.linkWrite(id, u8b64(all)); };
        return { write: async (u8) => { buf.push(u8); size += u8.length; if (size >= 1 << 20) flush(); }, close: async () => { flush(); return N.linkClose(id); }, abort: () => N.linkAbort(id) };
      },
      onMessage: (m) => {
        const from = m.fromName || 'Another device';
        haptic('confirm');
        if (m.type === 'tab') { pushInbox({ kind: 'tab', title: m.title || hostOf(m.url), url: m.url, from }); notify({ title: m.title || hostOf(m.url), sub: `From ${from}`, icon: 'send', action: 'Open', onAction: () => createTab(m.url), timeout: 8000 }); }
        else if (m.type === 'text') { pushInbox({ kind: 'text', title: m.text.slice(0, 80), text: m.text, from }); notify({ title: m.text.slice(0, 60), sub: `Text from ${from}`, icon: 'send', action: 'Copy', onAction: () => copyText(m.text), timeout: 8000 }); }
      },
      onFile: async (f) => {
        const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(new Blob([f.bytes])); });
        const uri = N.saveFile ? N.saveFile(f.name, mimeFor(f.name, f.mime), b64) : '';
        haptic('confirm');
        pushInbox({ kind: 'file', title: f.name, uri, from: f.fromName });
        notify({ title: f.name, sub: `From ${f.fromName || 'another device'} · in Downloads`, icon: 'download', action: uri ? 'Open' : '', onAction: () => N.openDownload(uri), timeout: 8000 });
      },
      onError: (msg) => notify({ title: msg, icon: 'warn' })
    });
  } catch (e) { shareStatus = 'offline'; }
}
function copyText(t) {
  const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); notify({ title: 'Copied', icon: 'check' }); } catch {}
  ta.remove();
}
function signIn() { haptic('tap'); if (!N.signIn) return notify({ title: 'Sign-in works in the app', icon: 'person' }); notify({ title: 'Opening Google…', icon: 'person', timeout: 2500 }); N.signIn(); }
let signInWaiter = null;
function onAccount(d) {
  if (d.error) {
    if (d.error === 'setup') notify({ title: 'Google sign-in isn’t available right now', sub: 'Please try again after the next update', icon: 'person' });
    else if (d.error !== 'cancelled') notify({ title: 'Sign-in didn’t finish', sub: d.error, icon: 'warn', timeout: 12000 });
    signInWaiter && signInWaiter(false);
    return;
  }
  const p = parseIdToken(d.idToken);
  if (!p) return;
  account = { ...p, name: d.name || p.name, picture: d.picture || p.picture };
  store.set('account', account);
  haptic('confirm');
  notify({ title: `Signed in as ${account.name}`, icon: 'check' });
  startShare();
  signInWaiter && signInWaiter(true);
  if (panelKind) renderPanel();
}
function signOut() { account = null; store.set('account', null); window.BinkxShare && BinkxShare.stop(); shareDevices = []; notify({ title: 'Signed out', icon: 'person' }); if (panelKind) renderPanel(); }
$('#shareFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (f) sendFileToDevices(f);
});
async function sendFileToDevices(file, to = 'all') {
  const n = notify({ title: `Sending ${file.name}…`, icon: 'send', timeout: 0 });
  try { await BinkxShare.sendFile(file, to); n.dismiss(); haptic('confirm'); notify({ title: `${file.name} sent`, icon: 'check' }); }
  catch (err) { n.dismiss(); notify({ title: 'Couldn’t send that file', sub: err.message, icon: 'warn' }); }
}
function shareCurrent() { const t = activeTab(); const u = pendingShare && pendingShare.text ? pendingShare.text : t && t.url; pendingShare = null; if (u) N.share(u, (t && t.title) || ''); }
function onShareIn(d) {
  if (d && d.text) { const m = String(d.text).match(/https?:\/\/\S+/); createTab(m ? m[0] : searchUrl(d.text)); return; }
  if (d && !d.error) { notify({ title: 'Binkx can’t receive files', icon: 'warn' }); return; }
  if (d.error) { notify({ title: d.error, icon: 'warn' }); return; }
  pendingShare = d;
}
function renderSharePanel(body) {
  if (!account) {
    body.innerHTML = `<div class="ob-step" style="padding:40px 10px"><div class="ob-hero"><svg viewBox="0 0 100 100"><path d="${SHAPES[2]}"/></svg><svg><use href="#i-send"/></svg></div>
      <h2>Binkx Link</h2><p>Sign in with Google on your phone and laptop to send tabs, text and files between them — end-to-end encrypted.</p>
      <button class="ob-google" id="shSign"><b>G</b>Sign in with Google</button></div>`;
    $('#shSign').onclick = signIn;
    return;
  }
  const tab = activeTab();
  const what = pendingShare ? (pendingShare.data ? { kind: 'file', label: pendingShare.name } : { kind: 'text', label: pendingShare.text })
    : tab && tab.url && !tab.ghost ? { kind: 'tab', label: tab.title } : null;
  body.innerHTML = `${what ? `<div class="share-preview"><b>${what.kind === 'tab' ? 'This tab' : what.kind === 'file' ? 'File' : 'Text'}:</b> ${esc(String(what.label).slice(0, 140))}</div>` : ''}
    ${linkRadarHtml(shareDevices, 'android')}
    ${transfersHtml(linkArchiveExtra())}
    <div class="group-label">${what ? 'Send to' : 'Your devices'} ${shareStatus === 'online' ? '' : '· connecting…'}</div>
    <div id="devList"></div>
    <div class="btn-row" style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 4px">
      <button class="btn tonal" id="shFile">Send a file</button>
      ${tab && tab.url ? '<button class="btn text" id="shOther">Share to other apps</button>' : ''}</div>
    ${shareInbox.some((i) => linkFresh(i.at)) ? '<div class="group-label">Received</div><div id="inbox"></div>' : ''}`;
  body.querySelectorAll('[data-arc]').forEach((b) => b.onclick = () => openInboxItem(shareInbox[b.dataset.arc]));
  clearTimeout(linkExpT); const ms = linkNextExpiry([...shareInbox.map((i) => i.at), ...linkSent.map((t) => t.at)]);
  if (ms) linkExpT = setTimeout(() => { if (panelKind === 'share') renderPanel(); }, ms);
  const list = $('#devList');
  if (!shareDevices.length) list.innerHTML = '<div class="share-preview">Sign in to Binkx on your laptop with the same Google account and it’ll show up here.</div>';
  shareDevices.forEach((d) => {
    const b = document.createElement('button');
    b.className = 'dev-btn';
    b.innerHTML = `<i><svg><use href="#i-${d.platform === 'android' ? 'phone' : 'laptop'}"/></svg></i><div><b>${esc(d.name)}</b><small>${Date.now() - d.seen > 864e5 ? 'Inactive · ' : ''}Seen ${timeAgo(d.seen)}</small></div><span class="dev-rm" role="button" aria-label="Remove device"><svg><use href="#i-close"/></svg></span><svg class="send"><use href="#i-send"/></svg>`;
    b.querySelector('.dev-rm').addEventListener('click', (e) => { e.stopPropagation(); haptic('tick'); if (confirmRemove(d)) { BinkxShare.forget(d.id); shareDevices = BinkxShare.devices(); renderPanel(); notify({ title: `${d.name} removed`, sub: 'It’ll come back if you use Binkx on it again', icon: 'check' }); } }, true);
    if (!what) b.classList.add('idle');
    b.onclick = async () => {
      if (!what) return;
      try {
        if (what.kind === 'tab') await BinkxShare.sendTab(tab.url, tab.title, d.id);
        else if (what.kind === 'text') await BinkxShare.sendText(pendingShare.text, d.id);
        else { const bin = Uint8Array.from(atob(pendingShare.data), (c) => c.charCodeAt(0)); await sendFileToDevices(new File([bin], pendingShare.name, { type: pendingShare.mime || '' }), d.id); }
        b.classList.add('sent'); haptic('confirm');
        if (what.kind !== 'file') notify({ title: 'Sent to ' + d.name, icon: 'check' });
        pendingShare = null;
      } catch (e) { notify({ title: 'Couldn’t send', sub: e.message, icon: 'warn' }); }
    };
    list.appendChild(b);
  });
  $('#shFile').onclick = () => $('#shareFile').click();
  const other = $('#shOther'); if (other) other.onclick = () => N.share(tab.url, tab.title);
  const inbox = $('#inbox');
  if (inbox) shareInbox.filter((i) => linkFresh(i.at)).slice(0, 8).forEach((i, n) => inbox.appendChild(row({
    icon: `<svg style="width:20px;height:20px"><use href="#i-${i.kind === 'file' ? 'download' : i.kind === 'text' ? 'copy' : 'globe'}"/></svg>`, title: i.title, sub: `${i.from || ''} · ${timeAgo(i.at)}`,
    onOpen: () => openInboxItem(i)
  }, n)));
}
let linkExpT = 0;
const confirmRemove = () => true;
function openInboxItem(i) { if (!i) return; if (i.kind === 'tab') navigate(i.url); else if (i.kind === 'file' && i.uri) N.openDownload(i.uri); else copyText(i.text); }
function linkArchiveExtra() {
  const old = shareInbox.map((i, n) => [i, n]).filter(([i]) => !linkFresh(i.at));
  return { count: old.length, html: old.map(([i, n]) => `<button class="ls-arc" data-arc="${n}"><span class="lt-ico"><svg><use href="#i-${i.kind === 'file' ? 'download' : i.kind === 'text' ? 'copy' : 'globe'}"/></svg></span><span class="lt-text"><b>${esc(i.title || '')}</b><small>${esc(i.from || '')} · ${timeAgo(i.at)}</small></span></button>`).join('') };
}
window.linkArchiveExtra = linkArchiveExtra;

/* =========================================================
   FIRST-RUN SETUP: welcome → sign in → features → look
   ========================================================= */
const ONBOARD_VERSION = 2;
function showOnboarding() {
  const wrap = document.createElement('section');
  wrap.id = 'onboard';
  wrap.innerHTML = '<div class="ob-step"></div><div class="ob-nav"><div class="ob-dots"><i></i><i></i><i></i><i></i></div><div class="ob-btns" style="display:flex;gap:6px"></div></div>';
  $('#app').appendChild(wrap);
  overlayStack.push('onboard'); overlay = 'onboard'; syncUi();
  const stepEl = wrap.querySelector('.ob-step'), btns = wrap.querySelector('.ob-btns');
  let step = 0;
  const feat = (hue, icon, title, text, i) => { const t = tones(HUES[hue].h, HUES[hue].s); return `<div class="ob-feat" style="animation-delay:${i * 70}ms"><i style="--f-bg:${t.container};--f-fg:${t.onContainer}"><svg><use href="#i-${icon}"/></svg></i><div><b>${title}</b><span>${text}</span></div></div>`; };
  const steps = [
    () => ({ html: `<div class="wordmark">${wordmarkHtml()}</div><h2>Welcome to Binkx</h2><p>A colourful, bouncy browser that’s a bit different. Let’s get you set up.</p>`, next: 'Let’s go' }),
    () => ({ html: `<div class="ob-hero"><svg viewBox="0 0 100 100"><path d="${SHAPES[2]}"/></svg><svg><use href="#i-person"/></svg></div>
        <h2>${account ? `Hi ${esc(account.name.split(' ')[0])}!` : 'Sign in'}</h2>
        <p>${account ? 'You’re signed in.' : 'Sign in with Google to see your name and picture in Binkx.'}</p>
        ${account ? '' : '<button class="ob-google"><b>G</b>Sign in with Google</button>'}`, next: account ? 'Next' : 'Skip' }),
    () => ({ html: `<h2>Meet Binkx</h2><div class="ob-feats">
        ${feat(0, 'tabs', 'Swipe the bar', 'Swipe the address bar left and right to flip between tabs.', 0)}
        ${feat(5, 'ghost', 'Ghost mode', 'Private tabs that vanish without a trace.', 1)}
        ${feat(7, 'spark', 'Claude, one tap away', 'Right there in your toolbar.', 3)}</div>`, next: 'Next' }),
    () => ({ html: `<h2>Pick your look</h2><p>Change it any time in Settings.</p><div class="ob-modes">
        ${[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button class="ob-mode ${settings.mode === v ? 'sel' : ''}" data-mode="${v}"><div class="ob-prev" style="background:${v === 'dark' ? '#1b1b22' : v === 'light' ? '#f4f2fa' : 'linear-gradient(135deg,#f4f2fa 50%,#1b1b22 50%)'};color:${v === 'dark' ? '#fff' : '#000'}"></div>${l}</button>`).join('')}</div>`, next: 'Start browsing' })
  ];
  function show(dir = 1) {
    const s = steps[step]();
    stepEl.innerHTML = s.html;
    btns.innerHTML = `${step > 0 ? '<button class="btn text" data-b="back">Back</button>' : ''}<button class="btn filled" data-b="next">${s.next}</button>`;
    wrap.querySelectorAll('.ob-dots i').forEach((d, i) => d.classList.toggle('on', i === step));
    stepEl.animate([{ opacity: 0, transform: `translateX(${dir * 60}px) scale(.96)` }, { opacity: 1, transform: 'none' }], { duration: dur(520), easing: EASE });
    const g = stepEl.querySelector('.ob-google');
    if (g) g.onclick = () => { signInWaiter = (ok) => { signInWaiter = null; if (ok) show(0); }; signIn(); };
    stepEl.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => {
      haptic('tick'); settings.mode = b.dataset.mode; saveSettings();
      if (settings.mode === 'system') isDark = matchMedia('(prefers-color-scheme: dark)').matches;
      applyMode();
      stepEl.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('sel', x === b));
    });
    btns.querySelector('[data-b=next]').onclick = () => { haptic('tap'); if (step < steps.length - 1) { step++; show(1); } else finish(); };
    const back = btns.querySelector('[data-b=back]'); if (back) back.onclick = () => { step--; show(-1); };
  }
  function finish() {
    store.set('onboarded', ONBOARD_VERSION);
    haptic('confirm');
    wrap.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.04)', offset: .3 }, { transform: 'scale(.9)', opacity: 0 }], { duration: dur(380), easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' })
      .onfinish = () => { wrap.remove(); hideOverlay('onboard'); render(); };
  }
  wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(300) });
  show(0);
}

/* =========================================================
   SESSION + STARTUP
   ========================================================= */
let saveTimer;
function saveSession(now) {
  const write = () => {
    const keep = tabs.filter((t) => !t.opener && !t.ghost);
    const cur = activeTab();
    store.set('session', { urls: keep.map((t) => t.url || t.pending || null), active: Math.max(0, keep.indexOf(cur && !cur.ghost ? cur : keep[0])) });
  };
  clearTimeout(saveTimer);
  if (now) write(); else saveTimer = setTimeout(write, 500);
}
function applyMode() {
  if (settings.mode !== 'system') isDark = settings.mode === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  if (N.setGlassDark) N.setGlassDark(isDark);
  shortcutsKey = '';
  applyTheme();
  render();
  pushPrefs();
}

/* keyboard shortcuts (Chromebooks, tablets with keyboards) */
function onKey(k) {
  const t = activeTab();
  const i = tabs.indexOf(t);
  ({
    newtab: () => createTab(), ghost: () => createTab(null, { ghost: true }), close: () => t && closeTab(t.id),
    reopen: () => { const u = closedStack.pop(); if (u) createTab(u); }, search: () => openSearch(),
    reload: () => t && t.url && N.reload(t.id), bookmark: () => t && t.url && toggleBookmark(),
    history: () => openPanel('history'), downloads: () => openPanel('downloads'),
    nexttab: () => tabs.length > 1 && activate(tabs[(i + 1) % tabs.length].id),
    prevtab: () => tabs.length > 1 && activate(tabs[(i - 1 + tabs.length) % tabs.length].id),
    back: () => t && N.goBack(t.id), forward: () => t && N.goForward(t.id)
  }[k] || (() => {}))();
}

/* ---------------- first-run setup (painted intro → language → colours → mode → AI → search → sign in → tour) ---------------- */
async function startSetup() {
  await showOverlay('setup');
  BinkxSetup.start({
    settings, save: saveSettings,
    wordmark: () => wordmarkHtml(true),
    themes: THEMES, swatchBg: themeSwatchBg, engines: ENGINES,
    applyTheme: () => { applyTheme(); render(); },
    applyMode: () => themeSwap(applyMode),
    account: () => account,
    signIn: () => new Promise((res) => { signInWaiter = (ok) => { signInWaiter = null; res(ok); }; signIn(); }),
    features: [['ghost', 'Ghost tabs', 'Browse without leaving a trace.'], ['spark', 'Smart bar', 'Slims down so it never covers a website’s buttons.'],
      ['lock', 'Ad blocker', 'Faster pages with fewer ads.']],
    onDone: () => { store.set('onboarded', 3); hideOverlay('setup'); renderNtp(); applyHoliday(); checkUpdate(true); }
  });
}

/* ---------------- updates ---------------- */
let pausedAt = 0, updateForce = false;
BinkxUpdate.init({
  wordmark: () => wordmarkHtml(true),
  install: (i) => N.installUpdate(i.apk),
  manual: (i) => createTab('https://github.com/oscarowkr/Binkx-Browser/releases/latest'),
  installingText: 'Opening the installer…'
});
let lastUpdateCheck = 0;
function checkUpdate(force) { if (!N.checkUpdate) return; updateForce = force; lastUpdateCheck = Date.now(); N.checkUpdate(); }
async function showUpdateGate(d) {
  // the gate must own the whole screen (and its touches) — otherwise taps fall through to the web page
  if (!overlayOpen('update')) await showOverlay('update');
  BinkxUpdate.show(d);
}
function onUpdateInfo(d) {
  if (!d || !d.newer) return;
  if (updateForce || BinkxUpdate.showing) return showUpdateGate(d); // opened the app with an old version: update first
  notify({ title: `Binkx ${d.version} is here`, sub: 'Update in one tap — your tabs stay put', icon: 'download', action: 'Update', onAction: () => showUpdateGate(d), timeout: 15000 });
}
setInterval(() => checkUpdate(false), 4 * 3600e3);

(function start() {
  applyMotion(settings.motion); applyUiStyle(); BinkxRemix.push();
  isDark = settings.mode === 'dark' || (settings.mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.classList.toggle('tablet', isTablet());
  saveSettings();
  const sess = store.get('session', null);
  if (settings.startup === 'continue' && sess && Array.isArray(sess.urls) && sess.urls.length) {
    sess.urls.forEach((u) => {
      const t = makeTab(nextId++, u);
      tabs.push(t);
      N.newTab(t.id, '');
      t.created = true;
    });
    activate(tabs[Math.min(sess.active || 0, tabs.length - 1)].id);
  } else {
    createTab();
  }
  applyTheme();
  render();
  applyPageStyle(); // page floats as a rounded card
  N.ready();
  startShare();
  applyHoliday();
  if (store.get('onboarded', 0) < 3) startSetup();
  else checkUpdate(true);
})();
new MutationObserver(() => microTag($('#panelBody'))).observe($('#panelBody'), { childList: true });

// holiday logos follow the new tab page around
{ const _rn = renderNtp; renderNtp = function (...a) { const v = _rn.apply(this, a); applyHoliday(); return v; }; }
// new Pixel-style notifications at the top of the screen (touches there reach Binkx while one is showing)
BinkxToast.init({ platform: 'android', haptic, onLayout: (px) => { if (N.setTopTouch) N.setTopTouch(Math.ceil(px)); } });
notify = (o) => BinkxToast.show(o);

window.binkxTester = { get: async () => !!(N.isTester && N.isTester()), set: async (on) => { if (N.setTester) N.setTester(on); setTimeout(() => checkUpdate(true), 600); } };

setTimeout(() => { try { BinkxPre.check(N.version()); } catch (e) {} }, 1200);


/* v1.2: profiles + No AI */
window.binkxBeforeSwitch = () => { try { saveSession(true); } catch (e) {} tabs.forEach((t) => { try { N.closeTab(t.id); } catch (e) {} }); };
syncNoAI(settings);
setTimeout(() => BinkxProfiles.gate(), 300);
if (!settings.themeAnim) settings.themeAnim = 'burst';

/* v1.2 boot: keep Binkx full-screen under the loader, then reveal */
try { showOverlay('boot'); } catch (e) {}
window.binkxBootDone = () => { try { hideOverlay('boot'); } catch (e) {} try { N.bootDone && N.bootDone(); } catch (e) {} };
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => BinkxBoot.done(), 200)));

// v1.2: after an update, the intro plays with "See what's new"
setTimeout(() => BinkxIntro.afterUpdate({ version: (() => { try { return N.version(); } catch (e) { return ''; } })(), onboarded: store.get('onboarded', 0) >= 3, wordmark: wordmarkHtml(false), onShow: () => showOverlay('whatsnew'), onHide: () => hideOverlay('whatsnew') }), 1400);
