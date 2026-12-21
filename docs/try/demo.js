/* Stands in for Android so the real Binkx UI can run on the website. Pages are made up, nothing is saved past this tab. */
(() => {
  // the demo keeps its own storage, only for this visit
  const P = 'bxdemo:', ss = (() => { try { sessionStorage.setItem(P, '1'); return sessionStorage; } catch (e) { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, key: (i) => Object.keys(m)[i], get length() { return Object.keys(m).length; } }; } })();
  const keys = () => { const o = []; for (let i = 0; i < ss.length; i++) { const k = ss.key(i); if (k && k.startsWith(P) && k !== P) o.push(k.slice(P.length)); } return o; };
  const shim = { getItem: (k) => ss.getItem(P + k), setItem: (k, v) => ss.setItem(P + k, String(v)), removeItem: (k) => ss.removeItem(P + k), clear: () => keys().forEach((k) => ss.removeItem(P + k)), key: (i) => keys()[i] ?? null, get length() { return keys().length; } };
  const store = new Proxy(shim, { ownKeys: () => keys(), getOwnPropertyDescriptor: (t, k) => ({ enumerable: true, configurable: true, value: shim.getItem(k) }) });
  try { Object.defineProperty(window, 'localStorage', { value: store, configurable: true }); } catch (e) {}
  if (!store.getItem('binkx:onboarded')) {
    store.setItem('binkx:onboarded', '3');
    store.setItem('binkx:shortcuts', JSON.stringify(DEMO.names().map((n) => ({ name: n[1], url: 'https://' + n[0] + '/' }))));
    store.setItem('binkx:settings', JSON.stringify({ trKey: true, trLang: 'en', theme: 'living', mode: 'light', privacyAccepted: '', countMe: false }));
  }
  addEventListener('DOMContentLoaded', () => store.setItem('bx-seen-version', window.BINKX_RELEASE || '')); // no welcome film in the demo
  const send = (ev, d, ms = 0) => setTimeout(() => window.fromNative && window.fromNative(ev, d), ms);
  const host = document.createElement('div'), glass = document.createElement('div'); host.className = 'dm-host'; glass.className = 'dm-glass';
  const css = document.createElement('style');
  css.textContent = `html,body{background:transparent}.dm-host{position:fixed;inset:34px 0 0;z-index:-2;overflow:hidden;background:#fff;border-radius:0 0 36px 36px;transition:filter .28s;pointer-events:auto}.dm-host:not(.has){visibility:hidden}.dm-host iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff;visibility:hidden}.dm-host iframe.on{visibility:visible}
.dm-glass{position:fixed;inset:0;z-index:-1;pointer-events:none}.dm-glass i{position:absolute;-webkit-backdrop-filter:blur(24px) saturate(1.7) brightness(var(--dm,1));backdrop-filter:blur(24px) saturate(1.7) brightness(var(--dm,1))}
html.dm-page body{pointer-events:none}html.dm-page :is(#bar .nav-island,#bar .tools-island,#notifs>*){pointer-events:auto}html.dm-page #bar.collapsed .tools-island{pointer-events:none}
.dm-status{position:fixed;z-index:99999;left:0;right:0;top:0;height:34px;display:flex;align-items:center;justify-content:space-between;padding:4px 22px 0;font:650 14px/1 "Binkx Sans",sans-serif;color:var(--on-surface);pointer-events:none}.dm-status svg{width:46px;height:14px;fill:currentColor}.dm-line{position:fixed;z-index:99999;left:50%;bottom:8px;width:112px;height:4px;margin-left:-56px;border-radius:2px;background:#77747f;pointer-events:none}`;
  document.head.append(css); document.body.prepend(host, glass);
  const top = document.createElement('div'); top.className = 'dm-status'; top.innerHTML = '<span></span><svg viewBox="0 0 46 14"><path d="M8.500 2.200A11 11 0 0 1 17 5.600l-8.500 8L0 5.600a11 11 0 0 1 8.500-3.400z"/><rect x="24" y="2.500" width="20" height="10" rx="4"/></svg>';
  const line = document.createElement('div'); line.className = 'dm-line'; document.body.append(top, line);
  const clock = () => { top.firstChild.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }; clock(); setInterval(clock, 15000);

  const T = {}; let shown = -1, remix = {};
  const tab = (id) => T[id] || (T[id] = { id, stack: [], at: -1, f: null });
  function draw(id) {
    const t = tab(id), url = t.stack[t.at]; if (!url) return;
    const f = document.createElement('iframe'); f.title = 'Demo website'; const old = t.f; t.f = f;
    send('loading', { id, on: true, url }); send('progress', { id, p: 55 }, 120);
    f.onload = () => {
      const w = f.contentWindow, d = f.contentDocument; if (t.f !== f) return;
      let y = 0; w.addEventListener('scroll', () => { const n = w.scrollY; send('scroll', { id, y: n, dy: n - y }); y = n; }, { passive: true });
      d.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a'); if (!a || e.defaultPrevented) return; e.preventDefault(); const h = a.getAttribute('href'); if (/^https:/.test(h)) N.load(id, h); });
      const hn = new URL(url).hostname.replace(/^www\./, ''); if (remix[hn]) try { w.eval(remix[hn]); } catch (e) {}
      f.classList.toggle('on', shown === id); if (old) old.remove();
      send('title', { id, title: d.title }); send('nav', { id, url, canBack: t.at > 0, canFwd: t.at < t.stack.length - 1 }); send('progress', { id, p: 100 }, 60); send('loading', { id, on: false, url }, 90);
    };
    f.srcdoc = DEMO.page(url); host.append(f);
  }
  const N = {
    version: () => '', ready() { send('insets', { top: 34, bottom: 24, gest: 20, left: 0, right: 0, ime: 0 }); },
    load(id, url) { const t = tab(id); t.stack = t.stack.slice(0, t.at + 1); t.stack.push(url); t.at++; draw(id); },
    newTab(id, url) { tab(id); if (url) this.load(id, url); }, newGhostTab(id, url) { this.newTab(id, url); },
    goBack(id) { const t = tab(id); if (t.at > 0) { t.at--; draw(id); } }, goForward(id) { const t = tab(id); if (t.at < t.stack.length - 1) { t.at++; draw(id); } }, reload(id) { draw(id); },
    closeTab(id) { if (T[id] && T[id].f) T[id].f.remove(); delete T[id]; },
    showTab(id) { shown = id; for (const k in T) if (T[k].f) T[k].f.classList.toggle('on', +k === id); host.classList.toggle('has', id >= 0); },
    animatePage(kind) { const k = { open: 'translateY(48px) scale(.9)', left: 'translateX(-70px) scale(.96)', right: 'translateX(70px) scale(.96)' }[kind]; if (k) host.animate([{ transform: k, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.34,1.3,.64,1)' }); },
    setUi(full) { document.documentElement.classList.toggle('dm-page', !full); },
    setPageStyle(r) { host.style.borderRadius = `0 0 ${r}px ${r}px`; },
    canBlur: () => true, setPageBlur(on) { host.style.filter = on ? 'blur(12px) saturate(1.2)' : ''; }, setGlassDark(on) { glass.style.setProperty('--dm', on ? .36 : 1); },
    setGlass(s) { const v = s ? s.split(';') : []; while (glass.children.length > v.length) glass.lastChild.remove(); v.forEach((x, i) => { const [l, t, r, b, a, c] = x.split(',').map(Number), e = glass.children[i] || glass.appendChild(document.createElement('i')); e.style.cssText = `left:${l}px;top:${t}px;width:${r - l}px;height:${b - t}px;border-radius:${a}px ${c}px ${c}px ${a}px`; }); },
    evalTab(id, js, cb) { let r = null; try { r = T[id].f.contentWindow.eval(js); } catch (e) {} send('evalDone', { cb, result: JSON.stringify(r === undefined ? null : r) }); },
    httpPost(url, body, cb) { const to = new URL(url).searchParams.get('tl') || 'en', q = new URLSearchParams(body).getAll('q').map((s) => DEMO.tr(s, to)); send('httpDone', { cb, ok: true, body: JSON.stringify(/\/single\?/.test(url) ? [[[q[0]]]] : q) }, 350); },
    setRemix(s) { try { remix = JSON.parse(s) || {}; } catch (e) {} },
    capture(id) { const t = T[id]; if (!t || t.at < 0) return; const h = new URL(t.stack[t.at]).hostname.replace(/^www\./, ''), s = DEMO.S[h], c = document.createElement('canvas'); c.width = 206; c.height = 440; const x = c.getContext('2d'), col = s ? s[1] : DEMO.icons[h] || '#5f6b7a';
      x.fillStyle = s ? s[2] : '#fff'; x.fillRect(0, 0, 206, 440); x.fillStyle = col; if (s) x.fillRect(0, 0, 206, 120); x.fillStyle = s ? '#fff' : col; x.font = '700 11px "Binkx Sans",sans-serif'; x.fillText(s ? s[0] : h, 13, 24); x.font = '800 22px "Binkx Sans",sans-serif'; if (!s) x.fillStyle = '#1c1b1f';
      const words = (s ? s[3] : h === 'reiseblatt.de' ? DEMO.L.de[1] : 'Best toast in town').split(' '); let ln = '', y = 56; words.forEach((w) => { if (x.measureText(ln + w).width > 180) { x.fillText(ln, 13, y); y += 25; ln = ''; } ln += w + ' '; }); x.fillText(ln, 13, y);
      [132, 256].forEach((t2, i) => { x.fillStyle = s ? '#fff' : '#f3f1fa'; x.beginPath(); x.roundRect(8, t2, 190, 112, 14); x.fill(); x.globalAlpha = .75 - i * .25; x.fillStyle = col; x.beginPath(); x.roundRect(17, t2 + 9, 172, 54, 9); x.fill(); x.globalAlpha = 1; });
      send('thumb', { id, data: c.toDataURL('image/jpeg', .85) }); },
    suggest(q, token) { const l = q.toLowerCase(); send('suggest', { token, list: [...DEMO.names().filter((n) => (n[1] + n[0]).toLowerCase().includes(l)).map((n) => n[1]), q + ' near me', q + ' meaning'].slice(0, 5) }, 90); },
    haptic() { try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} },
    signIn() { send('toast', { title: 'Sign-in works in the real app' }, 300); }, share(u) { send('toast', { title: 'Sharing works in the real app' }); },
    setClipboard(s) { try { navigator.clipboard.writeText(s).catch(() => {}); } catch (e) {} }, getClipboard: () => '', deviceName: () => 'Your phone', ghostIsolated: () => true, saveFile: () => '', isTester: () => false,
    factoryReset() { store.clear(); location.reload(); }, exitApp() {}, bootDone() {}
  };
  window.BinkxNative = new Proxy(N, { get: (t, k) => (k in t ? t[k].bind(t) : ['countActive', 'showPair', 'checkUpdate'].includes(k) ? undefined : typeof k === 'string' ? () => undefined : undefined) });
})();
