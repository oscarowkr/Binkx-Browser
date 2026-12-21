/* Binkx updates — shared by Windows + Android.
   One compact card design for both the "update to keep browsing" gate and the "what's new" page after an update. */
const BinkxUpdate = (() => {
  let el = null, info = null, opts = {};
  const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TINTS = ['#e8f0fe', '#fce8e6', '#fef7e0', '#e6f4ea', '#f3e8fd', '#e4f7fb'];
  // one line per item: leading emoji goes in a little tile, text is cut at the first sentence break
  function rows(list) {
    return (list || []).map((l) => String(l).replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim()).filter(Boolean).map((l, i) => {
      const m = l.match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}\u200d\ufe0f\u20e3\p{M}]*)\s*(.*)$/u);
      const ic = m ? m[1] : '✨', txt = (m ? m[2] : l).split(/[.:]\s/)[0].replace(/[.:]$/, '');
      const tog = /translat/i.test(txt) && window.bxTrToggle ? `<button class="ux-sw ${bxTrToggle.get() ? 'on' : ''}" role="switch" aria-label="Turn on translation"></button>` : '';
      return `<li style="--tint:${TINTS[i % TINTS.length]}"><span class="ux-ic">${h(ic)}</span><span class="ux-t">${h(txt)}</span>${tog}</li>`;
    }).join('');
  }
  const bullets = (body) => String(body || '').split('\n').map((l) => l.trim()).filter((l) => /^[-*•] /.test(l));
  function card({ chip, title, sub, notes, button, skip, cls }) {
    const s = document.createElement('section');
    s.className = 'ux-gate ' + (cls || '');
    s.innerHTML = `<div class="ug-glow"><i></i><i></i><i></i></div>
      <div class="ux-card">
        ${skip ? `<button class="ux-skip">${h(skip)}</button>` : ''}
        <div class="ux-head"><div class="ug-logo">${opts.wordmark ? opts.wordmark() : 'Binkx'}</div>
          ${chip ? `<span class="ux-chip">${h(chip)}</span>` : ''}
          <h1 class="ux-title">${h(title)}</h1>${sub ? `<p class="ux-sub">${h(sub)}</p>` : ''}</div>
        <ul class="ux-list">${rows(notes)}</ul>
        <div class="ux-foot"><button class="ug-btn"><span class="ug-fill"></span><span class="ug-label">${h(button)}</span></button><p class="ug-hint"></p></div>
      </div>`;
    document.body.appendChild(s);
    const c = s.querySelector('.ux-card');
    s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    c.animate([{ transform: 'translateY(40px) scale(.94)', opacity: 0 }, { transform: 'translateY(-4px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }],
      { duration: 620, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards', delay: 60 });
    s.querySelectorAll('.ux-list li').forEach((li, n) => li.animate([{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 420, delay: 220 + Math.min(n, 10) * 40, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' }));
    s.querySelectorAll('.ux-sw').forEach((b) => b.onclick = () => { const v = !b.classList.contains('on'); b.classList.toggle('on', v); window.bxTrToggle && bxTrToggle.set(v); });
    const list = s.querySelector('.ux-list'), fade = () => { list.classList.toggle('more-up', list.scrollTop > 4); list.classList.toggle('more-down', list.scrollTop + list.clientHeight < list.scrollHeight - 4); };
    list.addEventListener('scroll', fade, { passive: true }); requestAnimationFrame(fade);
    return s;
  }
  function close(s, then) {
    const c = s.querySelector('.ux-card');
    c.animate([{ transform: 'none' }, { transform: 'translateY(-4px)', offset: .25 }, { transform: 'translateY(30px) scale(.95)', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' }).onfinish = () => { s.remove(); then && then(); };
  }
  function show(i) {
    info = i;
    const cur = window.BINKX_RELEASE || i.current || '', next = i.name || i.version || '';
    if (!el) {
      el = card({ chip: cur && cur !== next ? `${cur}  →  ${next}` : next, title: 'Time for a glow-up ✨', sub: 'Takes a few seconds · keeps your tabs and settings', notes: bullets(i.notes), button: 'Update now', cls: 'update-gate' });
      el.querySelector('.ug-btn').addEventListener('click', () => { if (!info || el.classList.contains('busy')) return; opts.install && opts.install(info); });
    }
    el.querySelector('.ug-hint').textContent = opts.hint || '';
    setState({ state: 'idle' });
  }
  function news({ name, notes, done }) {
    const tt = (x) => (typeof t === 'function' ? t(x) : x);
    const s = card({ chip: name, title: tt('What’s new') + ' 🎉', sub: tt('Here’s what landed in this update'), notes, button: tt('Let’s go'), skip: tt('Skip'), cls: 'ux-news' });
    const fin = () => close(s, done);
    s.querySelector('.ug-btn').onclick = fin; s.querySelector('.ux-skip').onclick = fin;
    return s;
  }
  function setState(d) {
    if (!el) return;
    const label = el.querySelector('.ug-label'), fill = el.querySelector('.ug-fill'), hint = el.querySelector('.ug-hint');
    el.classList.toggle('busy', d.state === 'downloading' || d.state === 'installing');
    fill.style.transform = `scaleX(${d.state === 'downloading' ? (d.p || 0) / 100 : d.state === 'installing' ? 1 : 0})`;
    switch (d.state) {
      case 'downloading': label.textContent = `Downloading… ${d.p || 0}%`; break;
      case 'installing': label.textContent = opts.installingText || 'Installing…'; break;
      case 'permission': label.textContent = 'Update now'; hint.textContent = 'Android will ask to let Binkx install updates. Flip the switch on, then come back here and it carries on by itself.'; break;
      case 'needsPermission': label.textContent = 'Allow & update'; hint.textContent = 'Binkx needs “Allow from this source” switched on to install its own updates (one time only).'; break;
      case 'failed': label.textContent = 'Try again'; hint.innerHTML = `That didn't work (${h(d.error || 'no connection')}). <a href="#" class="ug-manual">Download it manually</a>`;
        hint.querySelector('.ug-manual').onclick = (e) => { e.preventDefault(); opts.manual && opts.manual(info); }; break;
      default: label.textContent = 'Update now';
    }
  }
  return { init(o) { opts = o || {}; }, show, news, state: setState, get showing() { return !!(el && el.isConnected); } };
})();
