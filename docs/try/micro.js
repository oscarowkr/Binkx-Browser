/* micro-animations: every menu icon gets its own little move (ghost blinks + swishes, star outlines then refills…).
   microTag() labels icons by name; they play on hover/press, and microPlay() runs them once, staggered, as a menu opens. */
function microTag(root) {
  root.querySelectorAll('svg > use').forEach((u) => {
    const svg = u.parentNode, id = (u.getAttribute('href') || '').replace('#i-', '');
    svg.dataset.i = id;
    const host = svg.closest('button, .row, .m-item, .switch-row');
    if (host) host.classList.add('mi');
  });
}
function microPlay() { /* removed: icons only move on hover / press now */ }
function _unusedMicroPlay(root, stagger = 45, start = 120) {
  if (!((typeof MOTION_SCALE !== 'undefined' ? MOTION_SCALE : MOTION) > 0)) return;
  [...root.querySelectorAll('svg[data-i]')].forEach((s, i) => {
    s.classList.remove('mi-play');
    setTimeout(() => { s.classList.add('mi-play'); s.addEventListener('animationend', () => s.classList.remove('mi-play'), { once: true }); }, start + i * stagger);
  });
}
// press/hover replays the icon's move
document.addEventListener('pointerdown', (e) => {
  const host = e.target.closest && e.target.closest('.mi');
  const s = host && host.querySelector('svg[data-i]');
  if (!s) return;
  s.classList.remove('mi-play'); void s.getBoundingClientRect(); s.classList.add('mi-play');
  s.addEventListener('animationend', () => s.classList.remove('mi-play'), { once: true });
}, true);

// hover animations only for real mice (touch screens play them on press instead)
if (matchMedia('(hover: hover)').matches) document.documentElement.classList.add('hov');

