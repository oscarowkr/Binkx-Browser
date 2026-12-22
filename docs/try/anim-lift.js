/* lifted out of the app by docs/try/build.py, do not edit */
window.binkxBoot = () => {
  const N = 48, TAU = Math.PI * 2;
  const SHAPES = [
    (a) => 1 + 0.09 * Math.cos(8 * a),                       // cookie
    (a) => 1 / Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) / 0.66) ** 2) * 0.92, // pill
    (a) => 1 + 0.13 * Math.cos(12 * a),                      // soft burst
    (a) => 1 + 0.1 * Math.cos(5 * a),                         // pentagon-ish
    (a) => 1 + 0.16 * Math.cos(4 * a),                        // clover
    () => 1                                                   // circle
  ];
  const COLS = ['#4285f4', '#ea4335', '#fbbc04', '#34a853', '#a142f4', '#4285f4'];
  const pts = (f, cx, cy, R, rot = 0) => Array.from({ length: N }, (_, i) => { const a = i / N * TAU; const r = f(a) * R; return [cx + r * Math.cos(a + rot), cy + r * Math.sin(a + rot)]; });
  const poly = (p, unit = '%') => p.map(([x, y]) => `${x.toFixed(2)}${unit} ${y.toFixed(2)}${unit}`).join(',');
  let el, shape, shapeIdx = 0, timer = 0, started = performance.now(), finished = false;
  const dark = matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  function start() {
    el = document.createElement('div');
    el.id = 'bootSplash';
    el.style.background = dark ? '#1b1c21' : '#eef1f8';
    el.innerHTML = '<i class="bs-shape"></i>';
    document.body.appendChild(el);
    shape = el.querySelector('.bs-shape');
    step();
    timer = setInterval(step, 620);
    if (window.BinkxNative) try { document.documentElement.classList.add('booting'); } catch (e) {}
  }
  function step() {
    const from = SHAPES[shapeIdx % SHAPES.length], to = SHAPES[(shapeIdx + 1) % SHAPES.length];
    shape.animate([{ clipPath: `polygon(${poly(pts(from, 50, 50, 44))})`, background: COLS[shapeIdx % COLS.length] },
      { clipPath: `polygon(${poly(pts(to, 50, 50, 44))})`, background: COLS[(shapeIdx + 1) % COLS.length] }],
      { duration: 560, easing: 'cubic-bezier(.34,1.45,.64,1)', fill: 'forwards' });
    shapeIdx++;
  }
  // called once Binkx has drawn itself underneath
  function done() {
    if (finished || !el) return; finished = true;
    const wait = Math.max(0, 700 - (performance.now() - started)); // never flash by too quickly
    setTimeout(async () => {
      clearInterval(timer);
      // 1. the spinning shape settles into a circle
      const fill = getComputedStyle(shape).backgroundColor;
      shape.getAnimations().forEach((x) => { if (!x.effect || !x.effect.getKeyframes().some((k) => k.transform)) x.cancel(); });
      await shape.animate([{ clipPath: `polygon(${poly(pts(SHAPES[shapeIdx % SHAPES.length], 50, 50, 44))})`, background: fill },
        { clipPath: `polygon(${poly(pts(() => 1, 50, 50, 44))})`, background: fill }], { duration: 220, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished.catch(() => {});
      // 2. hand the screen back to Binkx underneath (on Android this lets the real page show)
      try { window.binkxBootDone && window.binkxBootDone(); } catch (e) {}
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      // 3. the circle becomes a window: a see-through hole with the backdrop colour all around it, which grows to fill the screen
      const r = shape.getBoundingClientRect(), d = r.width * 0.88, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const win = document.createElement('i');
      win.className = 'bs-win';
      Object.assign(win.style, { left: cx - d / 2 + 'px', top: cy - d / 2 + 'px', width: d + 'px', height: d + 'px', boxShadow: `0 0 0 ${Math.hypot(innerWidth, innerHeight) * 2}px ${el.style.background}` });
      el.appendChild(win);
      el.style.background = 'transparent';
      shape.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.15)' }], { duration: 180, fill: 'forwards' });
      const big = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) * 2 / d + 0.5;
      const a = win.animate([{ transform: 'scale(.85)' }, { transform: 'scale(1)', offset: .22 }, { transform: `scale(${big})` }], { duration: 760, easing: 'cubic-bezier(.55,0,.15,1)', fill: 'forwards' });
      if (!window.BinkxNative) [...document.body.children].filter((c) => c !== el && !c.matches('script')).forEach((c) => {
        try { c.animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 820, easing: 'cubic-bezier(.2,0,0,1)' }); } catch (e) {}
      });
      a.onfinish = () => { el.remove(); document.documentElement.classList.remove('booting'); };
    }, wait);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  setTimeout(done, 6000); // safety net
  return { done };
};
const BinkxIntro = (() => {
  const N = 40, TAU = Math.PI * 2;
  const SH = [
    (a) => 1 + 0.09 * Math.cos(8 * a), (a) => 1 + 0.14 * Math.cos(4 * a), (a) => 1 + 0.12 * Math.cos(12 * a),
    (a) => 1 + 0.1 * Math.cos(5 * a), (a) => 1 / Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) / 0.7) ** 2) * 0.9, (a) => 1 + 0.07 * Math.cos(3 * a), () => 1];
  const COL = ['#4285f4', '#ea4335', '#fbbc04', '#34a853', '#a142f4', '#24c1e0'];
  const poly = (f) => `polygon(${Array.from({ length: N }, (_, i) => { const a = i / N * TAU, r = f(a) * 46; return `${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`; }).join(',')})`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const FINGER = () => `<svg class="bi-finger" viewBox="0 0 60 240"><rect x="4" y="4" width="52" height="236" rx="26" fill="var(--bi-bg)" stroke="#9aa0a6" stroke-width="4"/></svg>`;
  // drawn hands: colourful wavy outlines (filled with the backdrop so overlaps hide), lines gently "boil"
  const part = (d, { extra = '' } = {}) => `<path d="${d}" fill="var(--bi-bg)" stroke="url(#bxg)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>${extra}`;
  const crease = (d) => `<path d="${d}" fill="none" stroke="url(#bxg)" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>`;
  const nail = (d) => `<path d="${d}" fill="none" stroke="url(#bxg)" stroke-width="3.5" stroke-linejoin="round"/>`;
  const handDefs = (x2, y2) => `<defs><linearGradient id="bxg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x2}" y2="${y2}">
      <stop offset="0" stop-color="#4285f4"/><stop offset=".35" stop-color="#a142f4"/><stop offset=".6" stop-color="#ea4335"/><stop offset=".8" stop-color="#fbbc04"/><stop offset="1" stop-color="#34a853"/></linearGradient>
      <filter id="bxw" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="1"><animate attributeName="seed" values="1;4;7;10" dur=".5s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence>
      <feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;
  // pinch: simple hand from the right, just index on top + thumb underneath; drawn closed (tips ~6 apart at x≈112, y≈167)
  const PINCH_HAND = (armX = 900) => `<svg class="bi-hand-svg" viewBox="0 0 520 320" overflow="visible">${handDefs(420, 300)}<g filter="url(#bxw)">
    ${part(`M300 78 C360 62 450 58 ${armX} 66 L${armX} 290 C470 296 390 292 340 280 C300 268 284 236 288 196 C290 150 284 104 300 78 Z`)}
    <g class="bh-index">${part('M332 88 C260 94 180 106 128 118 C102 124 92 140 98 154 C104 166 116 166 130 163 C190 152 260 148 320 146 Z')}</g>
    <g class="bh-thumb">${part('M342 236 C290 214 220 186 150 172 C122 166 104 174 102 190 C100 206 114 212 134 214 C200 222 260 250 318 288 C342 300 362 280 342 236 Z')}</g>
  </g></svg>`;
  // pointing: simple fist from above, index straight down, tip at (102, 414)
  const POINT_HAND = () => `<svg class="bi-point-svg" viewBox="0 0 220 420" overflow="visible">${handDefs(220, 420)}<g filter="url(#bxw)">
    ${part('M34 -600 L186 -600 L188 130 C192 190 176 236 130 240 L84 240 C40 236 26 190 30 130 Z')}
    ${part('M66 196 C64 260 67 330 71 380 C73 404 89 415 103 415 C119 415 132 403 133 380 C135 330 133 260 129 196 Z')}
  </g></svg>`;
  async function play(host, { wordmark, button = 'Get started', dark = false, onButton, skipAll }) {
    const el = document.createElement('div');
    el.className = 'bi-stage' + (dark ? ' dark' : '');
    el.innerHTML = `<div class="bi-world"><h1 class="bi-hi">${typeof t === 'function' ? t('Hi there') : 'Hi there'}</h1><i class="bi-shape big"></i><i class="bi-shape small"></i></div>
      <div class="bi-fingers"></div><div class="bi-logo"><div class="wordmark">${wordmark}</div></div>
      <button class="bi-go">${button}</button><button class="bi-skip">${typeof t === 'function' ? t('Skip') : 'Skip'}</button>`;
    host.appendChild(el);
    const world = el.querySelector('.bi-world'), big = el.querySelector('.big'), small = el.querySelector('.small'), fingers = el.querySelector('.bi-fingers');
    const logo = el.querySelector('.bi-logo'), go = el.querySelector('.bi-go');
    [...logo.querySelector('.wordmark').children].forEach((c) => { if (!c.classList.contains('wm-letter')) c.remove(); });
    const letters = [...logo.querySelectorAll('.wm-letter')], iLetter = letters[1];
    letters.forEach((l) => { l.style.animation = 'none'; });
    let skipped = false;
    const finish = () => new Promise((res) => {
      go.classList.add('show');
      go.onclick = () => { el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 380, fill: 'forwards' }).onfinish = () => { el.remove(); res(); onButton && onButton(); }; };
    });
    el.querySelector('.bi-skip').onclick = () => {
      skipped = true; el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      if (skipAll) { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => { el.remove(); skipAll(); }; return; }
      world.style.opacity = '0'; small.style.opacity = '0'; fingers.innerHTML = ''; logo.classList.add('in'); letters.forEach((l) => { l.style.opacity = 1; l.style.clipPath = 'none'; });
      el.querySelector('.bi-skip').remove();
    };
    const morph = (node, i, d = 300) => node.animate([{}, { clipPath: poly(SH[i % SH.length]), background: COL[i % COL.length] }], { duration: d, easing: 'cubic-bezier(.34,1.5,.64,1)', fill: 'forwards' });
    big.style.clipPath = poly(SH[0]); big.style.background = COL[0];
    small.style.clipPath = poly(SH[1]); small.style.background = COL[1];
    letters.forEach((l) => (l.style.opacity = 0));
    const run = async () => {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      el.querySelector('.bi-hi').animate([{ opacity: 0, transform: 'translate(-50%, 14px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 600, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' });
      big.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 550, easing: 'cubic-bezier(.34,1.4,.64,1)' });
      await wait(300);
      // 1. three quick bounces; every hit, both change colour and shape
      for (let k = 0; k < 3 && !skipped; k++) {
        await small.animate([{ transform: 'translate(0,-120px)' }, { transform: 'translate(0,0)' }], { duration: 250, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).finished;
        if (skipped) return;
        morph(small, k + 2); morph(big, k + 1);
        big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06,.92)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
        if (k < 2) await small.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(0,-120px)' }], { duration: 250, easing: 'cubic-bezier(0,.55,.45,1)', fill: 'forwards' }).finished;
      }
      if (skipped) return;
      // 2. last hit: it flies off and the camera follows
      const sr = small.getBoundingClientRect(), dx = innerWidth / 2 - (sr.left + sr.width / 2), dy = innerHeight * 0.36 - (sr.top + sr.height / 2);
      small.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${innerWidth * 0.5}px, ${-innerHeight * 0.5}px) rotate(300deg)` }], { duration: 760, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
      big.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 200, fill: 'forwards' });
      el.querySelector('.bi-hi').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      await world.animate([{ transform: 'none' }, { transform: `translate(${dx - innerWidth * 0.5}px, ${dy + innerHeight * 0.5}px)` }], { duration: 760, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      { const q = small.getBoundingClientRect(); small.getAnimations().forEach((x) => { try { x.commitStyles(); } catch (e) {} x.cancel(); });
        el.appendChild(small); Object.assign(small.style, { left: q.left + 'px', top: q.top + 'px', transform: 'none', margin: 0 }); }
      // 3. it spins like a loader for a beat
      small.animate([{ rotate: '0deg' }, { rotate: '540deg' }], { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' });
      morph(small, 4, 260); await wait(260); morph(small, 5, 260); await wait(260);
      if (skipped) return;
      // 4. a hand comes in from the side and pinches it down to a little red dot (the size of the i's dot)
      const c0 = small.getBoundingClientRect(), cx = c0.left + c0.width / 2, cy = c0.top + c0.height / 2, R = c0.width / 2;
      const ir0 = iLetter.getBoundingClientRect(), dot = Math.max(10, ir0.width * 0.92), target = dot / c0.width;
      fingers.innerHTML = '<div class="bi-hand"></div>';
      const S = Math.max(.5, (R * 2 + 18) / 196);
      fingers.firstChild.innerHTML = PINCH_HAND(Math.max(900, (innerWidth - cx) / S + 200));
      const hand = fingers.querySelector('.bi-hand'), idx = hand.querySelector('.bh-index'), thb = hand.querySelector('.bh-thumb');
      // gap between the tips (svg units) = 6 + 435·sin(a) when the index tilts up and the thumb down by a
      Object.assign(hand.style, { top: cy - 167 * S + 'px', width: 520 * S + 'px', height: 320 * S + 'px' });
      Object.assign(idx.style, { transformBox: 'view-box', transformOrigin: '320px 112px' });
      Object.assign(thb.style, { transformBox: 'view-box', transformOrigin: '332px 262px' });
      const angFor = (gpx) => Math.asin(Math.min(.95, Math.max(0, (gpx / S - 6) / 435))) * 180 / Math.PI;
      const pose = (a, r = R) => { hand.style.left = cx - 104 * S - r * .8 + 'px'; idx.style.transform = `rotate(${a}deg)`; thb.style.transform = `rotate(${-a}deg)`; };
      const a0 = angFor(R * 2 + 14), a1 = angFor(dot);
      pose(a0);
      await hand.animate([{ transform: `translateX(${innerWidth}px)` }, { transform: 'translateX(-6px)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      small.animate([{}, { clipPath: poly(SH[6]), background: '#ea4335' }], { duration: 300, delay: 120, fill: 'forwards' });
      await new Promise((res) => { const t0 = performance.now(), D = 460;
        const step = (now) => { if (skipped) return res(); const k = Math.min(1, (now - t0) / D), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, a = a0 + (a1 - a0) * e;
          const g = (6 + 435 * Math.sin(a * Math.PI / 180)) * S; pose(a, Math.min(R, g / 2)); small.style.scale = k < 1 ? Math.min(1, (g - 2) / (R * 2)) : target;
          k < 1 ? requestAnimationFrame(step) : res(); };
        requestAnimationFrame(step); });
      small.animate([{ scale: `${target}` }, { scale: `${target * 1.2} ${target * .82}` }, { scale: `${target}` }], { duration: 260, easing: 'cubic-bezier(.34,1.6,.64,1)' });
      await wait(160);
      await hand.animate([{ transform: 'none' }, { transform: `translateX(${innerWidth}px)` }], { duration: 420, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      // 5. the logo is there waiting (i without its dot) and a finger flicks the dot from above
      logo.classList.add('in');
      iLetter.style.clipPath = 'inset(34% 0 0 0)';
      letters.forEach((l, i) => l.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 40, fill: 'forwards', easing: 'cubic-bezier(.2,0,0,1)' }));
      fingers.innerHTML = `<div class="bi-point">${POINT_HAND()}</div>`;
      const pt = fingers.querySelector('.bi-point'), P = S * .82;
      Object.assign(pt.style, { width: 220 * P + 'px', height: 420 * P + 'px', left: cx - 102 * P + 'px', top: '0px' });
      const tipY = cy - dot / 2 - 415 * P;
      await pt.animate([{ transform: `translateY(${-innerHeight}px)` }, { transform: `translateY(${tipY}px)` }], { duration: 420, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      pt.animate([{ transform: `translateY(${tipY}px)` }, { transform: `translateY(${tipY + 8}px)` }, { transform: `translateY(${-innerHeight}px)` }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      await wait(90);
      // 6. the dot drops onto the i and becomes its dot
      const s2 = small.getBoundingClientRect(), ir = iLetter.getBoundingClientRect();
      const tx = ir.left + ir.width / 2 - (s2.left + s2.width / 2), ty = ir.top + ir.width * 0.5 - (s2.top + s2.height / 2);
      await small.animate([{ translate: '0 0' }, { translate: `${tx}px ${ty}px` }], { duration: 380, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).finished;
      if (skipped) return;
      logo.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-50%) translateY(6px) scale(1.02,.97)' }, { transform: 'translate(-50%,-50%)' }], { duration: 380, easing: 'cubic-bezier(.34,1.6,.64,1)' });
      iLetter.style.clipPath = 'none';
      small.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      await wait(200);
    };
    await run().catch(() => {});
    return finish();
  }
  // full "what's new" page after an update
  function whatsNew(host, { name, notes, done }) { return BinkxUpdate.news({ name, notes, done }); }
  // after an update: play the intro, then "See what's new"
  function afterUpdate({ wordmark, onShow, onHide, onboarded, version }) {
    let seen = ''; try { seen = localStorage.getItem('bx-seen-version') || ''; } catch (e) {}
    const now = version || window.BINKX_RELEASE || ''; // every installed update counts, even with the same public name
    if (!now || seen === now) return false;
    try { localStorage.setItem('bx-seen-version', now); } catch (e) {}
    if (!seen && !onboarded) return false; // first ever launch: onboarding plays the intro instead
    onShow && onShow();
    const dark = matchMedia('(prefers-color-scheme: dark)').matches || document.documentElement.classList.contains('dark');
    play(document.body, { wordmark, dark, skipAll: () => onHide && onHide(), button: typeof t === 'function' ? t('See what’s new') : 'See what’s new' })
      .then(() => whatsNew(document.body, { name: window.BINKX_RELEASE || '', notes: window.BINKX_NOTES, done: onHide }));
    return true;
  }
  return { play, whatsNew, afterUpdate };
})();
const BXW_PATH = (() => { let d = 'M0 6'; const L = 22, A = 2.6; for (let x = 0; x <= 2400; x += L / 2) d += ` Q${x + L / 4} ${((x / (L / 2)) % 2 ? 6 + A * 2 : 6 - A * 2)} ${x + L / 2} 6`; return d; })();
function bxWaveInit(el) {
  if (!el || el._bxw) return;
  el._bxw = 1; el.classList.add('bxw');
  el.innerHTML = `<div class="bxw-on"><svg viewBox="0 0 2400 12" preserveAspectRatio="none"><path d="${BXW_PATH}"/></svg></div><div class="bxw-off"></div>`;
}
// p: 0..1 when the real progress is known; leave it out and the bar eases forward on its own
function bxWave(el, loading, p) {
  if (!el) return;
  bxWaveInit(el);
  const set = (v) => el.style.setProperty('--p', v);
  if (loading) {
    clearTimeout(el._t);
    if (!el._was) { el._v = 0.06; set(0.06); el.classList.remove('done'); el.classList.add('on'); }
    el._was = 1;
    if (p != null) { el._v = Math.max(el._v || 0.06, p); set(el._v); clearInterval(el._sim); el._sim = 0; }
    else if (!el._sim) el._sim = setInterval(() => { el._v += (0.9 - el._v) * 0.07; set(el._v); }, 250);
  } else if (el._was) {
    el._was = 0; clearInterval(el._sim); el._sim = 0; set(1); el.classList.add('done');
    el._t = setTimeout(() => { el.classList.remove('on', 'done'); set(0); el._v = 0; }, 650);
  }
}

const LOGO = window.BINKX_LOGO;
function wordmarkHtml(animate = true) {
  const H = 427;
  const parts = [{ f: 'b', w: 277, gap: 0, c: '#4285f4' }, { f: 'i', w: 97, gap: 5, c: '#ea4335' }, { f: 'n', w: 249, gap: 16, c: '#fbbc04' },
    { f: 'k', w: 251, gap: 23, c: '#4285f4' }, { f: 'x', w: 251, gap: 0, c: '#34a853' }];
  return parts.map((p, i) => `<span class="wm-letter" style="--w:${p.w / H};--g:${p.gap / H};--c:${p.c};-webkit-mask-image:url(${LOGO[p.f]});${animate ? `animation-delay:${i * 55}ms` : 'animation:none'}"></span>`).join('');
}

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
const SPRING = springEasing(0.74);

const MOTION = 1;
let lastPoint = [innerWidth / 2, 0];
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

window.BX_ICONS = `<symbol id="i-translate" viewBox="0 0 24 24"><path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></symbol><symbol id="i-spark" viewBox="0 0 24 24"><path d="M12 2c.5 4.6 2.6 7.3 7.2 8.6.6.2.6 1 0 1.2C14.6 13.1 12.5 15.8 12 22c-.5-6.2-2.6-8.9-7.2-10.2-.6-.2-.6-1 0-1.2C9.4 9.3 11.5 6.6 12 2z"/></symbol><symbol id="i-check" viewBox="0 0 24 24"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></symbol><symbol id="i-remix" viewBox="0 0 24 24"><path d="M7 14c-1.7 0-3 1.3-3 3 0 1.3-1.2 2-2 2 .9 1.2 2.5 2 4 2 2.2 0 4-1.8 4-4 0-1.7-1.3-3-3-3zM20.7 4.6l-1.3-1.3a1 1 0 0 0-1.400 0L9 12.3 11.8 15l8.900-9a1 1 0 0 0 0-1.400zM5.5 2l.9 2.6L9 5.5l-2.6.9L5.5 9l-.9-2.6L2 5.5l2.6-.9z"/></symbol><symbol id="i-info" viewBox="0 0 24 24"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></symbol><symbol id="i-back" viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></symbol><symbol id="i-forward" viewBox="0 0 24 24"><path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></symbol><symbol id="i-reload" viewBox="0 0 24 24"><path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></symbol><symbol id="i-close" viewBox="0 0 24 24"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></symbol><symbol id="i-add" viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></symbol><symbol id="i-star-outline" viewBox="0 0 24 24"><path d="M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z"/></symbol><symbol id="i-star" viewBox="0 0 24 24"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></symbol><symbol id="i-download" viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></symbol><symbol id="i-history" viewBox="0 0 24 24"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></symbol><symbol id="i-bookmarks" viewBox="0 0 24 24"><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/></symbol><symbol id="i-more" viewBox="0 0 24 24"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></symbol><symbol id="i-settings" viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></symbol><symbol id="i-search" viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></symbol><symbol id="i-lock" viewBox="0 0 24 24"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></symbol><symbol id="i-warn" viewBox="0 0 24 24"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></symbol><symbol id="i-min" viewBox="0 0 24 24"><path d="M5 11h14v2H5z"/></symbol><symbol id="i-max" viewBox="0 0 24 24"><path d="M18 4H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H6V6h12v12z"/></symbol><symbol id="i-restore" viewBox="0 0 24 24"><path d="M3 5H1v16c0 1.1.9 2 2 2h16v-2H3V5zm18-4H7c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V3c0-1.1-.9-2-2-2zm0 16H7V3h14v14z"/></symbol><symbol id="i-folder" viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></symbol><symbol id="i-delete" viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></symbol><symbol id="i-fullscreen" viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></symbol><symbol id="i-code" viewBox="0 0 24 24"><path d="M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/></symbol><symbol id="i-up" viewBox="0 0 24 24"><path d="M12 8l-6 6 1.41 1.41L12 10.83l4.59 4.58L18 14z"/></symbol><symbol id="i-down" viewBox="0 0 24 24"><path d="M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z"/></symbol><symbol id="i-undo" viewBox="0 0 24 24"><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></symbol><symbol id="i-globe" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></symbol><symbol id="i-home" viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></symbol><symbol id="i-edit" viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></symbol><symbol id="i-newtab" viewBox="0 0 24 24"><path d="M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V9h14v10zm-6-8h-2v3H8v2h3v3h2v-3h3v-2h-3z"/></symbol><symbol id="i-ghost" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 2.5c-4.4 0-7.5 3.3-7.5 7.7v10.4c0 .6.7.9 1.2.5l1.7-1.4 1.8 1.5c.4.3.9.3 1.3 0L12 19.7l1.5 1.5c.4.3.9.3 1.3 0l1.8-1.5 1.7 1.4c.5.4 1.2.1 1.2-.5V10.2c0-4.4-3.1-7.7-7.5-7.7zM9.2 12.2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5.6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></symbol><symbol id="i-person" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></symbol><symbol id="i-send" viewBox="0 0 24 24"><path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z"/></symbol><symbol id="i-laptop" viewBox="0 0 24 24"><path d="M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z"/></symbol><symbol id="i-phone" viewBox="0 0 24 24"><path d="M17 1.01 7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z"/></symbol><symbol id="i-copy" viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></symbol><symbol id="i-tabs" viewBox="0 0 24 24"><path d="M3 5h12v2H5v10H3V5zm4 4h14v10H7V9zm2 2v6h10v-6H9z"/></symbol><symbol id="i-share" viewBox="0 0 24 24"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 1 0-5.91.7L8.04 9.81A2.99 2.99 0 0 0 3 12a2.99 2.99 0 0 0 5.04 2.19l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.08z"/></symbol><symbol id="i-desktop" viewBox="0 0 24 24"><path d="M21 2H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h7v2H8v2h8v-2h-2v-2h7c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H3V4h18v12z"/></symbol>`;
