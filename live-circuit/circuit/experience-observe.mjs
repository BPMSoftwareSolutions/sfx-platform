// What a person sees of the experience page's stage, for a browser check of either app, and what the kept export says
// they should see at the same moment.
//   observeExperience(svg) → { at, paused, animations, values }: the stage's clock and whether it is paused; each of
//     its animations (the schedule it plays, values and keyTimes, its calcMode, and what its element shows now: its
//     visibility, or its class); and the text each value's panel shows, in the stage's order. Self-contained, so a
//     check can hand it to the page with the stage's svg (Playwright's evaluate), as console-observe.mjs is.
//   schedulesOf(playback) → every schedule the playback names (an appearance, a light, a ring's fill, the clock's hand)
//   due(schedule, fraction) → what a discrete schedule shows at that fraction of its clock
//   textOf(value) → the text a value's panel says: a value as the page says it (experience-values.js said), or the
//     words of what it draws (a chart's words and tips, a document's runs), with no white space
export function observeExperience(svg) {
  const plain = s => String(s ?? '').replace(/\s+/g, '');
  const animations = [...svg.querySelectorAll('animate')].filter(a => !a.closest('.cx-ch')).map(a => {
    const el = a.parentElement, name = a.getAttribute('attributeName');
    return { name, values: a.getAttribute('values'), keyTimes: a.getAttribute('keyTimes'), calcMode: a.getAttribute('calcMode'),
      now: name === 'visibility' ? getComputedStyle(el).visibility : name === 'class' ? el.className.animVal : null };
  });
  const values = [...svg.querySelectorAll('.cx-values > .cx-value')].map(g => {
    const v = g.querySelector('.cx-val-v');
    return { none: v?.classList.contains('cx-val-none') ?? true, text: plain(v?.textContent) };
  });
  return { at: svg.getCurrentTime(), paused: svg.animationsPaused(), animations, values };
}

const SCHEDULE = s => s && typeof s === 'object' && typeof s.values === 'string' && typeof s.keyTimes === 'string';
export function schedulesOf(playback) {
  const out = [];
  (function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (SCHEDULE(o)) return out.push({ values: o.values, keyTimes: o.keyTimes });
    Object.values(o).forEach(walk);
  })(playback);
  return out;
}

export function due({ values, keyTimes }, fraction) {
  const v = values.split(';'), k = keyTimes.split(';').map(Number);
  let i = 0;
  for (let j = 0; j < k.length; j++) if (k[j] <= fraction) i = j;
  return v[i];
}

export function textOf(value, said) {
  if (value == null || typeof value !== 'object') return String(said(value)).replace(/\s+/g, '');
  const words = [];
  (function walk(o, key) {
    if (Array.isArray(o)) return o.forEach(x => walk(x, key));
    if (o && typeof o === 'object') return Object.entries(o).forEach(([k, v]) => walk(v, k));
    if ((key === 'text' || key === 't') && typeof o === 'string') words.push(o);
  })(value);
  return words.join('').replace(/\s+/g, '');
}
