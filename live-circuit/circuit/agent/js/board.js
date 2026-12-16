// @ts-check
/**
 * A verification board: what a source is held to, on its own circuit, whole in one view. Its fixtures stand above the circuit, each a press
 * that runs it there; the circuit is the shared engine's drawing, lit by the run of the fixture shown; and every tie (js/ties.js) is numbered
 * on the two parts it ends on and listed beside the circuit, expected beside observed. The tie pressed opens in the band above the circuit,
 * each end over its part and the verdict between them. Pure: a board in, markup out. It holds no word, and it draws no circuit of its own.
 *
 *   runLights(src, doc, run, at)   the circuit's parts lit by a run, up to a step
 *   boardHtml(M, o)                the board
 *   tiedCircuit(M, o) · fixtureStrip(M, o) · tieout(M, o) · tieStyle(M)   its parts, for a page that lays them out itself (the IDE)
 *
 * M: { q, id, src, doc, lay, runs, n, run, ties, kernel }: the board's key (its fixtures are fx:<q>:<n>), its source with its circuit, its
 * fixtures' runs (each its label, the outcome it declares and the one it reaches; ran, where every one ran together), the one shown with its
 * run, its ties and its kernel's word. A circuit worked on itself (press, the IDE's) keeps every part a press that opens its SEJ, the part
 * open (sel) lit with what it touches, what changed and what was found ringed (marks), and no band until a tie is pressed.
 * o: { W, words, width, tie, at, draw, ui, tone, glyph, acts, idle, beside, grid }: the board's own words, the words every board says (board,
 * compare), the width of circuit its band is drawn for, the tie pressed, the step a run stands at as it plays, the engine's drawing, the
 * view's parts, and what the view adds to it.
 */

/** A circuit's parts lit by one of its runs up to a step, as the live circuit lights them. @param {any} src @param {any} doc @param {any} run @param {number} at */
export function runLights(src, doc, run, at) {
  const m = new Map();
  m.set('given', 'lt-in');
  for (const f of Object.keys(run.given ?? {})) m.set(`field:${f}`, 'lt-in-field');
  run.steps.forEach((/** @type {any} */ st, /** @type {number} */ i) => {
    if (i > at || st.skipped) return;
    const op = doc.operations.find((/** @type {any} */ o) => o.name === st.name), here = i === at && at < src.steps.length - 1, cls = run.caught?.step === st.name ? 'lt-fail' : here ? 'lt-current' : 'lt-ok';
    if (op?.kind === 'invocation') {
      m.set(`operation:${op.request}`, 'lt-ok');
      m.set(`provider:${op.provider}`, here ? 'lt-via' : cls);
      if (st.resolution?.kernel) m.set(`kernel:${st.resolution.kernel}`, here ? 'lt-busy' : 'lt-ok');
    }
    m.set(`operation:${st.name}`, cls);
  });
  if (at >= src.steps.length - 1 && run.outcome) {
    const ok = src.outcomes.find((/** @type {any} */ x) => x.id === run.outcome)?.classification === 'success', cls = ok ? 'lt-out-ok' : 'lt-out-fail';
    m.set('then', cls); m.set(`variant:${run.outcome}`, cls); m.set('event', ok ? 'lt-ok' : 'lt-fail');
  } else m.set('event', 'lt-busy');
  return m;
}

/** A value inline, as JSON reads with a space after each colon and comma. @param {any} v @returns {string} */
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : JSON.stringify(v));
/** A value whole. @param {any} v @returns {string} */
const full = (v) => (typeof v === 'string' ? v : inline(v));
/** The lines a value takes in a callout of this many characters: a word too long for a line starts on one of its own, as the page wraps it. @param {any} v */
function linesIn(v, width = 54) {
  let n = 1, at = 0;
  for (const w of full(v).split(' ')) {
    if (at && at + 1 + w.length > width) { n += 1; at = 0; } else if (at) at += 1;
    at += w.length;
    while (at > width) { n += 1; at -= width; }
  }
  return n;
}
/** A value as a row shows it: a digest by its first digits. @param {any} v */
const shown = (v) => (typeof v === 'string' && /^sha256:[0-9a-f]{64}$/.test(v) ? `${v.slice(7, 19)}…` : full(v));

