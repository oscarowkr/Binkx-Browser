/* Stands in for Windows so the real Binkx laptop UI can run inside the website's animation stage. Nothing is saved */
(() => {
  const mem = {}, shim = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; }, clear: () => { for (const k in mem) delete mem[k]; }, key: (i) => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; } };
  try { Object.defineProperty(window, 'localStorage', { value: shim, configurable: true }); } catch (e) {}
  const S = new URLSearchParams(location.search).get('s'), site = (n) => ({ name: n[1], url: 'https://' + n[0] + '/' });
  const dark = matchMedia('(prefers-color-scheme: dark)').matches , put = (k, v) => shim.setItem('bloom:' + k, JSON.stringify(v));
  put('onboarded', 99); put('shortcuts', DEMO.names().map(site)); put('history', DEMO.names().map((n, i) => ({ url: 'https://' + n[0] + '/', title: n[1], t: Date.now() - i * 6e4 })));
  put('settings', { mode: dark ? 'dark' : 'light', theme: 'living', fest: 'off', trKey: true, trLang: 'en', startup: 'newtab', countMe: false, tabsSide: S === 'side' ? 'side' : 'top', sideW: 190 });
  shim.setItem('bx-seen-version', window.BINKX_RELEASE || '');
  const words = ['bouncy castles', 'bouncy ball', 'bounce back', 'bounce house near me'];
  const api = { suggest: async (q) => words.filter((w) => w.startsWith(q.toLowerCase())), appInfo: async () => ({ version: '', isUpdate: false, blocked: 0 }), systemDark: async () => dark,
    httpPost: async (url, body) => { await new Promise((r) => setTimeout(r, 300)); const to = new URL(url).searchParams.get('tl') || 'en', q = new URLSearchParams(body).getAll('q').map((s) => DEMO.tr(s, to)); return JSON.stringify(/\/single\?/.test(url) ? [[[q[0]]]] : q); } };
  window.bloom = new Proxy(api, { get: (t, k) => (k in t ? t[k] : ['appVersion', 'ghTester', 'ghCheck', 'countActive'].includes(k) ? undefined : (...a) => (String(k).startsWith('on') ? undefined : Promise.resolve(null))) });
  /* a page inside a tab: the same made-up websites as the phone demo */
  const make = document.createElement.bind(document);
  document.createElement = (n, o) => {
    if (String(n).toLowerCase() !== 'webview') return make(n, o);
    const w = make('webview'), f = make('iframe'); let url = '', t = 0; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff;border-radius:inherit'; w.append(f);
    const fire = (k, d) => w.dispatchEvent(Object.assign(new Event(k), d));
    const load = (u) => { url = u; clearTimeout(t); t = setTimeout(() => { fire('did-start-loading'); f.onload = () => { const d = f.contentDocument; if (!d) return; const s = d.createElement('style'); s.textContent = '@media(min-width:600px){body{display:flex;flex-wrap:wrap;align-content:flex-start;padding:0 0 60px!important}header{flex:0 0 100%;padding:26px 34px 34px!important}.c{flex:1 1 150px;margin:18px 0 0 18px!important}.c:last-child{margin-right:18px!important}}'; if (d.querySelector('.c')) d.head.append(s);
      d.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a'); if (!a) return; e.preventDefault(); const h = a.getAttribute('href') || ''; if (/^https:/.test(h)) load(h); }); d.addEventListener('pointerdown', () => { fire('focus'); touched(); });
      fire('dom-ready'); fire('did-navigate', { url }); fire('page-title-updated', { title: d.title }); fire('page-favicon-updated', { favicons: [DEMO.icon(new URL(url).hostname)] }); setTimeout(() => fire('did-stop-loading'), 260); }; f.srcdoc = DEMO.page(u); }, 0); };
    Object.defineProperty(w, 'src', { set: load, get: () => url });
    const no = () => false, ok = () => Promise.resolve(); Object.assign(w, { loadURL: (u) => (load(u), Promise.resolve()), reload: () => load(url), stop() {}, getURL: () => url, getTitle: () => '', canGoBack: no, canGoForward: no, isLoading: no, insertCSS: ok, setZoomLevel() {}, setZoomFactor() {}, getZoomFactor: () => 1, getZoomLevel: () => 0, findInPage() {}, stopFindInPage() {}, setAudioMuted() {}, executeJavaScript: async (js) => (0, f.contentWindow.eval)(js) });
    return w;
  };
  /* the loop may never steal the keyboard from the website, so focus is only pretend until you click for real */
  let fake = null; const real = Object.getOwnPropertyDescriptor(Document.prototype, 'activeElement');
  Object.defineProperty(document, 'activeElement', { configurable: true, get: () => fake || real.get.call(document) });
  const F = HTMLElement.prototype.focus, Bl = HTMLElement.prototype.blur;
  HTMLElement.prototype.focus = function (o) { if (performance.now() - last < 1200 && last > 0) return F.call(this, o); if (this.id === 'urlInput') { fake = this; this.dispatchEvent(new Event('focus')); } };
  HTMLElement.prototype.blur = function () { if (fake === this) { fake = null; this.dispatchEvent(new Event('blur')); } else Bl.call(this); };
  if (S !== 'search') HTMLInputElement.prototype.select = function () {};
  let last = -1e9; const touched = () => { last = performance.now(); if (fake) { const x = fake; fake = null; x.dispatchEvent(new Event('blur')); } try { parent.postMessage({ binkxTouch: 1 }, location.origin); } catch (e) {} };
  document.addEventListener('pointerdown', (e) => { if (e.isTrusted) touched(); }, true);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), my = async () => { while (performance.now() - last < 12000 && last > 0) await wait(400); };
  const u = (h) => 'https://' + h + '/', all = ['emberpizza.com', 'nightarcade.com', 'fernhouse.com', 'openwater.com'];
  const scenes = {
    async search() {
      if (!activeTab().url) { loadIn(activeTab(), u(all[2])); await wait(1500); }
      const q = 'bounc'; const i = document.querySelector('#urlInput'); i.select = () => {}; i.focus(); await wait(700); i.value = '';
      for (const c of q) { await my(); if (!fake) return; i.value += c; i.dispatchEvent(new Event('input')); await wait(170); }
      await wait(900); for (let k = 0; k < 3; k++) { if (!fake) return; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); await wait(420); }
      await wait(500); i.value = ''; closeSuggestions(); await wait(500); i.blur(); await wait(1300);
    },
    async side() {
      if (tabs.length < 6) { goHome(); loadIn(activeTab(), u(all[0])); for (const h of [...all.slice(1), 'dailycrumb.com', 'reiseblatt.de']) createTab(u(h), { background: true }); await wait(1500); }
      toggleSideTabs(); await wait(1500); await my(); toggleSideTabs(); await wait(1300); await my();
      for (let k = 0; k < 2; k++) { activate(tabs[(tabs.indexOf(activeTab()) + 1) % tabs.length].id); await wait(1000); await my(); }
      moveTab(activeTab(), (tabs.indexOf(activeTab()) + 3) % tabs.length); await wait(1200);
    },
    async split() {
      if (tabs.length < 3) { loadIn(activeTab(), u(all[1])); createTab(u(all[2]), { background: true }); createTab(u(all[0]), { background: true }); await wait(1400); }
      const [a, b] = [tabs[0], tabs[1]]; setSplit(50); pairTabs(a, b); await wait(1700); await my(); if (!a.pair) return;
      const v = document.querySelector('#views'); document.querySelector('.split-ico.l').innerHTML = `<img src="${DEMO.icon(new URL(a.url).hostname)}" alt="">`; document.querySelector('.split-ico.r').innerHTML = `<img src="${DEMO.icon(new URL(b.url).hostname)}" alt="">`;
      const drag = async (from, to, ms) => { v.classList.add('resizing'); await wait(180); const t0 = performance.now(); await new Promise((r) => { const f = () => { const k = Math.min(1, (performance.now() - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; setSplit(from + (to - from) * e, true); k < 1 ? requestAnimationFrame(f) : r(); }; f(); }); setSplit(to); await wait(160); v.classList.remove('resizing'); };
      await drag(50, 68, 900); await wait(900); await my(); await drag(68, 36, 1200); await wait(900); await my(); await drag(36, 50, 800); await wait(700); unpairTab(a, true); await wait(1500);
    },
    async translate() {
      if (!activeTab().url) { loadIn(activeTab(), u('reiseblatt.de')); await wait(1300); }
      for (const l of ['en', 'es', 'fr', 'de']) { await my(); BinkxTranslate.open(); await wait(1100); const b = document.querySelector(`.bxt-lang[data-l="${l}"]`); if (b) { document.querySelectorAll('.bxt-lang').forEach((x) => x.classList.toggle('sel', x === b)); await wait(380); b.click(); } await wait(5600); }
    },
    async living() {
      if (tabs.length < 4) { loadIn(activeTab(), u(all[0])); for (const h of all.slice(1)) createTab(u(h), { background: true }); await wait(1500); for (const t of tabs) { BinkxLiving.sample(t); await wait(60); } await wait(400); }
      activate(tabs[(tabs.indexOf(activeTab()) + 1) % tabs.length].id); await wait(1700);
    }
  };
  addEventListener('load', async () => {
    const css = document.createElement('style'); css.textContent = 'html,body{background:var(--surface)}#bootSplash,.bx-setup,.pre-lock,.bi-stage,#notifs,.toast,#statusBubble,#bootErr{display:none!important}.brand{cursor:default}'; document.head.append(css);
    await wait(400); setTimeout(() => document.documentElement.classList.add('melt'), 1800); if (document.querySelector('#claudeBtn span')) try { applyLook(); } catch (e) {}
    for (;;) { await my(); try { await scenes[S](); } catch (e) { console.warn(S, e); await wait(1200); } }
  });
})();
