// Render the console's wide blueprint as a selectable SEJ drawing. A part's
// name opens its source. A wire identifies physical occurrences on the page.
import { KERNEL_MARKS } from './kernels.js';
import { esc as escapeText } from './draw.js';

export function wideChipSvg({ drawing: d, parts, observation }, { mini, outcome, sel, related, lights, cursor, navigate, prefix = 'part:', esc = escapeText } = {}) {
  const shape = s => {
    const attrs = `class="${esc(s.class)}"`;
    if (s.points) return `<polygon ${attrs} points="${s.points}"/>`;
    if (s.r != null) return `<circle ${attrs} cx="${s.cx}" cy="${s.cy}" r="${s.r}"/>`;
    return `<rect ${attrs} x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.rx}"/>`;
  };
  const word = w => `<text x="${w.x}" y="${w.y}" class="${esc(w.class)}" font-size="${w.size}"${navigate ? target(w.section, w.text) : ''}>${esc(w.text === observation.idle && outcome ? outcome : w.text)}</text>`;
  const glyph = g => `<use href="#i-${esc(g.name)}" x="${g.x}" y="${g.y}" width="${g.size}" height="${g.size}" class="${esc(g.class)}"/>`;
  const mark = m => KERNEL_MARKS[m.asset] ? `<image href="${esc(KERNEL_MARKS[m.asset])}" x="${m.x}" y="${m.y}" width="${m.size}" height="${m.size}"/>` : '';

  // A fixture in the Given is lit by what it reached (held or caught) and marked where it drives the run lit on the circuit.
  const state = (t, kind) => t === sel ? ' is-sel' : related?.has(t) ? ' is-rel' : lights?.has(t) ? ` is-lit${kind === 'fixture' || kind === 'fixtures' ? ` ${lights.get(t)}` : ''}` : '';
  const target = (t, label) => mini || !t ? '' : ` data-t="${esc(prefix + t)}" tabindex="0" role="button" aria-label="${esc(label)}"`;
  // Follow the wire between the actual parts, including the return trip.
  const at = (cursor || navigate) && new Map(parts.map(p => [p.node.id, p.t]));
  const flow = w => {
    if (!at || !w.from || !cursor?.from) return '';
    const from = cursor.from === 'event' ? 'given' : cursor.from;
    if (at.get(w.from) === from && at.get(w.to) === cursor.t) return ' is-flowing';
    if (at.get(w.to) === from && at.get(w.from) === cursor.t) return ' is-flowing is-reversed';
    return '';
  };
  const wires = d.wires.map(w => {
    // A wire is a pointer shortcut to its destination, already in the tab order.
    const to = navigate && !mini && at.get(w.to);
    return `<path class="${esc(w.class)}${flow(w)}" d="${w.d}"${w.from ? ` data-from="${esc(w.from)}" data-to="${esc(w.to)}"` : ''}${to ? ` data-t="${esc(prefix + to)}"` : ''}/>`;
  });
  const active = cursor && parts.find(p => p.t === cursor.t)?.node;
  const nodes = parts.map(({ node: n, t, kind, key, through }) => {
    const binding = kind === 'provider' ? ` data-sej-provider="${esc(key)}" data-through="${esc(through)}"`
      : kind === 'kernel' ? ` data-sej-kernel="${esc(key)}"` : '';
    const current = active === n;
    return `<g class="${esc(n.class)}${state(t, kind)}" data-sej-part="${esc(n.id)}"${current ? ' aria-current="step"' : ''}${binding}${target(t, n.label)}><title>${esc(n.label)}</title>`
      + n.shapes.map(shape).join('') + n.glyphs.map(glyph).join('') + n.marks.map(mark).join('') + n.words.map(word).join('') + '</g>';
  });
  const frames = d.frames.map(f => f.class.includes('cm-f-observation')
    ? `<g class="cm-n${state('observe')}"${target('observe', observation.label)}>${shape(f)}</g>` : shape(f));
  const markers = [...new Set(d.wires.flatMap(w => w.class.match(/cm-k-[\w-]+/g) ?? []))].map(k =>
    `<marker id="cm-a-${k.slice(5)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="cm-head ${k}" d="M0 0L10 5L0 10Z"/></marker>`);
  return `<svg class="sr-blueprint" width="${d.width}" height="${d.height}" viewBox="${d.box}" xmlns="http://www.w3.org/2000/svg">${mini ? '' : `<defs>${markers.join('')}</defs>`}${frames.join('')}<g class="cm-wires">${wires.join('')}</g>${d.words.map(word).join('')}${nodes.join('')}</svg>`;
}
