const motionOn = () => false; // suggestions update instantly — animating them while you type fast looked blurry
/* keyed list update: kept rows glide to their new spot, new rows fade/slide in, gone rows fade out.
   Quick + smooth (no bounce) so fast typing never looks jumpy. */
function reconcileList(box, items, keyOf, build, update, opts = {}) {
  const OUT = 120, IN = 190, MOVE = 220, EASE_OUT = 'cubic-bezier(.2,0,0,1)';
  const old = new Map([...box.children].filter((c) => c.dataset.key && !c.classList.contains('leaving')).map((c) => [c.dataset.key, c]));
  const first = new Map();
  if (motionOn()) old.forEach((el, k) => first.set(k, el.getBoundingClientRect()));
  const keep = new Set(items.map(keyOf));
  // leaving rows: lift out of the flow at their old spot and fade away
  const boxR = box.getBoundingClientRect();
  old.forEach((el, k) => {
    if (keep.has(k)) return;
    if (!motionOn()) { el.remove(); return; }
    const r = first.get(k);
    el.classList.add('leaving');
    Object.assign(el.style, { position: 'absolute', left: r.left - boxR.left + box.scrollLeft + 'px', top: r.top - boxR.top + box.scrollTop + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, pointerEvents: 'none' });
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: dur(OUT), easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove();
  });
  let fresh = 0;
  const reverse = !!opts.reverse; // column-reverse lists: item 0 sits nearest the field
  items.forEach((it, i) => {
    const k = keyOf(it);
    let el = old.get(k);
    if (!el) { el = build(it, i); el.dataset.key = k; el._new = true; }
    update && update(el, it, i);
    const at = box.children[i];
    if (at !== el) box.insertBefore(el, at || null);
  });
  [...box.querySelectorAll('.leaving')].forEach((el) => box.appendChild(el));
  if (!motionOn()) return;
  items.forEach((it) => {
    const k = keyOf(it); const el = box.querySelector(`[data-key="${CSS.escape(k)}"]`);
    if (!el) return;
    if (el._new) {
      el._new = false;
      el.animate([{ opacity: 0, transform: `translateY(${reverse ? 6 : -4}px) scale(.985)` }, { opacity: 1, transform: 'none' }],
        { duration: dur(IN), delay: dur(Math.min(fresh++, 6) * 18), easing: EASE_OUT, fill: 'backwards' });
    } else {
      const a = first.get(k), b = el.getBoundingClientRect();
      const dy = a.top - b.top;
      if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: dur(MOVE), easing: EASE_OUT });
    }
  });
}
