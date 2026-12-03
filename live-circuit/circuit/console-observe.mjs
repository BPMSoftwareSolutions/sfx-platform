// What a person sees of the open run on the circuit shown, for a browser check of either app: where
// the run clock placed the dot, whether the dot and the route behind it are drawn, and each light's
// class at that moment, named by the component its part opens (at-n, as the circuit's links say it).
// A light is paired with its part by shape: the circuit block draws both from the same hit.
// Self-contained, so a check can hand it to the page with the circuit's svg (Playwright's evaluate).
export function observeCircuit(svg) {
  const shape = n => [n.tagName, ...['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'points'].map(a => n.getAttribute(a) ?? '')].join('|');
  const parts = new Map();
  for (const s of svg.querySelectorAll('a.cm-hit[href] .cm-hit-shape')) {
    const q = new URLSearchParams(s.closest('a').getAttribute('href').replace(/^[^?]*\?/, ''));
    if (q.has('at') && !parts.has(shape(s))) parts.set(shape(s), q.get('at') + '-' + (q.get('n') || 1));
  }
  const lights = [...svg.querySelectorAll('.cm-lights .cm-lt')].map(l => {
    const style = getComputedStyle(l);
    return { component: parts.get(shape(l)) ?? null, state: /\bcm-lt-([a-z]+)\b/.exec(l.className.animVal)?.[1] ?? 'idle',
      stroked: style.stroke !== 'none' && Number.parseFloat(style.strokeWidth) > 0, glow: style.filter !== 'none' };
  });
  return { placed: svg.dataset.placed ?? null, paused: svg.animationsPaused(), at: svg.getCurrentTime(),
    dot: svg.querySelector('circle.cm-dot') !== null, route: svg.querySelector('path.cm-run-trail')?.getAttribute('d') ?? null, lights };
}
