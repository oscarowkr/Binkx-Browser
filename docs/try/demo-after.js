/* lets the website drive the demo: window.demo('dark') and friends */
(() => {
  settings.fest = 'off';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const page = async (h) => { if (overlay) { closeAllOverlays(); await wait(350); } if (BinkxRemix.on) { BinkxRemix.back(); await wait(300); } const t = activeTab(); if (!t || !(t.url || '').includes(h)) { navigate('https://' + h + '/'); await wait(900); } };
  const sites = ['emberpizza.com', 'nightarcade.com', 'fernhouse.com', 'openwater.com']; let k = 0;
  const go = {
    async themes() { settings.theme = 'living'; saveSettings(); await page(sites[k++ % 4]); await wait(250); openSheet(); },
    async translate() { await page('reiseblatt.de'); BinkxTranslate.key(); },
    async remix() { await page('dailycrumb.com'); BinkxRemix.start(); },
    async tabs() { if (overlay) { closeAllOverlays(); await wait(350); } if (tabs.length < 4) { const a = activeId; for (const s of sites.slice(0, 4)) { const u = 'https://' + s + '/', t = createTab(u, { background: true }); startLoad(t, u); N.capture(t.id); } activate(a); await wait(350); } openSwitcher(); },
    async dark() { themeSwap(() => { settings.mode = isDark ? 'light' : 'dark'; saveSettings(); applyMode(); }); },
    async settings() { if (overlay) { closeAllOverlays(); await wait(350); } openPanel('settings'); },
    async ghost() { if (overlay) { closeAllOverlays(); await wait(350); } createTab(null, { ghost: true }); }
  };
  let busy = false;
  window.demo = async (a) => { if (busy || !go[a]) return false; busy = true; try { await go[a](); } catch (e) { console.warn(e); } busy = false; return true; };
  // tell the page around us it's ready
  setTimeout(() => { try { parent !== window && parent.postMessage({ binkxDemo: 'ready' }, location.origin); } catch (e) {} }, 1200);
})();
