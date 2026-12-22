/* Slow motion for the website: one clock for every animation, timer and frame in this page. speed(1) normal, speed(.2) slow, speed(0) paused */
(() => {
  const real = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), clr = clearTimeout.bind(window);
  let rate = 1, v = real(), last = v, id = 1e7; const q = new Map();
  const now = () => { const n = real(); v += (n - last) * rate; last = n; return v; };
  performance.now = now;
  window.requestAnimationFrame = (f) => raf(() => f(now()));
  const add = (fn, ms, args, every) => { q.set(++id, { fn, at: now() + Math.max(0, +ms || 0), args, every }); return id; };
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, a, 0);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, a, Math.max(10, +ms || 10));
  window.clearTimeout = window.clearInterval = (i) => { if (!q.delete(i)) clr(i); };
  const tick = () => {
    raf(tick); const t = now();
    if (rate) for (const [i, x] of [...q]) if (x.at <= t && q.has(i)) { if (x.every) x.at = t + x.every; else q.delete(i); try { typeof x.fn === 'function' && x.fn(...x.args); } catch (e) { console.warn(e); } }
    for (const a of document.getAnimations()) if (a.playbackRate !== rate) a.playbackRate = rate;
  };
  raf(tick);
  window.speed = (r) => { now(); rate = r; };
})();
