/* Binkx updates — shared by Windows + Android.
   A newer release found at launch shows a full-screen "update to keep browsing" gate with one big button.
   (The app adapters decide when to check; this file just draws the gate.) */
const BinkxUpdate = (() => {
  let el = null, info = null, opts = {};
  const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function notesHtml(body) {
    const lines = String(body || '').split('\n').map((l) => l.trim()).filter((l) => /^[-*•] /.test(l)).slice(0, 30);
    return lines.map((l) => `<li>${h(l.replace(/^[-*•] /, '').replace(/\*\*/g, ''))}</li>`).join('');
  }
  function build() {
    if (el) return;
    el = document.createElement('section');
    el.className = 'update-gate';
    el.hidden = true;
    el.innerHTML = `<div class="ug-glow"><i></i><i></i><i></i></div>
      <div class="ug-card">
        <div class="ug-logo"></div>
        <div class="ug-chip"></div>
        <h1 class="ug-title">Time for a glow-up ✨</h1>
        <p class="ug-text"></p>
        <ul class="ug-notes"></ul>
        <button class="ug-btn"><span class="ug-fill"></span><span class="ug-label">Update now</span></button>
        <p class="ug-hint"></p>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('.ug-btn').addEventListener('click', () => {
      if (!info || el.classList.contains('busy')) return;
      opts.install && opts.install(info);
    });
  }
  function show(i) {
    build();
    info = i;
    el.querySelector('.ug-logo').innerHTML = opts.wordmark ? opts.wordmark() : 'Binkx';
    el.querySelector('.ug-chip').textContent = `${window.BINKX_RELEASE || i.current || '?'}  →  ${i.name || i.version}`;
    el.querySelector('.ug-text').textContent = `${i.name || 'Binkx ' + i.version} is out. Update to keep browsing — it only takes a few seconds and keeps all your tabs, bookmarks and settings.`;
    el.querySelector('.ug-notes').innerHTML = notesHtml(i.notes);
    el.querySelector('.ug-hint').textContent = opts.hint || '';
    setState({ state: 'idle' });
    if (!el.hidden) return;
    el.hidden = false;
    const card = el.querySelector('.ug-card');
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    card.animate([{ transform: 'translateY(40px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 620, easing: 'cubic-bezier(.34,1.3,.64,1)', fill: 'backwards', delay: 80 });
    [...card.children].forEach((c, n) => c.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 460, delay: 160 + n * 45, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' }));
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
  return { init(o) { opts = o || {}; }, show, state: setState, get showing() { return !!(el && !el.hidden); } };
})();
