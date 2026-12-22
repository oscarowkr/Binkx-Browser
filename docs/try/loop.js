/* plays the real app's best moves on repeat for the website. Touch it and it stops and lets you have a go */
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let want = 'all', touched = -1e9, run = 0;
  const free = () => performance.now() - touched > 9000, shut = async () => { if (overlay) { closeAllOverlays(); await wait(800); } };
  const go = {
    async menu() { await demo('themes'); await wait(1500); await shut(); await wait(500); },
    async tabs() { await demo('tabs'); await wait(1500); if (overlay === 'switcher') { const o = tabs.filter((t) => t.url && t.id !== activeId); await closeSwitcher(o[Math.floor(Math.random() * o.length)] || activeTab()); } await wait(900); },
    async dark() { await shut(); const h = tabs.find((t) => !t.url); if (h) { if (h.id !== activeId) activate(h.id); } else createTab(); await wait(700); for (let i = 0; i < 2; i++) { lastPoint = [innerWidth * (.2 + Math.random() * .6), innerHeight * (.25 + Math.random() * .5)]; await demo('dark'); await wait(1700); } },
    async settings() { await demo('settings'); await wait(1500); await shut(); await wait(500); }
  };
  document.addEventListener('pointerdown', (e) => { if (e.isTrusted) touched = performance.now(); }, true);
  window.loopPick = (n) => { want = n; touched = -1e9; };
  (async () => { await wait(1300); const all = Object.keys(go); for (;;) { if (!free()) { await wait(400); continue; } const n = want === 'all' ? all[run++ % all.length] : want; try { parent.postMessage({ binkxLoop: n }, location.origin); } catch (e) {} try { await go[n](); } catch (e) { console.warn(e); await wait(600); } } })();
})();