/** Each tie reached lights its two ends when it is pointed at, and lights when an end is, by rules written from the ties. @param {any} M */
export function tieStyle(M) {
  const b = `.fk-board.fk-b-${M.q}`;
  const lit = 'outline:2px solid var(--gold);outline-offset:1px;background-color:color-mix(in srgb,var(--gold) 14%,transparent)', glow = 'filter:drop-shadow(0 0 3px var(--gold)) drop-shadow(0 0 6px var(--gold))';
  return `<style>${M.ties.filter((/** @type {any} */ t) => t.reached).map((/** @type {any} */ t) => {
    const ends = t.ends.map((/** @type {string} */ e) => `[data-tie~="${e}"]`).join(','), over = `:has([data-t="tie:${t.id}"]:is(:hover,.is-hover,:focus-visible))`;
    return `${b}.pin-${t.id} :is(${ends}){${lit}}${b}.pin-${t.id} svg :is(${ends}){${glow}}`
      + `${b}${over} :is(${ends}){${lit}}${b}${over} svg :is(${ends}){${glow}}`
      + `${b}:has(${t.ends.map((/** @type {string} */ e) => `[data-tie~="${e}"]:is(:hover,.is-hover)`).join(',')}) [data-t="tie:${t.id}"]{outline:2px solid var(--gold);outline-offset:-2px}`;
  }).join('')}</style>`;
}

/**
 * The circuit, lit by the run, every part a tie ends on carrying the tie's number, the tie pressed open in the band above it. Nothing on it is
 * pressed but the ties: the circuit under the board is the one that opens a part's SEJ. The band, its callouts and the numbers are drawn for a
 * circuit of the look's width, and a wider circuit draws them larger by as much (k), so they read at one size however wide the circuit is.
 * @param {any} M @param {any} o
 */