/* settings: a short list of topics; tap one and its page slides in. Search looks through everything at once. */
const SET_GROUPS = [
  ['account', 'Account & profiles', 'Sign-in, name, who’s browsing', 'person', '#4285f4', /account|^you$/i],
  ['look', 'Look & feel', 'Colours, dark mode, animations', 'spark', '#e8467c', /look/i],
  ['start', 'New tab & start-up', 'Greeting, shortcuts, what opens first', 'newtab', '#f29900', /new tab|when binkx/i],
  ['search', 'Search & AI', 'Search engine, suggestions, your AI', 'search', '#1e8e3e', /^search|\bai\b/i],
  ['browsing', 'Browsing', 'Text size, ad blocking, downloads', 'desktop', '#0b9db5', /browsing|downloads/i],
  ['lang', 'Language & translation', 'App language, translate pages', 'translate', '#7b5cf0', /language/i],
  ['privacy', 'Privacy & reset', 'Clear your data or start fresh', 'ghost', '#d93025', /privacy|reset/i],
  ['about', 'About Binkx', 'Version, updates, legal', 'info', '#5f6b7a', /.*/]
];
/* topic icons: a chunky Binkx shape with a two-tone glyph; the shape turns and the glyph pops when you press */
const setShape = (n, a, turn = 0) => { let d = ''; for (let i = 0; i < 72; i++) { const t = i / 72 * 2 * Math.PI, r = 47 * (1 - a + a * Math.cos(n * t)); d += (i ? 'L' : 'M') + (50 + r * Math.cos(t + turn)).toFixed(1) + ' ' + (50 + r * Math.sin(t + turn)).toFixed(1); } return d + 'Z'; };
const SET_ICONS = {
  account: [setShape(8, .055), '<circle cx="12" cy="7.8" r="4.3"/><path opacity=".62" d="M3.8 19.4c0-3.7 3.7-5.9 8.2-5.9s8.2 2.2 8.2 5.9c0 1-.8 1.8-1.8 1.8H5.6c-1 0-1.8-.8-1.8-1.8z"/>'],
  look: [setShape(5, .08, -Math.PI / 2), '<path fill-rule="evenodd" d="M12 2.8a9.2 9.2 0 0 0 0 18.4c1 0 1.7-.8 1.7-1.7 0-.45-.17-.83-.43-1.13-.26-.3-.42-.68-.42-1.1 0-.95.76-1.7 1.7-1.7h1.95c2.6 0 4.7-2.1 4.7-4.7C21.2 6.3 17.1 2.8 12 2.8zM6.7 12.9a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2zm2.9-4.1a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2zm4.9 0a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2zm3 4.1a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2z"/>'],
  start: [setShape(4, .1, Math.PI / 4), '<path fill-rule="evenodd" d="M12 1.8c3.4 2.4 5 5.7 5 9.4 0 1.7-.3 3.3-.9 4.8H7.9C7.3 14.5 7 12.9 7 11.2c0-3.7 1.6-7 5-9.4zm0 5.4a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"/><path opacity=".62" d="M6 12.6l-2.3 2.6c-.3.3-.5.8-.5 1.2v3.4l3.7-2.2c-.5-1.6-.8-3.2-.9-5zm12 0l2.3 2.6c.3.3.5.8.5 1.2v3.4l-3.7-2.2c.5-1.6.8-3.2.9-5zM9.7 17.6h4.6L12 22.4z"/>'],
  search: [setShape(12, .035), '<path fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" d="M14.6 16.1l4.9 4.9M16 11.6a5.9 5.9 0 1 1-5-5.8"/><path opacity=".8" d="M17.6 1.6l1.15 3.05L21.8 5.8l-3.05 1.15L17.6 10l-1.15-3.05L13.4 5.8l3.05-1.15z"/>'],
  browsing: [setShape(6, .06), '<circle opacity=".4" cx="12" cy="12" r="9.4"/><path fill-rule="evenodd" d="M17.3 6.7l-3 7.6-7.6 3 3-7.6zM12 10.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>'],
  lang: [setShape(4, .07), '<path opacity=".5" d="M10.2 9.6h8.6c1.5 0 2.7 1.2 2.7 2.7v4.4c0 1.5-1.2 2.7-2.7 2.7v2.7l-3.6-2.7h-5c-1.5 0-2.7-1.2-2.7-2.7v-4.4c0-1.5 1.2-2.7 2.7-2.7z"/><path fill-rule="evenodd" d="M5.2 2.3h8.6c1.5 0 2.7 1.2 2.7 2.7v5c0 1.5-1.2 2.7-2.7 2.7H8.6l-3.4 2.6v-2.6c-1.5 0-2.7-1.2-2.7-2.7V5c0-1.5 1.2-2.7 2.7-2.7zm3.5 2.4L6.2 10.6h1.7l.5-1.2h2.3l.5 1.2h1.7l-2.5-5.9zm.85 1.9l.6 1.5H8.95z"/>'],
  privacy: [setShape(3, .09, Math.PI / 2), '<path fill-rule="evenodd" d="M12 1.9l7.8 2.9v6.1c0 5-3.3 9.3-7.8 11-4.5-1.7-7.8-6-7.8-11V4.8zm4.9 6.7l-1.5-1.5-4.6 4.6-2.1-2.1-1.5 1.5 3.6 3.6z"/>'],
  about: [setShape(10, .045), '<circle cx="12" cy="5.4" r="2.7"/><rect opacity=".75" x="9.6" y="9.7" width="4.8" height="11.8" rx="2.4"/>']
};
window.bxSetPage = null; // which topic is open (null = the list)
const bxMotion = () => (typeof MOTION_SCALE !== 'undefined' ? MOTION_SCALE : MOTION) > 0;
const bxTap = (k) => { if (window.BinkxNative && typeof haptic === 'function') haptic(k); };
function settingsNav(body, scroller) {
  const cards = [...body.querySelectorAll('.set-card')];
  if (!cards.length) return;
  const title = document.querySelector('#panelTitle') || document.querySelector('#trayTitle');
  const groups = SET_GROUPS.map((g) => ({ id: g[0], name: g[1], sub: g[2], icon: g[3], hue: g[4], cards: [] }));
  cards.forEach((c) => {
    const n = ((c.querySelector('h3') || {}).textContent || '').trim();
    const key = c.dataset.group || (SET_GROUPS.find((g) => g[5].test(n)) || SET_GROUPS[7])[0];
    groups.find((g) => g.id === key).cards.push(c);
  });
  const live = groups.filter((g) => g.cards.length);
  const nav = document.createElement('div');
  nav.className = 'set-nav';
  nav.innerHTML = `<label class="set-find"><svg><use href="#i-search"/></svg><input placeholder="Search settings" spellcheck="false"></label>`;
  const hub = document.createElement('div');
  hub.className = 'set-hub';
  hub.innerHTML = live.map((g, i) => `<button class="hub-row" data-g="${g.id}" style="--hue:${g.hue};--i:${i}"><span class="hub-ic"><svg class="hs" viewBox="0 0 100 100"><path d="${SET_ICONS[g.id][0]}"/></svg><svg class="hg" viewBox="0 0 24 24">${SET_ICONS[g.id][1]}</svg></span><span class="hub-t"><b>${g.name}</b><small>${g.sub}</small></span><svg class="hub-go"><use href="#i-forward"/></svg></button>`).join('');
  const hero = document.createElement('div'); hero.className = 'set-hero'; hero.hidden = true;
  const empty = document.createElement('div');
  empty.className = 'set-empty'; empty.textContent = 'No settings match that'; empty.hidden = true;
  body.prepend(nav, hub, hero); body.appendChild(empty);
  const slide = (dir) => { if (bxMotion()) body.animate([{ opacity: 0, transform: `translateX(${dir * 36}px)` }, { opacity: 1, transform: `translateX(${dir * -3}px)`, offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,0,0,1)' }); };
  let hubY = 0;
  const show = (id, dir) => {
    const g = live.find((x) => x.id === id);
    if (g && !window.bxSetPage) hubY = scroller.scrollTop;
    window.bxSetPage = g ? id : null;
    nav.hidden = hub.hidden = !!g; empty.hidden = true; hero.hidden = !g;
    if (g) { hero.style.setProperty('--hue', g.hue); hero.innerHTML = `<svg class="hs" viewBox="0 0 100 100"><path d="${SET_ICONS[g.id][0]}"/></svg><svg class="hs two" viewBox="0 0 100 100"><path d="${SET_ICONS[g.id][0]}"/></svg><svg class="hg" viewBox="0 0 24 24">${SET_ICONS[g.id][1]}</svg><p></p>`; hero.lastChild.textContent = g.sub; }
    cards.forEach((c) => { c.classList.remove('hit-none'); c.classList.toggle('sp-off', !g || !g.cards.includes(c)); c.classList.toggle('solo', !!g && (g.cards.length === 1 || (c.querySelector('h3') || {}).textContent === g.name)); });
    if (title) {
      title.innerHTML = '';
      if (g) {
        const bk = document.createElement('button');
        bk.className = 'set-back'; bk.setAttribute('aria-label', 'Back'); bk.innerHTML = '<svg><use href="#i-back"/></svg>';
        bk.onclick = () => bxSetBack();
        title.appendChild(bk);
      }
      title.append(g ? g.name : 'Settings');
    }
    scroller.scrollTop = g ? 0 : hubY;
    if (dir) slide(dir);
  };
  window.bxSetBack = () => { if (!window.bxSetPage || !hub.isConnected) return false; bxTap('tick'); show(null, -1); return true; };
  hub.querySelectorAll('.hub-row').forEach((b) => b.onclick = () => { bxTap('tap'); show(b.dataset.g, 1); });
  show(window.bxSetPage, 0);
  nav.querySelector('input').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    let any = false;
    hub.hidden = !!q; hero.hidden = true;
    cards.forEach((c) => {
      const rows = [...c.querySelectorAll('.switch-row, .seg-row, .btn-row, .swatches, .set-input, .about, details, p')];
      const hit = !!q && c.textContent.toLowerCase().includes(q);
      c.classList.toggle('sp-off', !hit); c.classList.remove('solo');
      if (hit) any = true;
      const whole = !q || (c.querySelector('h3') || {}).textContent.toLowerCase().includes(q);
      rows.forEach((r) => { r.hidden = !whole && !r.textContent.toLowerCase().includes(q) && !r.querySelector('input'); });
    });
    empty.hidden = !q || any;
  });
}
/* risky buttons ask twice: the first tap arms them, the second one does it */
function tapTwice(btn, sure, run) {
  const label = btn.textContent; let t = 0;
  btn.onclick = () => {
    if (btn.classList.contains('armed')) { clearTimeout(t); btn.classList.remove('armed'); btn.textContent = label; run(); return; }
    btn.classList.add('armed'); btn.textContent = sure; bxTap('reject');
    if (bxMotion()) btn.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 320 });
    t = setTimeout(() => { btn.classList.remove('armed'); btn.textContent = label; }, 3500);
  };
}

/* Active count: once a day (and once a month) Binkx fetches a tiny file from its GitHub page and GitHub counts the download.
   No ID, no account and nothing about browsing is sent. Off switch: Settings > Privacy. */
window.bxCount = (() => {
  const KEY = 'binkx:counted';
  function run() {
    try {
      if (typeof settings === 'undefined' || settings.countMe === false || !settings.privacyAccepted || !navigator.onLine) return;
      const send = window.BinkxNative ? (BinkxNative.countActive ? (k) => BinkxNative.countActive(k) : null) : window.bloom && window.bloom.countActive;
      if (!send) return;
      const day = new Date().toISOString().slice(0, 10), was = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (was.day === day) return;
      const month = day.slice(0, 7);
      localStorage.setItem(KEY, JSON.stringify({ day, month }));
      send('day'); if (was.month !== month) send('month');
    } catch (e) {}
  }
  setTimeout(run, 20000); setInterval(run, 30 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(run, 4000); });
  return run;
})();
