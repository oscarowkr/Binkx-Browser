/* Remix: tap any part of a website to remove it, recolour it, change its font or size. Binkx remembers it for that site.
   Living theme: Binkx takes on the colours of the site you're on. Shared by Windows + Android. */
const BinkxRemix = (() => {
  const T = (s) => (typeof t === 'function' ? t(s) : s);
  const all = () => store.get('remix', {});
  const save = (m) => { store.set('remix', m); push(); };
  const host = (tab) => (tab && /^https?:/.test(tab.url || '') ? hostOf(tab.url) : '');

  // rules → CSS. Runs here and inside the page editor, so it can't use anything from outside.
  function css(rules) {
    return (rules || []).map((r) => {
      const s = r.s, kids = s + ' *:not(i):not([class*="icon" i]):not([class*="symbol" i])';
      let o = '';
      if (r.hide) return s + '{display:none!important}';
      if (r.bg) o += s + '{background:' + r.bg + '!important}';
      if (r.fg) o += s + ',' + s + ' *{color:' + r.fg + '!important}';
      if (r.font) o += s + ',' + kids + '{font-family:' + r.font + '!important}';
      if (r.zoom) o += s + '{zoom:' + r.zoom + '!important}';
      if (r.round) o += s + '{border-radius:22px!important;overflow:hidden!important}';
      return o;
    }).join('\n');
  }
  const paintJs = (c) => `(()=>{const c=${JSON.stringify(c)},f=()=>{try{const s=window.__bxRs||(window.__bxRs=new CSSStyleSheet());s.replaceSync(c);if(!document.adoptedStyleSheets.includes(s))document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]}catch(e){}};f();if(document.readyState==='loading')addEventListener('DOMContentLoaded',f,{once:true})})()`;
  // Android: each site's own rules run before its page draws, so you never see the original flash by
  function push() {
    if (!window.BinkxNative || !BinkxNative.setRemix) return;
    const out = {}; Object.entries(all()).forEach(([h, v]) => { if (v.on !== false && v.rules.length) out[h] = paintJs(css(v.rules)); });
    BinkxNative.setRemix(JSON.stringify(out));
  }
  const run = (js, tab) => BinkxTranslate.evalPage(js, tab);
  function apply(tab) {
    const h = host(tab); if (!h || editing) return;
    const v = all()[h];
    if (v) run(paintJs(v.on === false ? '' : css(v.rules)), tab);
  }

  /* ---- the editor, injected into the page ---- */
  function editor(o) {
    if (window.__bxRx) return;
    const css = o.css, D = document, L = o.t, NS = 'http://www.w3.org/2000/svg';
    const X = window.__bxRx = { rules: o.rules || [], done: false, n: 0 };
    const undo = [];
    const sheet = window.__bxRs || (window.__bxRs = new CSSStyleSheet());
    if (!D.adoptedStyleSheets.includes(sheet)) D.adoptedStyleSheets = [...D.adoptedStyleSheets, sheet];
    const buzz = (ms) => { try { if (o.buzz) navigator.vibrate(ms || 8); } catch (e) {} };
    const el = (tag, cls, kids, fn) => { const e = D.createElement(tag); if (cls) e.className = cls; [].concat(kids || []).forEach((k) => e.append(k)); if (fn) e.onclick = (ev) => { ev.stopPropagation(); buzz(); fn(ev); }; return e; };
    const ico = (d) => { const s = D.createElementNS(NS, 'svg'), p = D.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); s.append(p); return s; };
    const I = {
      hide: 'M7 6V4.6C7 3.7 7.7 3 8.6 3h6.8c.9 0 1.6.7 1.6 1.6V6h3a1.2 1.2 0 0 1 0 2.4h-.7l-.8 10.2A2.6 2.6 0 0 1 15.9 21H8.1a2.6 2.6 0 0 1-2.6-2.4L4.7 8.4H4A1.2 1.2 0 0 1 4 6zm2.4 0h5.2v-.6H9.4z',
      bg: 'M12 3a9 9 0 0 0 0 18c.9 0 1.6-.7 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.2-4-7.6-9-7.6zM6.8 12.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM10 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4.5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
      fg: 'M10.7 4h2.6l4.7 12.2h-2.5l-1.1-3H9.6l-1.1 3H6zm-.3 7h3.2L12 6.6zM5 18.4h14V21H5z',
      font: 'M3 18L8 5.5h2.4l5 12.5H13l-1.2-3.1H6.6L5.4 18zm4.4-5.2h3.6L9.2 8zM18 9.5c2 0 3.2 1.1 3.2 3V18h-2v-.9c-.5.7-1.2 1.1-2.2 1.1-1.5 0-2.6-.9-2.6-2.3 0-1.5 1.2-2.3 2.9-2.3h1.7c0-1.1-.5-1.6-1.4-1.6-.7 0-1.2.3-1.5.8l-1.5-1c.6-1 1.7-1.7 3.4-1.7z',
      zoom: 'M14 3h7v7h-2.5V7.3l-4 4-1.8-1.8 4-4H14zM3 14h2.5v2.7l4-4 1.8 1.8-4 4H10V21H3z',
      round: 'M4 20v-6C4 8.5 8.5 4 14 4h6v2.6h-6A7.4 7.4 0 0 0 6.6 14v6z',
      up: 'M4 9V5.5C4 4.7 4.7 4 5.5 4H9v2.4H6.4V9zm11-5h3.5c.8 0 1.5.7 1.5 1.5V9h-2.4V6.4H15zM4 15h2.4v2.6H9V20H5.5c-.8 0-1.5-.7-1.5-1.5zm13.6 0H20v3.5c0 .8-.7 1.5-1.5 1.5H15v-2.4h2.6z',
      same: 'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z',
      page: 'M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm7 1.8V9h4.2z',
      undo: 'M8.5 5L3.5 10l5 5v-3.2H14a3.3 3.3 0 0 1 0 6.6H8V21h6a5.9 5.9 0 0 0 0-11.8H8.5z',
      reset: 'M12 5V1.5L7 6.5l5 5V7.6a4.9 4.9 0 1 1-4.9 4.9H4.5A7.5 7.5 0 1 0 12 5z'
    };
    /* choosing things: short, sturdy selectors that still match next time the page loads */
    const good = (c) => /^[a-z][\w-]{1,32}$/i.test(c) && !/\d{3,}|[a-z]\d[a-z]|^(css|sc|jsx|svelte|is|has)-|hover|active|focus|open|selected|visible/i.test(c);
    const part = (e) => e.localName + [...e.classList].filter(good).slice(0, 2).map((c) => '.' + CSS.escape(c)).join('');
    const count = (s) => { try { return D.querySelectorAll(s).length; } catch (e) { return 0; } };
    const exact = (e) => {
      let path = '';
      for (let n = e; n && n !== D.documentElement; n = n.parentElement) {
        if (n === D.body) return path ? 'body > ' + path : 'body';
        if (n.id && good(n.id) && count('#' + CSS.escape(n.id)) === 1) return '#' + CSS.escape(n.id) + (path ? ' > ' + path : '');
        let p = part(n); const sib = n.parentElement ? [...n.parentElement.children] : [];
        if (sib.filter((x) => x.matches(p)).length > 1) p += ':nth-of-type(' + (sib.filter((x) => x.localName === n.localName).indexOf(n) + 1) + ')';
        path = p + (path ? ' > ' + path : '');
        if (count(path) === 1) return path;
      }
      return path;
    };
    const alike = (e) => { const p = part(e); return p.includes('.') || p.includes('-') || !e.parentElement || e.parentElement === D.body ? p : part(e.parentElement) + ' > ' + p; };

    let cur = null, many = false, tray = null;
    const sel = () => (cur === D.body ? 'body' : many ? alike(cur) : exact(cur));
    const rule = (make) => { const s = sel(); let r = X.rules.find((x) => x.s === s); if (!r && make) { r = { s }; s === 'body' ? X.rules.unshift(r) : X.rules.push(r); } return r || {}; };
    const paint = () => { sheet.replaceSync(css(X.rules)); X.n++; requestAnimationFrame(draw); };
    const change = (fn) => { undo.push(JSON.stringify(X.rules)); fn(rule(true)); X.rules = X.rules.filter((r) => Object.keys(r).length > 1); paint(); ui(); };

    /* look */
    const box = D.createElement('div'), root = box.attachShadow({ mode: 'open' });
    box.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    const st = new CSSStyleSheet();
    st.replaceSync(`*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:host{--p:${o.primary};--op:${o.onPrimary};--s:${o.surface};--c:${o.container};--t:${o.text};--m:${o.muted};font:500 14px/1.3 ${o.font}}
.o{position:fixed;border:2.5px solid var(--p);border-radius:10px;box-shadow:0 0 0 4px color-mix(in srgb,var(--p) 22%,transparent);transition:left .32s cubic-bezier(.2,1.2,.3,1),top .32s cubic-bezier(.2,1.2,.3,1),width .32s cubic-bezier(.2,1.2,.3,1),height .32s cubic-bezier(.2,1.2,.3,1),opacity .2s;opacity:0}
.o.s{transition:opacity .2s}.o.more{border-width:1.5px;box-shadow:none;transition:none}
.k{pointer-events:auto;position:fixed;left:50%;bottom:${o.pad}px;width:min(520px,calc(100% - 16px));translate:-50% 0;padding:10px;border-radius:32px;background:color-mix(in srgb,var(--s) 88%,transparent);backdrop-filter:blur(24px) saturate(1.6);color:var(--t);box-shadow:0 14px 44px rgba(0,0,0,.34),inset 0 0 0 1px color-mix(in srgb,var(--t) 9%,transparent);animation:in .6s cubic-bezier(.3,1.35,.4,1);user-select:none;font:500 14px/1.3 ${o.font}}
@keyframes in{from{transform:translateY(120%)}}@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.96)}}
.k.out{transform:translateY(130%);transition:transform .34s cubic-bezier(.5,-.3,.8,.4)}
button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;transition:transform .3s cubic-bezier(.3,1.6,.5,1),border-radius .35s,background .2s,opacity .2s}
button:active{transform:scale(.92)}button[disabled]{opacity:.32;pointer-events:none}
svg{width:20px;height:20px;fill:currentColor;flex:none}
.h{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 2px 0 12px}
.h b{flex:1;min-width:0;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.i{width:42px;height:42px;border-radius:21px;color:var(--m)}.i:active{background:var(--c)}
.d{height:42px;padding:0 20px;border-radius:21px;background:var(--p);color:var(--op);font-weight:700}.d:active{border-radius:14px}
.r{display:flex;gap:6px;margin-top:8px}.r>button{flex:1;min-width:0}
.w{flex-direction:column;gap:4px;height:62px;border-radius:20px;background:var(--c);font-size:11.5px;font-weight:600;white-space:nowrap}
.w.on{background:var(--p);color:var(--op);border-radius:28px}.w.x{color:#e5484d}.w.x:active{background:#e5484d;color:#fff}
.p{height:38px;padding:0 12px;border-radius:19px;background:var(--c);font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden}.p.on{background:var(--p);color:var(--op)}.p svg{width:16px;height:16px}
.y{display:flex;gap:8px;overflow-x:auto;margin-top:8px;padding:6px 4px;scrollbar-width:none;animation:pop .4s cubic-bezier(.3,1.4,.5,1)}.y::-webkit-scrollbar{display:none}
.c{flex:none;width:42px;height:42px;border-radius:21px;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--t) 16%,transparent)}.c.on{border-radius:13px;box-shadow:0 0 0 2.5px var(--s),0 0 0 5px var(--p)}
.c.any{position:relative;overflow:hidden;background:conic-gradient(#ff4d4d,#ffc400,#3ddc84,#24c1e0,#7b5cf0,#ff4da6,#ff4d4d)}.c.any input{position:absolute;inset:-10px;width:70px;height:70px;opacity:0;cursor:pointer}
.f{flex:none;height:42px;padding:0 17px;border-radius:21px;background:var(--c);font-size:15px;white-space:nowrap}.f.on{background:var(--p);color:var(--op)}
.z{flex:1;height:46px;border-radius:23px;background:var(--c);font-weight:700}.z b{font-size:15px}`);
    root.adoptedStyleSheets = [st];
    const ring = el('div', 'o'), extras = el('div'), card = el('div', 'k');
    root.append(extras, ring, card); D.documentElement.append(box);
    const place = (n, e) => { const r = e.getBoundingClientRect(); n.style.cssText = `left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px;opacity:${r.width ? 1 : 0}`; };
    const draw = () => {
      extras.replaceChildren();
      if (!cur || !cur.isConnected) { ring.style.opacity = 0; return; }
      place(ring, cur);
      if (many) [...D.querySelectorAll(alike(cur))].slice(0, 60).forEach((e) => { if (e !== cur) { const n = el('div', 'o more'); place(n, e); extras.append(n); } });
    };
    const follow = () => { ring.classList.add('s'); draw(); clearTimeout(follow.t); follow.t = setTimeout(() => ring.classList.remove('s'), 120); };
    addEventListener('scroll', follow, true); addEventListener('resize', follow);

    const COL = ['', '#ffffff', '#111318', '#fde2e4', '#fff1b8', '#d3f8df', '#d6e8ff', '#eadcff', '#ff5a5f', '#ff9f1c', '#ffd23f', '#2ec27e', '#24c1e0', '#3b82f6', '#7b5cf0', '#ff4da6'];
    const FONTS = [['', 'Aa'], ['system-ui,sans-serif', 'Clean'], ['Georgia,serif', 'Classic'], ['"Segoe Print",cursive', 'Handwritten'], ['"Comic Sans MS",casual,fantasy', 'Playful'], ['Consolas,monospace', 'Code'], ['Bahnschrift,"Arial Narrow",sans-serif-condensed,sans-serif', 'Slim']];
    const colours = (k) => { const v = rule()[k] || ''; const any = el('button', 'c any'), inp = D.createElement('input'); inp.type = 'color'; inp.value = /^#/.test(v) ? v : '#7b5cf0'; let first = true;
      inp.oninput = () => { if (first) { first = false; undo.push(JSON.stringify(X.rules)); } rule(true)[k] = inp.value; paint(); }; inp.onchange = () => ui(); any.append(inp);
      return el('div', 'y', [...COL.map((c) => { const b = el('button', 'c' + (c === v ? ' on' : ''), c ? [] : ico(I.reset), () => change((r) => { c ? r[k] = c : delete r[k]; })); if (c) b.style.background = c; return b; }), any]); };
    const zoomBy = (d) => change((r) => { const z = Math.round(Math.min(2.4, Math.max(.4, (r.zoom || 1) + d)) * 100) / 100; if (z === 1) delete r.zoom; else r.zoom = z; });
    function ui() {
      const r = cur ? rule() : {}, kids = [];
      const n = cur && cur !== D.body ? count(alike(cur)) : 0;
      kids.push(el('div', 'h', [el('b', '', cur ? (cur === D.body ? L.page : L.pick) : L.hint), ...(cur ? [] : []),
        Object.assign(el('button', 'i', ico(I.undo), () => { if (undo.length) { X.rules = JSON.parse(undo.pop()); paint(); ui(); } }), { disabled: !undo.length, title: L.undo }),
        el('button', 'd', L.done, finish)]));
      if (cur) {
        if (tray === 'bg' || tray === 'fg') kids.push(colours(tray));
        if (tray === 'font') kids.push(el('div', 'y', FONTS.map(([f, name]) => { const b = el('button', 'f' + ((r.font || '') === f ? ' on' : ''), f ? (L[name] || name) : ico(I.reset), () => change((x) => { f ? x.font = f : delete x.font; })); if (f) b.style.fontFamily = f; return b; })));
        if (tray === 'zoom') kids.push(el('div', 'y', [el('button', 'z', '−', () => zoomBy(-.1)), el('button', 'z', el('b', '', Math.round((r.zoom || 1) * 100) + '%'), () => change((x) => { delete x.zoom; })), el('button', 'z', '+', () => zoomBy(.1))]));
        const w = (k, label) => el('button', 'w' + (tray === k ? ' on' : ''), [ico(I[k]), label], () => { tray = tray === k ? null : k; ui(); });
        kids.push(el('div', 'r', [cur === D.body ? '' : el('button', 'w x', [ico(I.hide), L.hide], remove), w('bg', L.bg), w('fg', L.fg), w('font', L.font), w('zoom', L.zoom),
          cur === D.body ? '' : el('button', 'w' + (r.round ? ' on' : ''), [ico(I.round), L.round], () => change((x) => { x.round ? delete x.round : x.round = 1; }))].filter(Boolean)));
      }
      const foot = [];
      if (cur && cur !== D.body) {
        foot.push(el('button', 'p', [ico(I.up), L.up], () => { const p = cur.parentElement; pick(p && p !== D.documentElement ? p : D.body); }));
        if (n > 1) foot.push(el('button', 'p' + (many ? ' on' : ''), [ico(I.same), L.same + ' (' + n + ')'], () => { many = !many; draw(); ui(); }));
      }
      if (cur !== D.body) foot.push(el('button', 'p', [ico(I.page), L.page], () => pick(D.body)));
      if (!cur && X.rules.length) foot.push(el('button', 'p', [ico(I.reset), L.reset], () => { undo.push(JSON.stringify(X.rules)); X.rules = []; paint(); ui(); }));
      kids.push(el('div', 'r', foot));
      card.replaceChildren(...kids);
    }
    function pick(e) { cur = e; many = false; if (e === D.body && tray === null) tray = 'bg'; draw(); ui(); }
    async function remove() {
      const list = many ? [...D.querySelectorAll(alike(cur))].slice(0, 60) : [cur];
      buzz(16);
      await Promise.all(list.map((e, i) => e.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(1.03)', offset: .3 }, { opacity: 0, transform: 'scale(.8) rotate(-2deg)' }], { duration: 300, delay: Math.min(i, 8) * 25, easing: 'ease-in' }).finished.catch(() => {})));
      change((r) => { r.hide = 1; }); cur = null; many = false; tray = null; draw(); ui();
    }
    function finish() { buzz(16); cur = null; draw(); card.classList.add('out'); setTimeout(() => X.stop(), 330); }
    /* while remixing, taps choose things instead of pressing them; scrolling still works */
    const mine = (e) => e.composedPath().includes(card);
    const block = (e) => { if (!mine(e)) e.stopImmediatePropagation(); };
    const tap = (e) => {
      if (mine(e)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      let x = D.elementFromPoint(e.clientX, e.clientY); if (!x) return;
      const g = x.closest('svg'); if (g) x = g.parentElement && g.parentElement.children.length === 1 ? g.parentElement : g;
      buzz(); pick(x === D.documentElement ? D.body : x);
    };
    const esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cur ? (cur = null, tray = null, draw(), ui()) : finish(); } };
    const EV = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick', 'submit', 'contextmenu'];
    EV.forEach((k) => addEventListener(k, block, { capture: true, passive: true })); addEventListener('click', tap, true); addEventListener('keydown', esc, true);
    X.back = () => { if (cur) { cur = null; tray = null; draw(); ui(); } else finish(); };
    X.stop = () => { if (X.done) return; X.done = true; X.n++; EV.forEach((k) => removeEventListener(k, block, true)); removeEventListener('click', tap, true); removeEventListener('keydown', esc, true); removeEventListener('scroll', follow, true); removeEventListener('resize', follow); box.remove(); setTimeout(() => { if (window.__bxRx === X) delete window.__bxRx; }, 4000); };
    paint(); ui();
  }

  /* ---- running it ---- */
  let editing = null; // { id, host }
  const android = () => !!window.BinkxNative || typeof N !== 'undefined';
  const resync = () => { if (typeof syncUi === 'function') syncUi(); };
  async function start() {
    const tab = activeTab(), h = host(tab);
    if (!h || editing) { if (!h) notify({ title: T('Open a website first, then remix it'), icon: 'remix' }); return; }
    const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim();
    const saved = all()[h];
    const L = { hint: 'Tap anything on the page', pick: 'Make it yours', page: 'Whole page', hide: 'Remove', bg: 'Colour', fg: 'Text', font: 'Font', zoom: 'Size', round: 'Rounder', up: 'Bigger area', same: 'All like this', undo: 'Undo', reset: 'Start over', done: 'Done', Clean: 'Clean', Classic: 'Classic', Handwritten: 'Handwritten', Playful: 'Playful', Code: 'Code', Slim: 'Slim' };
    Object.keys(L).forEach((k) => { L[k] = T(L[k]); });
    const o = { rules: saved ? saved.rules : [], t: L, primary: v('--primary'), onPrimary: v('--on-primary'), surface: v('--surface'), container: v('--surface-container-highest'), text: v('--on-surface'), muted: v('--on-surface-variant'),
      font: 'system-ui,"Segoe UI",Roboto,sans-serif', pad: 12 + (parseFloat(v('--gb')) || 0), buzz: android() && settings.haptics !== false };
    const me = editing = { id: tab.id, host: h };
    resync();
    await run(`(${editor.toString()})(Object.assign(${JSON.stringify(o)},{css:${css.toString()}}))`, tab);
    let seen = -1, dead = 0;
    while (editing === me) {
      await new Promise((r) => setTimeout(r, 350));
      if (editing !== me) break;
      if (activeId !== me.id) { run('window.__bxRx&&__bxRx.stop()', tab); break; }
      let x = null; try { x = JSON.parse(await run('window.__bxRx?JSON.stringify({n:__bxRx.n,done:__bxRx.done,rules:__bxRx.rules}):"null"', tab)); } catch (e) {}
      if (!x) { if (++dead > 3) break; continue; }
      dead = 0;
      if (x.n !== seen) {
        seen = x.n;
        if (!tab.ghost) { const m = all(); if (x.rules.length) m[h] = { on: true, rules: x.rules }; else delete m[h]; save(m); }
      }
      if (x.done) { if (x.rules.length) notify({ title: tab.ghost ? T('Remixed until you leave this page') : T('Remix saved'), sub: tab.ghost ? '' : h, icon: 'remix', timeout: 3000 }); break; }
    }
    if (editing === me) { editing = null; resync(); }
  }
  // the page went somewhere else mid-remix
  function onNavigate(id) { if (editing && editing.id === id) { editing = null; resync(); } }
  function back() { if (!editing) return false; run('window.__bxRx&&__bxRx.back()'); return true; }

  function card(body) {
    const c = document.createElement('div'); c.className = 'set-card'; c.dataset.group = 'look';
    const draw = () => {
      const m = all(), hs = Object.keys(m);
      c.innerHTML = `<h3>${T('Remixes')}</h3><p>${T(hs.length ? 'Sites you’ve changed. Switch one off to see the original.' : 'Open the menu on any website and tap Remix to remove, recolour or restyle anything on it.')}</p>`;
      hs.forEach((h) => {
        const r = document.createElement('div'); r.className = 'rx-row';
        r.innerHTML = `<button class="switch-row"><span><span class="sr-label"></span></span><span class="switch ${m[h].on === false ? '' : 'on'}"></span></button><button class="rx-del" aria-label="Delete"><svg><use href="#i-close"/></svg></button>`;
        r.querySelector('.sr-label').textContent = h;
        const refresh = () => tabs.forEach((x) => { if (host(x) === h) { const v = all()[h]; run(paintJs(v && v.on !== false ? css(v.rules) : ''), x); } });
        r.querySelector('.switch-row').onclick = () => { const k = all(); k[h].on = k[h].on === false; save(k); r.querySelector('.switch').classList.toggle('on', k[h].on); refresh(); };
        r.querySelector('.rx-del').onclick = () => { const k = all(); delete k[h]; save(k); refresh(); draw(); };
        c.appendChild(r);
      });
    };
    draw(); body.appendChild(c);
  }
  return { start, apply, push, back, card, onNavigate, editor, css, get on() { return !!editing; } };
})();

