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
  hub.innerHTML = live.map((g, i) => `<button class="hub-row" data-g="${g.id}" style="--hue:${g.hue};--i:${i}"><span class="hub-ic"><svg><use href="#i-${g.icon}"/></svg></span><span class="hub-t"><b>${g.name}</b><small>${g.sub}</small></span><svg class="hub-go"><use href="#i-forward"/></svg></button>`).join('');
  const empty = document.createElement('div');
  empty.className = 'set-empty'; empty.textContent = 'No settings match that'; empty.hidden = true;
  body.prepend(nav, hub); body.appendChild(empty);
  const slide = (dir) => { if (bxMotion()) body.animate([{ opacity: 0, transform: `translateX(${dir * 36}px)` }, { opacity: 1, transform: `translateX(${dir * -3}px)`, offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,0,0,1)' }); };
  let hubY = 0;
  const show = (id, dir) => {
    const g = live.find((x) => x.id === id);
    if (g && !window.bxSetPage) hubY = scroller.scrollTop;
    window.bxSetPage = g ? id : null;
    nav.hidden = hub.hidden = !!g; empty.hidden = true;
    cards.forEach((c) => { c.classList.remove('hit-none'); c.classList.toggle('sp-off', !g || !g.cards.includes(c)); c.classList.toggle('solo', !!g && g.cards.length === 1); });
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
    hub.hidden = !!q;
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