export function tiedCircuit(M, o) {
  const { esc } = o.ui, B = o.words.board, C = o.words.compare, { lay } = M;
  const lights = M.run ? runLights(M.src, M.doc, M.run, o.at ?? M.src.steps.length - 1) : new Map(), idle = M.run ? '' : o.idle;
  const ties = M.ties.filter((/** @type {any} */ t) => t.reached), pin = ties.find((/** @type {any} */ t) => t.id === o.tie);
  const box = Object.fromEntries(lay.parts.map((/** @type {any} */ x) => [x.t, x]));
  // Each part a tie ends on, marked as the end the tie's rule names (the outcome by that name, on the outcome this run reached).
  const ends = new Map(), per = new Map();
  for (const t of ties) {
    t.at.forEach((/** @type {string} */ x, /** @type {number} */ i) => ends.set(x, new Set([...(ends.get(x) ?? []), `part:${t.on[i]}`])));
    for (const x of new Set(/** @type {string[]} */ (t.at))) per.set(x, [...(per.get(x) ?? []), t]);
  }
  const k = Math.max(1, lay.w / o.width), cw = 480 * k, gap = 70 * k, lh = 18 * k;
  // The tie open keeps clear of the circuit: the band grows to hold its values whole, one end over the other where both are one part.
  const one = !!pin && pin.at[0] === pin.at[1], tall = !pin ? 0 : one ? 22 * k + 2 * lh + (linesIn(pin.expected) + linesIn(pin.observed)) * lh : 18 * k + lh + Math.max(linesIn(pin.expected), linesIn(pin.observed)) * lh;
  const band = M.press && !pin && !idle ? 0 : Math.max(112 * k, tall + 34 * k);
  const marks = [...per].map(([x, ts]) => { const r = box[x]; return r ? ts.map((/** @type {any} */ t, /** @type {number} */ j) => `<g class="fk-cbadge${t.same ? '' : ' is-red'}" data-tie="part:${esc(x)}" transform="translate(${r.x + r.w - (12 + j * 21) * k} ${r.y}) scale(${k})"><circle r="10"/><text y="4">${t.n}</text></g>`).join('') : ''; }).join('');
  const html = (/** @type {string} */ cls, /** @type {string} */ body) => `<div xmlns="http://www.w3.org/1999/xhtml" class="${cls}" style="zoom:${k}">${body}</div>`;
  let open = idle ? `<foreignObject x="${40 * k}" y="${-band + 12 * k}" width="${lay.w - 80 * k}" height="${band - 28 * k}">${html('fk-bandnote', idle)}</foreignObject>` : `<text class="fk-bandhint" x="${lay.w / 2}" y="${-band / 2 + 5 * k}" style="font-size:${15 * k}px">${esc(B.pick)}</text>`;
  if (pin && box[pin.at[0]] && box[pin.at[1]]) {
    const said = o.W.at?.[pin.id] ?? o.W.at?.[pin.word] ?? [pin.at[0], pin.at[1]], tone = pin.same ? 'ok' : 'red', [ea, eb] = pin.at, from = box[ea], to = box[eb], top = -band + 8 * k;
    const card = (/** @type {number} */ x, /** @type {number} */ h, /** @type {string} */ body) => `<foreignObject x="${x}" y="${top}" width="${cw}" height="${h}">${html(`fk-callout is-${tone}`, body)}</foreignObject>`;
    const end = (/** @type {number} */ i, /** @type {any} */ v) => `<span class="fk-ck"><i class="fk-tn">${pin.n}</i><b>${esc(said[i])}</b><small>${esc(C.cols[i + 1])}</small></span><code>${esc(full(v))}</code>`;
    const leader = (/** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ r) => `<path class="fk-leader" style="stroke-width:${2 * k};stroke-dasharray:${6 * k} ${5 * k}" d="M${x} ${y} C${x} ${(y + r.y) / 2} ${r.x + r.w / 2} ${(y + r.y) / 2} ${r.x + r.w / 2} ${r.y - 10 * k}"/>`;
    if (one) {
      const x = Math.min(Math.max(from.x + from.w / 2 - cw / 2, 6), lay.w - cw - 6);
      open = `${card(x, tall, `${end(0, pin.expected)}${end(1, pin.observed)}`)}${leader(x + cw / 2, top + tall, from)}`;
    } else {
      // The two ends side by side, each over its part as near as the band lets it, the verdict on the bridge between them.
      const ca = from.x + from.w / 2, cb = to.x + to.w / 2, mid = (ca + cb) / 2;
      let xl = Math.max(6, Math.min(Math.max(Math.min(ca, cb) - cw / 2, 6), mid - gap / 2 - cw)), xr = Math.max(Math.max(ca, cb) - cw / 2, xl + cw + gap);
      if (xr + cw > lay.w - 6) { const d = xr + cw - (lay.w - 6); xr -= d; xl = Math.max(6, xl - d); }
      const h = tall, y = top + h / 2, [xa, xb] = ca <= cb ? [xl, xr] : [xr, xl];
      open = `${card(xa, h, end(0, pin.expected))}${card(xb, h, end(1, pin.observed))}`
        + `<path class="fk-bridge is-${tone}" style="stroke-width:${3 * k}" d="M${xl + cw} ${y} H${xr}"/><g class="fk-vmark is-${tone}" transform="translate(${xl + cw + gap / 2} ${y}) scale(${k})"><circle r="15"/><text y="6">${pin.same ? '✓' : '✗'}</text></g>`
        + `${leader(xa + cw / 2, top + h, from)}${leader(xb + cw / 2, top + h, to)}`;
    }
  }
  const rings = (M.marks ?? []).map((/** @type {any} */ m) => { const r = box[m.part]; return r ? `<rect class="fk-ring is-${esc(m.tone)}" x="${r.x - 5 * k}" y="${r.y - 5 * k}" width="${r.w + 10 * k}" height="${r.h + 10 * k}" rx="${8 * k}" style="stroke-width:${3 * k}"/>` : ''; }).join('');
  const part = (/** @type {string} */ t) => `${M.press ? `data-t="part:${t}" ` : ''}data-part="${t}"`;
  return String(o.draw(M, lights)).replace(/ data-cmd="[^"]*"/g, '')
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 ${-band} ${lay.w} ${lay.h + band}" data-whole="0 ${-band} ${lay.w} ${lay.h + band}" preserveAspectRatio="xMidYMid meet"`)
    .replace(/data-t="([^"]+)"/g, (_, t) => (ends.has(t) ? `${part(t)} data-tie="${[...ends.get(t)].join(' ')}"` : part(t)))
    .replace(/<\/svg>\s*$/, `<g class="fk-tlayer">${rings}${band ? `<rect class="fk-band" x="2" y="${-band + 2 * k}" width="${lay.w - 4}" height="${band - 8 * k}" rx="${12 * k}" style="stroke-dasharray:${4 * k} ${4 * k}"/>${open}` : ''}${marks}</g></svg>`);
}

/** The fixtures above the circuit, each a press that runs it there; the one shown lit, its mark the run's state. @param {any} M @param {any} o */
export function fixtureStrip(M, o) {
  const { esc, icon, guide, fill } = o.ui, B = o.words.board, playing = o.at != null;
  const chips = M.runs.map((/** @type {any} */ r, /** @type {number} */ i) => {
    const on = i === M.n, mark = on ? icon(playing ? 'play' : !r.holds ? 'difference' : r.ok ? 'check-circle' : 'refused') : r.ran ? icon(r.holds ? 'check-circle' : 'difference') : icon('fixture');
    return `<button type="button" aria-pressed="${on}" class="fk-fx${on ? ' on' : ''}${on && playing ? ' is-playing' : ''} tone-${r.ran === false ? 'plain' : on && !playing && !r.holds ? 'red' : r.ok ? 'ok' : 'amber'}" data-t="fx:${esc(M.q)}:${i}">${mark}<b>${esc(r.expect)}</b><span class="fk-fxl">${esc(r.label)}</span><span class="pop" role="tooltip"><b>${esc(r.label)}</b><span>${esc(fill(on && !playing ? B.fxSays : B.fxExpect, { expect: r.expect, outcome: r.outcome ?? '—', kernel: M.kernel }))}</span></span></button>`;
  }).join('');
  // A board with no fixture to run here says so where its fixtures would stand.
  return `<div class="fk-fxstrip">${guide('fixture', B.fixtures, B.fxAbout, 'icon-only')}${chips || `<span class="fk-fxwait">${icon('info')}${esc(o.W.runsNone)}</span>`}</div>`;
}