/* ---------------- Living theme ---------------- */
const BinkxLiving = (() => {
  // the site's most "itself" colour: its declared theme colour, then headers, buttons and links
  const SAMPLE = `(()=>{try{const cx=document.createElement('canvas').getContext('2d'),B=[];let grey=0;
const add=(v,w)=>{if(!v||v==='none')return;cx.fillStyle='#010203';cx.fillStyle=v;const m=String(cx.fillStyle);let r,g,b;if(m[0]==='#'){if(m==='#010203'||m==='#0000ee'||m==='#551a8b')return;r=parseInt(m.slice(1,3),16);g=parseInt(m.slice(3,5),16);b=parseInt(m.slice(5,7),16)}else{const p=m.match(/[\\d.]+/g);if(!p||+p[3]<.5)return;r=+p[0];g=+p[1];b=+p[2]}
r/=255;g/=255;b/=255;const x=Math.max(r,g,b),n=Math.min(r,g,b),d=x-n,l=(x+n)/2,s=d?d/(1-Math.abs(2*l-1)):0;if(s<.2||l<.09||l>.95){grey+=w;return}
let h=x===r?((g-b)/d)%6:x===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;B.push([h,s,w*(.4+s*.6)])};
document.querySelectorAll('meta[name=theme-color]').forEach(m=>{if(!m.media||matchMedia(m.media).matches)add(m.content,9)});
const vis=e=>{const r=e.getBoundingClientRect();return r.width>8&&r.height>8&&r.top<innerHeight*1.5};
const each=(q,n,f)=>[...document.querySelectorAll(q)].slice(0,n).forEach(e=>{if(vis(e))f(getComputedStyle(e))});
each('header,nav,[role=banner],[class*=header i],[class*=navbar i]',14,c=>add(c.backgroundColor,4));
each('body',1,c=>add(c.backgroundColor,4));each('button,[role=button],[class*=btn i],input[type=submit]',40,c=>add(c.backgroundColor,2));
each('header svg,header svg path,[class*=logo i],[class*=logo i] path',24,c=>{add(c.fill,2);add(c.color,1)});each('a,h1,h2',50,c=>add(c.color,.5));
if(!B.length)return grey?'grey':'';let best=null;for(const [h] of B){let w=0,sn=0,cs=0,ss=0;for(const [k,s,v] of B){const d=Math.abs((k-h+540)%360-180);if(d<22){w+=v;sn+=Math.sin(k*Math.PI/180)*v;cs+=Math.cos(k*Math.PI/180)*v;ss+=s*v}}if(!best||w>best.w)best={w,h:(Math.atan2(sn,cs)*180/Math.PI+360)%360,s:ss/w}}
return Math.round(best.h)+','+Math.round(best.s*100)}catch(e){return ''}})()`;
  let seen = null;
  const map = () => seen || (seen = store.get('living', {}));
  const key = (tab) => (tab && /^https?:/.test(tab.url || '') ? hostOf(tab.url) : '');
  function hue(tab) { const v = map()[key(tab)]; return v ? { h: v[0], s: v[1] } : null; }
  async function sample(tab, retry = true) {
    if (settings.theme !== 'living' || !key(tab)) return;
    const k = key(tab), r = String(await BinkxTranslate.evalPage(SAMPLE, tab) || '');
    if (key(tab) !== k) return;
    if (!r) { if (retry) setTimeout(() => sample(tab, false), 1500); return; }
    const v = r === 'grey' ? [220, 8] : r.split(',').map(Number); if (v[1] > 8) v[1] = Math.max(38, Math.min(92, v[1]));
    const old = map()[k];
    if (old && Math.abs(old[0] - v[0]) < 4 && Math.abs(old[1] - v[1]) < 8) return;
    if (!tab.ghost) { delete seen[k]; seen[k] = v; const ks = Object.keys(seen); if (ks.length > 400) delete seen[ks[0]]; store.set('living', seen); }
    if (typeof refreshTheme === 'function') refreshTheme(); else { applyTheme(); render(); }
  }
  // colours melt into each other instead of snapping
  try {
    ['--primary', '--on-primary', '--primary-container', '--on-primary-container', '--secondary-container', '--tertiary', '--tertiary-container', '--surface', '--surface-dim', '--surface-container', '--surface-container-high', '--surface-container-highest', '--on-surface', '--on-surface-variant', '--outline', '--outline-variant']
      .forEach((name) => CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue: /^--on|outline/.test(name) ? '#44474f' : '#f3f4f9' }));
    setTimeout(() => document.documentElement.classList.add('melt'), 2500); // not during start-up
  } catch (e) {}
  return { hue, sample, SAMPLE };
})();