/** Every tie numbered, expected beside observed, its verdict an icon that guides; one that waits, or is off this run, says so. @param {any} M @param {any} o */
export function tieout(M, o) {
  const { esc, icon, guide, fill } = o.ui, B = o.words.board, C = o.words.compare, G = o.W.groups;
  const rows = M.ties.map((/** @type {any} */ t, /** @type {number} */ i) => {
    const g = t.group !== M.ties[i - 1]?.group ? G[t.group] : null, word = t.reached ? (t.same ? C.same : C.differs) : t.off ? B.off : B.waits;
    const head = g ? `<li class="fk-tiegroup">${guide(g.glyph, g.word, g.says, 'icon-only')}<span>${esc(g.word)}</span></li>` : '';
    const values = t.reached ? `<small><code>${esc(shown(t.expected))}</code> ${icon('arrow-right')} <code>${esc(shown(t.observed))}</code></small>` : '';
    const about = t.reached ? `${C.cols[1]}: ${full(t.expected)}\n${C.cols[2]}: ${full(t.observed)}${t.source ? `\n${C.cols[3]}: ${t.source}` : ''}` : '';
    return `${head}<li class="fk-tie${t.reached ? (t.same ? ' is-ok' : ' is-red') : t.off ? ' is-off' : ' is-wait'}${t.reached && o.tie === t.id ? ' is-pinned' : ''}"${t.reached ? ` data-t="tie:${esc(t.id)}" tabindex="0"` : ''}><i class="fk-tn">${t.n}</i><div><b>${esc(fill(o.W.ties[t.word], t.say))}</b>${values}</div>${guide(t.reached ? (t.same ? 'check' : 'difference') : t.off ? 'minus' : B.waitsGlyph, word, about, 'icon-only')}</li>`;
  }).join('');
  const { matched, total, different, waiting } = o.summary;
  const state = different ? 'different' : waiting ? 'waiting' : total ? 'matched' : 'empty';
  const mark = different ? 'difference' : state === 'matched' ? 'check-circle' : B.waitsGlyph;
  const count = fill(B.holds, { n: matched, all: total });
  const detail = [count, different && fill(B.different, { n: different }), waiting && fill(B.waiting, { n: waiting })].filter(Boolean).join(' · ');
  return `<div class="fk-bp fk-tieout" style="grid-area:ties"><h4>${icon('checklist')}<span>${esc(B.tieHead)}</span><small class="fk-tiesum" role="status" data-state="${state}">${icon(mark)}${esc(detail)}</small>${guide('info', B.tieHead, B.tieAbout, 'icon-only')}</h4><ol class="fk-ties">${rows}</ol></div>`;
}

/** The board: its circuit, its tie-out, and what stands beside them, on one grid that fits the view. @param {any} M @param {any} o */
export function boardHtml(M, o) {
  const { esc, icon, lens } = o.ui, pinned = M.ties.some((/** @type {any} */ t) => t.id === o.tie && t.reached), label = M.n == null ? '' : M.runs[M.n].label;
  const circuit = `<div class="fk-bp fk-cpane" style="grid-area:circuit"><h4>${icon('route')}<span>${esc(o.W.circuit)}</span><small>${esc(M.id)}${label ? ` · ${esc(label)}` : ''}</small>${o.acts ? `<span class="fk-hacts">${o.acts}</span>` : ''}</h4>${fixtureStrip(M, o)}<div class="fk-svg fk-csvg" role="figure" aria-label="${esc(M.id)}">${tiedCircuit(M, o)}</div></div>`;
  return lens(o.tone, o.glyph, o.W.head, o.W.about, `${tieStyle(M)}<div class="fk-bgrid fk-${o.grid}grid">${o.beside ?? ''}${circuit}${tieout(M, o)}</div>`, `fk-qlens fk-board fk-b-${M.q}${pinned ? ` pin-${o.tie}` : ''}`);
}
