// @ts-check
/**
 * Google Cloud drawn, narrow and deep: one canvas below the catalogue with the platform sfx-api runs on (each tier a chip in its column, wired
 * to what it calls, the Pods each tier runs inside it, one box a Pod and one tick a kernel, the open one lit with what it touches), the nine
 * classes of service with what each measures now, the roadmap's seven stages with whether each one's exit holds, the API catalogue
 * capabilities that run it (served today, approved, or what the backend must add), and the OpenTofu files that declare it, each a link one
 * level deeper. Beneath it the lens: a few big tiles, each finding a button to its repair, and the editors that change a tier (planned,
 * staged, applied from its plan) and run the declared load test. Every tier, setting, rule, class, stage and load is data (scale.json, read
 * against what read-gcp-platform answers); every word is surface.json `gcp`, every size look.json `gcp`; the controls are the circuit
 * maintenance design's.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/gcp-draw.js, at the revision the
 * adoption commit names) as the platform's own, drawn by the workbench's engine. Its departures: every capability is a command of
 * data/commands.json (its status served where its read answered here); while read-gcp-platform has not answered 200, Google Cloud is drawn
 * as that absence, its command and why, never as an empty platform; and a plan, an apply and a load test fold in the answer of the command the
 * page admitted (`ran`), the design's simulation standing only for the scene replays, and saying so only there.
 */
import { cut, glyph } from '../../workbench/js/draw.js';
import { chipBox } from '../../workbench/js/ontology.js';
import { esc } from '../../sej/js/draw.js';
import { fill as fillWords } from '../../sej/js/model.js';
import { btn, choices, icon } from '../../workbench/js/lens.js';
import { tile } from './lens.js';
import { specLinkOf, specOf } from './declare-draw.js';
import { areaFactsOf, areaLensOf, areaPopupOf, capTile, chipOf, drawArea, headOf, stepsOf, unreadOf } from './areas.js';
import { blocksOf, filesOf, stageChange } from './engineering.js';
import { artWord, picChoices, picHtml, picSvg, rowTile } from './art.js';
import { monthOf } from './bill.js';
import { capOf } from './model.js';
import {
  allKernels, applyScale, classNow, costOf, findingsAll, findingsOn, gcpFactsOf, holds, inForce, loadTest, planRun, platformOf, podHour, podsOf,
  rpsOf, scaleChange, stageMet, tierOf, tierPlanOf, tiersOf, valuesOf, wordOf,
} from './gcp.js';

/** The surface's words filled, a counted word in its form for the count. @param {any} s @param {any} v */
const fill = (s, v) => fillWords(String(s).replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, many) => (v?.[k] == null ? m : Number(v[k]) === 1 ? one : many)), v);
/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** @param {string | null} t */
const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };
/** Dollars, whole. @param {number} n */
const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
/** Dollars with cents. @param {number} n */
const usd2 = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** A count with its thousands. @param {number} n */
const num = (n) => Math.round(Number(n ?? 0)).toLocaleString('en-US');
/** A time in seconds as a person reads it. @param {number} s */
const secs = (s) => (s < 1 ? `${Math.round(s * 1000)} ms` : s < 100 ? `${s.toFixed(s < 10 ? 2 : 1)} s` : `${Math.round(s)} s`);
/** What a class measures, as its goal reads. @param {any} k @param {number | null} v */
const valueOf = (k, v) => (v == null ? '—' : k.goal.kind === 'ratio' ? `${(v * 100).toFixed(2)}%` : secs(v));

/** Is an area Google Cloud's, or held within it? @param {any} D @param {string | null} id */
/** The estimate's area, one level under Google Cloud. @param {any} D */
const costsArea = (D) => Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.kind === 'estimate') ?? null;

export const isGcp = (D, id) => { const A = id ? D.kinds.areas[id] : null; return !!A && (A.kind === 'gcp' || D.kinds.areas[A.within ?? '']?.kind === 'gcp'); };

/** Every finding on a tier now, the most severe first. @param {any} S @param {any} D @param {string} id */
const foundOn = (S, D, id) => findingsAll(S, D).filter((/** @type {any} */ f) => f.on.includes(id));
/** The worst severity of a tier's findings. @param {any[]} fs */
const worst = (fs) => fs[0]?.severity ?? null;
/** The load test's phase open, if any. @param {any} S */
const phaseOf = (S) => (S.G.load && S.G.at != null ? S.G.load.phases[S.G.at] : null);
/** What the platform costs a month at rest, every tier priced. @param {any} S @param {any} D */
const platformMonth = (S, D) => tiersOf(D).reduce((a, t) => a + (monthOf(S, D, t.id) ?? 0), 0);
/** A stage's exit, condition by condition. @param {any} c @returns {any[]} */
const conditionsOf = (c) => (c.all ? c.all.flatMap(conditionsOf) : [c]);
/** Whether a stage's exit holds, or all it lacks is work another repository delivers. @param {any} S @param {any} D @param {any} st */
const waitsOf = (S, D, st) => { const P = platformOf(S, D), F = gcpFactsOf(S), unmet = conditionsOf(st.met).filter((c) => !holds(c, P, F)); return unmet.length > 0 && unmet.every((c) => c.fact === 'elsewhere'); };
/** The stage to do next: the first, in order, whose exit lacks something a person can change here. @param {any} S @param {any} D */
const nextStage = (S, D) => D.scale.stages.find((/** @type {any} */ st) => !stageMet(S, D, st) && !waitsOf(S, D, st)) ?? null;
/** How a stage stands: its exit holds, it waits on code elsewhere, it is next, or it is to do. @param {any} S @param {any} D @param {any} st */
const stageState = (S, D, st) => (stageMet(S, D, st) ? 'met' : waitsOf(S, D, st) ? 'waits' : nextStage(S, D)?.n === st.n ? 'next' : 'open');

// ------------------------------------------------------------------ the canvas

/** The parts lit with the open one, or null when nothing is open. @param {any} S @param {any} D */
function litOf(S, D) {
  if (!S.sel) return null;
  const { kind, key } = partOf(S.sel);
  const lit = new Set([S.sel]);
  const add = (/** @type {string} */ k, /** @type {any[]} */ xs) => { for (const x of xs ?? []) lit.add(`${k}:${x}`); };
  if (kind === 'tier' && key) {
    const t = tierOf(D, key);
    add('tier', t.wires);
    for (const u of tiersOf(D)) if (u.wires.includes(key)) lit.add(`tier:${u.id}`);
    add('class', t.classes); add('stage', t.stages); add('gcap', t.capabilities);
    for (const p of podsOf(S, D, key)) lit.add(`pod:${p.id}`);
  }
  if (kind === 'pod' && key) { const t = tiersOf(D).find((x) => podsOf(S, D, x.id).some((p) => p.id === key)); if (t) lit.add(`tier:${t.id}`); }
  if (kind === 'class' && key) { const k = D.scale.classes.find((/** @type {any} */ x) => x.id === key); add('tier', k.tiers); add('stage', k.stages); }
  if (kind === 'stage' && key) { const st = D.scale.stages[Number(key)]; add('tier', st.tiers); add('class', st.classes); add('gcap', st.capabilities); add('stage', st.after); }
  if (kind === 'gcap' && key) { for (const t of tiersOf(D)) if (t.capabilities.includes(key)) lit.add(`tier:${t.id}`); for (const st of D.scale.stages) if (st.capabilities.includes(key)) lit.add(`stage:${st.n}`); }
  return lit;
}

/** The cell each Pod's dot takes when there are many: as large as lets every one fit the tier's room for Pods. @param {any} L @param {number} n @param {number} w */
const cellOf = (L, n, w) => Math.max(L.cellMin, Math.min(L.dot + L.dotGap, Math.floor(Math.sqrt(((w - 20) * L.podsMaxH) / n))));
/** The Pods inside a tier's chip: a box each with its zone and a tick for each kernel, or a dot each when there are many. @param {any} L @param {any[]} pods @param {number} w */
const podsH = (L, pods, w) => {
  if (!pods.length) return 0;
  if (pods.length <= L.podMost) return Math.ceil(pods.length / 2) * (L.podH + L.podGap) + 4;
  const cell = cellOf(L, pods.length, w), per = Math.max(1, Math.floor((w - 20) / cell));
  return Math.ceil(pods.length / per) * cell + 8;
};

/** The Google Cloud canvas for one state. @param {any} S @param {any} D */
export function drawGcp(S, D) {
  if (unreadOf(D, S.area)) return (({ svg, html }) => svg ?? html)(drawArea(S, D));
  const L = D.look.gcp, W = D.surface.gcp, P = D.platform;
  const lit = litOf(S, D);
  /** @param {string} t */
  const on = (t) => (!lit ? '' : t === S.sel ? ' is-on is-sel' : lit.has(t) ? ' is-on is-rel' : ' is-off');
  const x0 = L.pad + L.head, right = L.width - L.pad, width = right - x0;
  /** @type {string[]} */
  const body = [];
  /** @type {string[]} */
  const under = [];
  /** @type {{ id: string, top: number, h: number, n: string, t?: string }[]} */
  const rows = [];
  let y = L.pad + L.title, i = 0;
  /** A part that is a link. @param {string} t @param {string} cls @param {string} aria @param {string} inner @param {any} [c] */
  const link = (t, cls, aria, inner, c) => `<g class="${cls}${on(t)}"${/^chip\b/.test(cls) ? ` style="--i:${i++}"` : ''} data-t="${esc(t)}" data-cmd="${cmd(c ?? { sel: t })}" tabindex="0" role="button" aria-label="${esc(aria)}">${inner}</g>`;
  const phase = phaseOf(S);

  // The platform: each tier in its column, stacked, wired to what it calls; the Pods inside.
  {
    const top = y, cols = Math.max(...tiersOf(D).map((t) => t.col)) + 1;
    const gap = (width - cols * L.tierW) / (cols - 1);
    /** @type {Map<string, { x: number, y: number, h: number }>} */
    const at = new Map();
    const colY = Array.from({ length: cols }, () => top);
    for (const t of tiersOf(D)) {
      const pods = podsOf(S, D, t.id), h = L.tierH + podsH(L, pods, L.tierW);
      const x = x0 + t.col * (L.tierW + gap), ty = colY[t.col];
      at.set(t.id, { x, y: ty, h });
      colY[t.col] = ty + h + L.stackGap;
      const fs = foundOn(S, D, t.id), sev = worst(fs);
      const m = monthOf(S, D, t.id);
      const v = valuesOf(S, D, t.id);
      const line = t.pods ? (pods.length ? fill(W.pods, { n: pods.length, cpu: pods[0].cpu, memory: pods[0].memory }) : W.podsNone) : W.lines[t.id] ?? (t.settings[0] ? `${t.settings[0].word}: ${wordOf(t.settings[0], v[t.settings[0].id])}` : '');
      const staged = S.X.staged.some((/** @type {any} */ c) => c.area === 'gcp' && c.key === t.id);
      const flag = sev ? `${glyph(D.checks.severity[sev].glyph, x + L.tierW - 40, ty + 9, 15, `chip-g sev-${sev}`)}<text class="chip-n gp-flag sev-${sev}" x="${x + L.tierW - 12}" y="${ty + 21}" text-anchor="end">${fs.length}</text>` : '';
      const badge = staged ? `<circle class="eg-badge" cx="${x + L.tierW - 14}" cy="${ty + L.tierH - 16}" r="9"/><text class="eg-badge-n" x="${x + L.tierW - 14}" y="${ty + L.tierH - 12}" text-anchor="middle">1</text>` : '';
      const p0 = ty + L.tierH - 4;
      const podMarks = pods.map((p, k) => {
        if (pods.length <= L.podMost) {
          const px = x + 10 + (k % 2) * (L.podW + L.podGap), py = p0 + Math.floor(k / 2) * (L.podH + L.podGap);
          let tx = px + 6;
          const ticks = p.kernels.map((kr, j) => { if (j && kr.role !== p.kernels[j - 1].role) tx += L.roleGap; const r = `<rect class="gp-tick r-${esc(kr.role)}" x="${tx}" y="${py + L.podH - 16}" width="${L.tick}" height="11" rx="1"/>`; tx += L.tick + L.tickGap; return r; }).join('');
          return link(`pod:${p.id}`, 'gp-pod', p.id, `<rect class="gp-pod-box" x="${px}" y="${py}" width="${L.podW}" height="${L.podH}" rx="6"/><text class="gp-pod-t" x="${px + 6}" y="${py + 13}">${esc(fill(W.zone, { n: p.zone + 1 }))}${p.lang ? ` · ${esc(p.lang)}` : ''}</text>${ticks}`);
        }
        const cell = cellOf(L, pods.length, L.tierW), per = Math.max(1, Math.floor((L.tierW - 20) / cell)), side = cell - Math.max(1, Math.round(cell / 4));
        const px = x + 10 + (k % per) * cell, py = p0 + 2 + Math.floor(k / per) * cell;
        return link(`pod:${p.id}`, 'gp-pod small', p.id, `<rect class="gp-pod-box z-${p.zone}" x="${px}" y="${py}" width="${side}" height="${side}" rx="${side > 5 ? 2 : 1}"/>`);
      }).join('');
      const classes = t.classes.join(' · ');
      body.push(link(`tier:${t.id}`, `chip gp-tier${t.pods && !pods.length ? ' merged' : ''}${t.id === 'cluster' ? ' frame' : ''}${sev ? ` sev-${sev}` : ''}`, `${t.word}: ${line}`, `${chipBox(x, ty, L.tierW, h)}${picSvg(D, t.art, t.glyph, x + 10, ty + 9, 20)}<text class="chip-name" x="${x + 36}" y="${ty + 24}">${esc(cut(t.word, L.tierW - 90, 13))}</text>${flag}<text class="chip-n" x="${x + 12}" y="${ty + 46}">${esc(cut(line, L.tierW - 24, 11))}</text><text class="chip-n" x="${x + 12}" y="${ty + 64}">${esc(m == null ? '' : fill(W.month, { n: usd(m) }))}</text><text class="chip-n mono gp-cls" x="${x + 12}" y="${ty + 82}">${esc(classes)}</text>${badge}`));
      body.push(podMarks);
    }
    // The wires, under the chips: from a tier to each it calls, out of the side that faces it.
    for (const t of tiersOf(D)) for (const w of t.wires) {
      const a = at.get(t.id), b = at.get(w);
      if (!a || !b) continue;
      const fwd = b.x > a.x;
      const ax = fwd ? a.x + L.tierW : a.x, bx = fwd ? b.x : b.x + L.tierW, ay = a.y + L.wireY, by = b.y + L.wireY, mid = (ax + bx) / 2;
      const lit2 = !!lit && ((S.sel === `tier:${t.id}` && lit.has(`tier:${w}`)) || (S.sel === `tier:${w}` && lit.has(`tier:${t.id}`)));
      under.push(`<path class="gp-wire${lit2 ? ' is-on' : lit ? ' is-off' : ''}" d="M${ax} ${ay} C${mid} ${ay}, ${mid} ${by}, ${bx} ${by}"/><path class="gp-wire-head" d="M${bx + (fwd ? -7 : 7)} ${by - 4} L${bx} ${by} L${bx + (fwd ? -7 : 7)} ${by + 4}"/>`);
    }
    const h = Math.max(...colY) - L.stackGap - top;
    const pods = tiersOf(D).reduce((a, t) => a + podsOf(S, D, t.id).length, 0);
    rows.push({ id: 'platform', top, h, n: fill(phase ? W.rows.platform.at : W.rows.platform.n, { pods, kernels: allKernels(D).length, found: findingsAll(S, D).length, phase: phase?.word ?? '' }) });
    y = top + h + L.rowGap;
  }

  // The classes of service: what each measures now against its objective.
  {
    const top = y, n = D.scale.classes.length, w = (width - (n - 1) * L.classGap) / n;
    let met = 0;
    D.scale.classes.forEach((/** @type {any} */ k, /** @type {number} */ j) => {
      const x = x0 + j * (w + L.classGap), now = classNow(S, D, k), V = W.verdict[now.verdict];
      if (now.verdict === 'met' || now.verdict === 'derived') met += 1;
      body.push(link(`class:${k.id}`, `chip gp-class v-${now.verdict}`, `${k.id} ${k.word}: ${V.word}`, `${chipBox(x, top, w, L.classH)}${glyph(k.glyph, x + 10, top + 10, 16, 'chip-g')}<text class="ac-big" x="${x + 32}" y="${top + 26}">${esc(k.id)}</text><text class="chip-n" x="${x + 10}" y="${top + 46}">${esc(cut(k.word, w - 20, 11))}</text><text class="chip-n" x="${x + 10}" y="${top + 63}">${esc(cut(k.objective, w - 20, 10.5))}</text>${glyph(V.glyph, x + 10, top + 74, 14, `chip-g tone-${V.tone}`)}<text class="chip-v tone-${V.tone}" x="${x + 28}" y="${top + 86}">${esc(V.word)}</text><text class="chip-n mono" x="${x + 10}" y="${top + 104}">${esc(valueOf(k, now.value))}</text>`));
    });
    rows.push({ id: 'classes', top, h: L.classH, n: fill(W.rows.classes.n, { met, n: D.scale.classes.length, by: phase ? fill(W.by.load, { phase: phase.word }) : W.by.staging }) });
    y = top + L.classH + L.rowGap;
  }

  // The roadmap: each stage, whether its exit holds, and the stages it follows drawn back to it.
  {
    const top = y + L.arc, n = D.scale.stages.length, w = (width - (n - 1) * L.stageGap) / n, next = nextStage(S, D);
    const xs = D.scale.stages.map((/** @type {any} */ st, /** @type {number} */ j) => x0 + j * (w + L.stageGap));
    let met = 0;
    for (const st of D.scale.stages) for (const a of st.after) {
      const ax = xs[a] + w / 2 + (st.n - a) * 3, zx = xs[st.n] + w / 2 - 6, hgt = Math.min(L.arc - 4, 8 + (zx - ax) / 30);
      const lit2 = !!lit && (S.sel === `stage:${st.n}` || S.sel === `stage:${a}`) && lit.has(`stage:${st.n}`) && lit.has(`stage:${a}`);
      under.push(`<path class="ac-arc gp-after${lit2 ? ' is-on' : lit ? ' is-off' : ''}" d="M${ax} ${top - 2} C${ax} ${top - hgt * 1.6}, ${zx} ${top - hgt * 1.6}, ${zx} ${top - 6}"/><path class="ac-arc-head" d="M${zx - 4} ${top - 11} L${zx} ${top - 4} L${zx + 4} ${top - 11}"/>`);
    }
    D.scale.stages.forEach((/** @type {any} */ st, /** @type {number} */ j) => {
      const x = xs[j], state = stageState(S, D, st), V = W.stage[state];
      if (state === 'met') met += 1;
      body.push(link(`stage:${st.n}`, `chip gp-stage s-${state}`, `${fill(W.stageN, st)}: ${V.word}`, `${chipBox(x, top, w, L.stageH)}<text class="ac-big" x="${x + 12}" y="${top + 31}">${st.n}</text>${glyph(st.glyph, x + 36, top + 13, 18, 'chip-g')}${glyph(V.glyph, x + w - 26, top + 12, 16, `chip-g tone-${V.tone}`)}<text class="chip-name" x="${x + 12}" y="${top + 54}">${esc(cut(st.word, w - 24, 12.5))}</text><text class="chip-n" x="${x + 12}" y="${top + 74}">${esc(cut(st.repos.join(' · '), w - 24, 10.5))}</text><text class="chip-v tone-${V.tone}" x="${x + 12}" y="${top + 94}">${esc(V.word)}</text><text class="chip-n" x="${x + 12}" y="${top + 112}">${esc(fill(W.features, { n: st.features.length }))}</text>`));
    });
    rows.push({ id: 'stages', top: y, h: L.stageH + L.arc, n: fill(W.rows.stages.n, { met, n: D.scale.stages.length, next: next ? next.n : '—' }) });
    y = top + L.stageH + L.rowGap;
  }

  // The API catalogue's capabilities that run it.
  {
    const top = y, ids = D.kinds.areas.gcp.capabilities, Cs = Object.fromEntries(ids.map((/** @type {string} */ id) => [id, capOf(S, D, id)]));
    const per = Math.max(1, Math.floor((width + L.capGap) / (L.capW + L.capGap)));
    const w = (width - (per - 1) * L.capGap) / per;
    ids.forEach((/** @type {string} */ id, /** @type {number} */ k) => {
      const C = capOf(S, D, id), St = D.surface.engineering.status[C.status];
      const x = x0 + (k % per) * (w + L.capGap), cy = top + Math.floor(k / per) * (L.capH + L.capGap);
      body.push(link(`gcap:${id}`, `chip gp-cap c-${C.status}`, `${id}: ${St.word}`, `${chipBox(x, cy, w, L.capH)}${glyph(C.glyph ?? St.glyph, x + 10, cy + 10, 16, `chip-g tone-${St.tone}`)}${C.art ? picSvg(D, C.art, St.glyph, x + w - 34, cy + 10, 24) : ''}<text class="chip-name mono" x="${x + 32}" y="${cy + 23}">${esc(cut(id, w - (C.art ? 80 : 44), 12))}</text><text class="chip-v tone-${St.tone}" x="${x + 12}" y="${cy + 44}">${esc(St.word)}</text><text class="chip-n" x="${x + 12}" y="${cy + 64}">${esc(cut(C.does, w - 24, 10.5))}</text>`));
    });
    const h = Math.ceil(ids.length / per) * (L.capH + L.capGap) - L.capGap;
    const by = (/** @type {string} */ s) => ids.filter((/** @type {string} */ id) => capOf(S, D, id).status === s).length;
    rows.push({ id: 'capabilities', top, h, n: fill(W.rows.capabilities.n, { exists: by('exists'), approved: by('approved'), need: by('need') }) });
    y = top + h + L.rowGap;
  }

  // The OpenTofu that declares it: each file a link to the OpenTofu, one level deeper.
  {
    const top = y, fs = filesOf(S, D);
    const per = Math.max(1, Math.floor((width + L.capGap) / (L.fileW + L.capGap)));
    const w = (width - (per - 1) * L.capGap) / per;
    const within = Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.within === S.area && D.kinds.areas[k].kind === 'files') ?? null;
    if (!fs.length && within) body.push(`<text class="chip-n" x="${x0 + 4}" y="${top + 26}">${esc(cut(areaFactsOf(S, D, within).line, width - 8, 11.5))}</text>`);
    fs.forEach((f, k) => {
      const x = x0 + (k % per) * (w + L.capGap), fy = top + Math.floor(k / per) * (L.fileH + L.capGap);
      const n = blocksOf(D, f.text).filter((/** @type {any} */ b) => b.kind === 'resource').length;
      body.push(link(`tf:${f.path}`, `chip gp-file${f.changed ? ' changed' : ''}${f.staged ? ' staged' : ''}`, f.path, `${chipBox(x, fy, w, L.fileH)}${glyph('file', x + 10, fy + 10, 16, 'chip-g')}<text class="chip-name mono" x="${x + 32}" y="${fy + 23}">${esc(cut(f.path, w - 44, 12))}</text><text class="chip-n" x="${x + 12}" y="${fy + 46}">${esc(fill(W.blocks, { n }))}</text>`, { area: within, sel: `file:${f.path}` }));
    });
    const h = Math.max(1, Math.ceil(fs.length / per)) * (L.fileH + L.capGap) - L.capGap;
    rows.push({ id: 'files', top, h, n: fill(W.rows.files.n, { files: fs.length, root: D.infra.root ?? '—' }), t: within ? `area:${within}` : undefined });
    y = top + h + L.rowGap;
  }

  const Wd = L.width, Hd = y - L.rowGap + L.pad;
  const bands = rows.map((r) => {
    const w = W.rows[r.id];
    const label = `<rect class="lvl-band" x="${L.pad - 8}" y="${r.top - 8}" width="${Wd - L.pad * 2 + 16}" height="${r.h + 16}" rx="14"/>${glyph(w.glyph, L.pad + 4, r.top + 10, 22, 'lvl-g')}<text class="lvl-w" x="${L.pad + 34}" y="${r.top + 27}">${esc(w.word)}</text><text class="lvl-n" x="${L.pad + 4}" y="${r.top + 52}">${esc(cut(r.n, L.head - 12, 12))}</text>`;
    return r.t ? `<g class="lvl eg-band" data-t="${esc(r.t)}" data-cmd="${cmd({ area: r.t.slice(5) })}" tabindex="0" role="button" aria-label="${esc(w.word)}">${label}</g>` : `<g class="lvl">${label}</g>`;
  });
  const head = `<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(W.title)}</text><text class="est-s" x="${L.pad}" y="${L.pad + 38}">${esc(fill(W.sub, { cluster: P.cluster.cluster, region: P.cluster.region, project: P.cluster.project, revision: P.cluster.revision, month: usd(platformMonth(S, D)) }))}</text>`;
  return `<svg class="estate ac-cat eg-area gp" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(W.title)}">${head}${bands.join('')}${under.join('')}${body.join('')}</svg>`;
}

// ------------------------------------------------------------------ the lens

/** An action of Google Cloud's. @param {any} D @param {string} id @param {any} c @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, o = {}) => { const A = D.surface.gcp.actions[id]; return btn(`act:${id}`, c, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };

/** A finding as a chip in the lens's head: a button to its repair. @param {any} D @param {any} r */
function findingChip(D, r) {
  const T = tierOf(D, r.repair.tier);
  const inner = `${icon(D.checks.severity[r.severity].glyph)}<span>${esc(r.short)}</span><span class="pop" role="tooltip"><b>${esc(r.title)}</b><span>${esc(r.about)}</span><em>${esc(fill(D.surface.gcp.repairWith, { tier: T.word, set: Object.entries(r.repair.set).map(([k, v]) => `${T.settings.find((/** @type {any} */ s) => s.id === k)?.word ?? k}: ${wordOf(T.settings.find((/** @type {any} */ s) => s.id === k) ?? { choices: [] }, v)}`).join(', ') }))}</em></span>`;
  return btn(`finding:${r.id}`, { repair: r.id }, inner, `chip sev-${r.severity}`);
}

/** What a receipt of a tier's change says. @param {any} D @param {any} r */
function receiptTile(D, r) {
  const W = D.surface.gcp.receipt;
  if (!r) return '';
  if (!r.ok) return tile('g-receipt', { word: W.word, glyph: 'refused', value: r.code, sub: fill(W.refusedSub, { run: r.run.slice(0, 8) }), tone: 'danger', pop: fill(W.refusedPop, { code: r.code, at: r.at }) });
  return tile('g-receipt', { word: W.word, glyph: 'verified', value: fill(W.value, { n: r.plan.length }), sub: fill(W.sub, { run: r.run.slice(0, 8), at: String(r.at).replace('T', ' ').slice(0, 16) }), tone: 'ok', pop: r.plan.map((/** @type {any} */ p) => `${D.surface.engineering.plan[p.op].mark} ${p.addr}\n${p.settings.map((/** @type {string[]} */ s) => `  ${s[0]}: ${s[1]} → ${s[2]}`).join('\n')}`).join('\n') });
}

/** The load test's result: each load a button that shows the platform at it, with what it held. @param {any} S @param {any} D */
function loadView(S, D) {
  const W = D.surface.gcp.load, R = S.G.load;
  if (!R) return '';
  const rest = btn('phase:rest', { phase: null }, `${icon('pause')}<b>${esc(W.rest)}</b><small>${esc(W.restSub)}</small>`, `gp-phase${S.G.at == null ? ' on' : ''}`);
  const items = R.phases.map((/** @type {any} */ p, /** @type {number} */ j) => {
    const verdicts = Object.entries(p.classes).map(([k, v]) => { const V = D.surface.gcp.verdict[/** @type {any} */ (v).verdict]; return `<i class="tone-${V.tone}" title="${esc(`${k} ${V.word}`)}">${icon(V.glyph)}${esc(k)}</i>`; }).join('');
    return btn(`phase:${p.id}`, { phase: p.id }, `${icon(p.glyph)}<b>${esc(p.word)}</b><small>${esc(fill(W.rps, { n: p.rps < 10 ? p.rps.toFixed(2) : num(p.rps) }))} · ${esc(fill(W.pods, { n: p.pods }))} · ${esc(fill(W.hour, { n: usd2(p.hour) }))}</small><small>${esc(fill(W.p95, { v: secs(p.p95) }))}${p.refused > 0.05 ? ` · ${esc(fill(W.refused, { n: p.refused < 10 ? p.refused.toFixed(1) : num(p.refused) }))}` : ''}${p.secs ? ` · ${esc(fill(W.secs, { n: p.secs }))}` : ''}</small><span class="gp-verdicts">${verdicts}</span>`, `gp-phase${S.G.at === j ? ' on' : ''}`);
  }).join('');
  return `<div class="ac-run gp-load" data-t="load"><p class="ac-run-h">${icon('measure')}<b>${esc(fill(W.title, { cost: R.cost.word }))}</b><span>${esc(fill(W.sub, { run: R.run.slice(0, 8), s: secs(R.cost.seconds), cpu: secs(R.cost.cpuSeconds), kind: D.surface.gcp.kinds[R.cost.kind] }))}</span></p><div class="gp-phases">${rest}${items}</div><p class="ed-note">${icon('info')}${esc(R.measured ? W.measured : W.simulated)}</p></div>`;
}

/** A condition of a stage's exit, as a tile: what it asks, what holds now, a link to where it is changed. @param {any} S @param {any} D @param {any} c @param {number} k */
function conditionTiles(S, D, c, k) {
  const W = D.surface.gcp, P = platformOf(S, D), F = gcpFactsOf(S);
  if (c.all) return c.all.flatMap((/** @type {any} */ x, /** @type {number} */ j) => conditionTiles(S, D, x, k * 10 + j));
  if (c.fact === 'elsewhere') return [];
  if (c.fact) {
    const ok = !!F[c.fact];
    return [tile(`c-${k}`, { word: W.factWord, glyph: ok ? 'check-circle' : 'stages', value: W.facts[c.fact], tone: ok ? 'ok' : 'plain', go: c.fact === 'load-run' || c.fact === 'load-met' ? { gedit: 'gcp-load' } : undefined })];
  }
  const t = tierOf(D, c.tier), s = t.settings.find((/** @type {any} */ x) => x.id === c.setting), ok = holds(c, P, F);
  return [tile(`c-${k}`, { word: `${t.word} · ${s.word}`, glyph: ok ? 'check-circle' : 'stages', value: `${W.ops[c.op]} ${wordOf(s, c.value)}`, sub: fill(W.now, { v: wordOf(s, P[c.tier][c.setting]) }), tone: ok ? 'ok' : 'plain', go: { sel: `tier:${c.tier}` } })];
}

/**
 * Where a tier's holdings stand before the migration moves them, as a row of two icons: the provider they stand on (each database's size and
 * how full it is in its popup, from the platform's facts) and what the cluster reaches it through. @param {any} D @param {string} key @param {any} T
 */
function todayTile(D, key, T) {
  const W = D.surface.gcp.today, F = D.platform[T.facts], gib = (/** @type {number} */ b) => (b / 2 ** 30).toFixed(1);
  const dbs = ['estate', 'identity'].filter((k) => F[k]).map((k) => fill(W.db, { db: k, sku: F[k].sku, capacity: F[k].capacity, serverless: F[k].serverless ? W.serverless : '', used: gib(F[k].usedBytes), max: gib(F[k].maxBytes) }));
  return rowTile('t-today', { word: T.word, glyph: 'history', sub: F.server, items: [
    { id: 'on', pic: picHtml(D, T.art, 'database'), word: artWord(D, T.art), pop: [F.server, ...dbs].join('\n'), em: fill(W.saturated, { n: F.saturated }), go: { sel: `tier:${key}` } },
    { id: 'via', pic: picHtml(D, T.via, 'route'), word: artWord(D, T.via), pop: fill(W.via, { via: artWord(D, T.via), on: artWord(D, T.art) }), go: { sel: `tier:${key}` } },
  ] });
}

/** A tier as an icon of a row: its picture, what it holds now, and what the picture shows. @param {any} S @param {any} D @param {string} id */
function tierIcon(S, D, id) {
  const W = D.surface.gcp, t = tierOf(D, id), m = monthOf(S, D, id), fs = findingsOn(S, D, id);
  return { id, pic: picHtml(D, t.art, t.glyph), word: t.word, pop: `${t.holds}\n${fill(W.tierPop, { pods: podsOf(S, D, id).length, month: m == null ? W.monthNone : usd(m), found: fs.length })}`, em: artWord(D, t.art), tone: fs.some((/** @type {any} */ r) => r.severity === 'danger') ? 'danger' : fs.length ? 'warn' : 'plain', go: { sel: `tier:${id}` } };
}

/**
 * The lists a part names, a row of icons each: its classes (each with its verdict), its stages (each with where it stands), its capabilities
 * (each with whether the backend serves it, and the emblem of the estate's provider that does it today). Each icon is a link to its part.
 * @param {any} S @param {any} D @param {string[]} classes @param {number[]} stages @param {string[]} caps
 */
function listTiles(S, D, classes, stages, caps) {
  const W = D.surface.gcp, T = W.tiles, Cs = Object.fromEntries(caps.map((id) => [id, capOf(S, D, id)])), St = D.surface.engineering.status;
  const out = [];
  if (classes.length) {
    const ks = classes.map((id) => D.scale.classes.find((/** @type {any} */ x) => x.id === id)), now = ks.map((k) => classNow(S, D, k));
    const met = now.filter((n) => n.verdict === 'met' || n.verdict === 'derived').length, miss = ks.some((k, j) => now[j].verdict === 'missed');
    out.push(rowTile('l-classes', { word: T.serves, glyph: 'gauge', sub: fill(T.classesValue, { met, n: classes.length }), tone: miss ? 'danger' : 'ok', items: ks.map((k, j) => { const V = W.verdict[now[j].verdict]; return { id: k.id, pic: `${icon(k.glyph)}<b>${esc(k.id)}</b>`, word: `${k.id} · ${k.word}`, pop: `${V.word}${now[j].value == null ? '' : ` · ${valueOf(k, now[j].value)}`}`, em: k.objective, tone: V.tone, go: { sel: `class:${k.id}` } }; }) }));
  }
  if (stages.length) {
    const sts = stages.map((n) => D.scale.stages[n]), state = sts.map((st) => stageState(S, D, st));
    out.push(rowTile('l-stages', { word: T.roadmap, glyph: 'timeline', sub: fill(T.stagesValue, { met: state.filter((x) => x === 'met').length, n: stages.length }), items: sts.map((st, j) => { const V = W.stage[state[j]]; return { id: String(st.n), pic: `${icon(st.glyph)}<b>${st.n}</b>`, word: `${fill(W.stageN, st)} · ${st.word}`, pop: V.word, em: st.exit, tone: V.tone, go: { sel: `stage:${st.n}` } }; }) }));
  }
  if (caps.length) {
    const by = (/** @type {string} */ s) => caps.filter((id) => capOf(S, D, id).status === s).length;
    out.push(rowTile('l-caps', { word: T.caps, glyph: 'catalog', sub: fill(T.capsValue, { exists: by('exists'), approved: by('approved'), need: by('need') }), items: caps.map((id) => { const C = capOf(S, D, id), X = St[C.status]; return { id, pic: picHtml(D, C.art, C.glyph ?? X.glyph), word: id, pop: `${X.word} · ${D.surface.engineering.where[C.where]}\n${C.does}`, em: C.art ? fill(W.providerToday, { d: artWord(D, C.art) }) : undefined, tone: X.tone, go: { sel: `gcap:${id}` } }; }) }));
  }
  return out;
}

/** The lens for Google Cloud and what is open on it. @param {any} S @param {any} D */
export function gcpLensOf(S, D) {
  if (unreadOf(D, S.area)) return areaLensOf(S, D);
  const W = D.surface.gcp, T = W.tiles, P = D.platform;
  const { kind, key } = partOf(S.sel);
  /** @type {string[]} */
  const tiles = [];
  /** @type {string[]} */
  const acts = [];
  let head = '', extra = '';
  if (kind === 'tier' && key) {
    const t = tierOf(D, key), v = valuesOf(S, D, key), fs = foundOn(S, D, key), pods = podsOf(S, D, key), m = monthOf(S, D, key);
    head = headOf({ glyph: t.glyph, pic: picHtml(D, t.art, t.glyph, 'medal-img'), title: t.word, sub: t.holds, tone: worst(fs) === 'danger' ? 'red' : worst(fs) === 'warn' ? 'amber' : 'blue', chips: fs.map((/** @type {any} */ r) => findingChip(D, r)) });
    for (const s of t.settings.filter((/** @type {any} */ x) => inForce(x, v))) {
      const art = s.choices.find((/** @type {any} */ c) => c.value === v[s.id])?.art ?? s.art;
      tiles.push(tile(`s-${s.id}`, { word: s.word, glyph: 'sliders', ...(art ? { pic: picHtml(D, art, 'sliders') } : {}), value: wordOf(s, v[s.id]), sub: s.object, pop: `${s.object}\n${s.field}\n\n${S.G.set[key]?.[s.id] !== undefined ? W.applied : s.read ? fill(W.read, { read: s.read, command: D.kinds.areas.gcp.reads[0], at: P.readAt ?? '—' }) : W.stated}`, go: { gedit: 'gcp-scale', tier: key } }));
    }
    if (t.pods) tiles.push(tile('t-pods', { word: T.pods, glyph: 'cube', value: pods.length ? fill(W.pods, { n: pods.length, cpu: pods[0].cpu, memory: pods[0].memory }) : W.podsNone, sub: pods.length ? fill(W.kernelsIn, { n: pods[0].kernels.length, roles: [...new Set(pods[0].kernels.map((k) => k.role))].join(', ') }) : W.podsNoneSub, go: pods.length ? { sel: `pod:${pods[0].id}` } : { gedit: 'gcp-scale', tier: key } }));
    if (m != null) tiles.push(tile('t-month', { word: T.month, glyph: 'calc', value: usd(m), go: costsArea(D) ? { area: costsArea(D), sel: `tier:${key}` } : undefined, sub: m == null ? undefined : t.pods ? fill(T.monthPods, { hour: usd2(pods.reduce((a, p) => a + podHour(D, p.cpu, p.memory, key === 'request'), 0)) }) : T.monthFixed, pop: fill(T.monthPop, { vcpu: D.scale.bill.prices.vcpuHour.value, gib: D.scale.bill.prices.gibHour.value, from: D.scale.bill.prices.vcpuHour.from }) }));
    if (S.G.receipts[key]) tiles.push(receiptTile(D, S.G.receipts[key]));
    if (t.today) tiles.push(todayTile(D, key, t.today));
    tiles.push(...listTiles(S, D, t.classes, t.stages, t.capabilities));
    if (t.settings.length) acts.push(act(D, 'gcp-scale', { gedit: 'gcp-scale', tier: key }, { primary: !fs.length }));
    const st = S.X.staged.find((/** @type {any} */ c) => c.area === 'gcp' && c.key === key);
    if (st) acts.push(btn('act:apply', { apply: st.id }, `${icon(D.surface.engineering.actions.apply.glyph)}<span>${esc(D.surface.engineering.actions.apply.word)}</span>`, 'act primary', !(st.pre && st.pre.digest === st.digest && st.pre.ok)));
  } else if (kind === 'pod' && key) {
    const t = tiersOf(D).find((x) => podsOf(S, D, x.id).some((p) => p.id === key)), p = podsOf(S, D, t.id).find((x) => x.id === key);
    head = headOf({ glyph: 'cube', pic: picHtml(D, t.art, 'cube', 'medal-img'), title: p.id, sub: fill(W.podSub, { tier: t.word, zone: p.zone + 1, cpu: p.cpu, memory: p.memory }), tone: 'blue' });
    for (const r of [...new Set(p.kernels.map((k) => k.role))]) {
      const ks = p.kernels.filter((k) => k.role === r), R = P.roles.find((/** @type {any} */ x) => x.role === r);
      tiles.push(rowTile(`p-${r}`, { word: r, glyph: 'blocks', sub: `${fill(W.kernels, { n: ks.length })} · ${fill(W.rolePop, { role: r, ms: R?.answerTimeoutMs ?? '—' })}`, items: [...new Set(ks.map((k) => k.lang))].map((l) => { const Lg = D.scale.languages[l] ?? { word: l, glyph: 'braces' }, n = ks.filter((k) => k.lang === l).length; return { id: l, pic: picHtml(D, Lg.art, Lg.glyph ?? 'braces'), n, word: Lg.word, pop: fill(W.langPop, { n, lang: Lg.word, role: r }), go: { sel: `pod:${p.id}` } }; }) }));
    }
    tiles.push(tile('p-hour', { word: T.hour, glyph: 'calc', value: usd2(podHour(D, p.cpu, p.memory, t.id === 'request')), sub: T.hourSub }));
    tiles.push(tile('p-tier', { word: T.tier, glyph: t.glyph, pic: t.art ? picHtml(D, t.art, t.glyph, `tone-plain`) : undefined, value: t.word, go: { sel: `tier:${t.id}` } }));
  } else if (kind === 'class' && key) {
    const k = D.scale.classes.find((/** @type {any} */ x) => x.id === key), now = classNow(S, D, k), V = W.verdict[now.verdict];
    head = headOf({ glyph: k.glyph, title: `${k.id} · ${k.word}`, sub: k.sli, tone: V.tone === 'danger' ? 'red' : V.tone === 'ok' ? 'green' : 'blue' });
    tiles.push(tile('k-objective', { word: T.objective, glyph: 'target', value: k.objective, sub: k.window }));
    tiles.push(tile('k-now', { word: now.by === 'load' ? fill(W.by.load, { phase: phaseOf(S).word }) : W.by[now.by], glyph: V.glyph, value: `${V.word}${now.value == null ? '' : ` · ${valueOf(k, now.value)}`}`, sub: now.by === 'load' ? W.loadNote[k.id] ?? undefined : k.today?.note, tone: V.tone, pop: now.by === 'load' ? W.loadNote[k.id] ?? V.word : k.today?.note ?? k.observed }));
    tiles.push(tile('k-observed', { word: T.observed, glyph: 'measure', value: cut(k.observed, 300, 10), pop: k.observed }));
    if (S.G.load) for (const p of S.G.load.phases) { const c = p.classes[k.id]; if (c) { const Vp = W.verdict[c.verdict]; tiles.push(tile(`k-load:${p.id}`, { word: p.word, glyph: p.glyph, value: `${Vp.word} · ${k.id === 'R' ? fill(W.load.inFlight, { n: c.value.toFixed(1) }) : valueOf(k, c.value)}`, tone: Vp.tone, go: { phase: p.id } })); } }
    tiles.push(rowTile('k-tiers', { word: T.tiers, glyph: 'cluster', items: k.tiers.map((/** @type {string} */ id) => tierIcon(S, D, id)) }));
    tiles.push(...listTiles(S, D, [], k.stages, []));
    acts.push(act(D, 'gcp-load', { gedit: 'gcp-load' }, { primary: !S.G.load }));
    extra = loadView(S, D);
  } else if (kind === 'stage' && key) {
    const st = D.scale.stages[Number(key)], ok = stageMet(S, D, st), V = W.stage[stageState(S, D, st)];
    head = headOf({ glyph: st.glyph, title: `${fill(W.stageN, st)} · ${st.word}`, sub: st.work, tone: ok ? 'green' : 'blue', chips: [chipOf(`state:${V.word}`, V.glyph, V.word, ok ? 'st-active' : 'sev-info', st.exit)] });
    tiles.push(tile('st-exit', { word: T.exit, glyph: 'target', value: cut(st.exit, 300, 10), pop: st.exit, tone: ok ? 'ok' : 'plain' }));
    tiles.push(...conditionTiles(S, D, st.met, 0));
    if (conditionsOf(st.met).some((c) => c.fact === 'elsewhere')) tiles.push(tile('st-elsewhere', { word: W.factWord, glyph: 'external', value: fill(W.facts.elsewhere, { repos: st.repos.join(', ') }), sub: W.elsewhereSub, tone: 'info' }));
    tiles.push(tile('st-features', { word: T.features, glyph: 'contract', value: String(st.features.length), sub: cut(st.features[0] ?? '', 200, 10), pop: st.features.join('\n') }));
    tiles.push(...listTiles(S, D, st.classes, [], st.capabilities));
    if (st.met.fact === 'load-run' || st.capabilities.includes('run-declared-load-test')) acts.push(act(D, 'gcp-load', { gedit: 'gcp-load' }, { primary: !ok }));
    if (st.met.fact === 'service-active') acts.push(act(D, 'service', { go: 'catalogue' }, { primary: !ok }));
    if (S.G.load && st.capabilities.includes('run-declared-load-test')) extra = loadView(S, D);
  } else if (kind === 'gcap' && key) {
    const C = capOf(S, D, key), St = D.surface.engineering.status[C.status];
    head = headOf({ glyph: St.glyph, pic: C.art ? picHtml(D, C.art, St.glyph, 'medal-img') : undefined, title: key, sub: C.does, tone: C.status === 'exists' ? 'green' : 'blue' });
    tiles.push(capTile(D, key));
    if (C.today) tiles.push(tile('gc-today', { word: D.surface.engineering.today, glyph: 'history', value: cut(C.today, 300, 10), pop: C.today }));
    if (C.feature) tiles.push(tile('gc-feature', { word: T.feature, glyph: 'contract', value: C.feature }));
    extra += specLinkOf(S, D, specOf(S, D, key));
    const ts = tiersOf(D).filter((x) => x.capabilities.includes(key)), sts = D.scale.stages.filter((/** @type {any} */ x) => x.capabilities.includes(key));
    if (C.art) tiles.push(tile('gc-provider', { word: T.provider, glyph: 'plug', pic: picHtml(D, C.art, 'plug'), value: C.art, sub: artWord(D, C.art), pop: fill(W.providerToday, { d: artWord(D, C.art) }) }));
    if (ts.length) tiles.push(rowTile('gc-tiers', { word: T.tiers, glyph: 'cluster', items: ts.map((t) => tierIcon(S, D, t.id)) }));
    tiles.push(...listTiles(S, D, [], sts.map((/** @type {any} */ st) => st.n), []));
  } else {
    // Google Cloud itself: the cluster, its Pods, what it costs, what it finds, how its classes and stages stand.
    const fs = findingsAll(S, D), next = nextStage(S, D);
    const pods = tiersOf(D).reduce((a, t) => a + podsOf({ ...S, G: { ...S.G, at: null } }, D, t.id).length, 0);
    const met = D.scale.classes.filter((/** @type {any} */ k) => ['met', 'derived'].includes(classNow({ ...S, G: { ...S.G, at: null } }, D, k).verdict)).length;
    head = headOf({ glyph: 'cloud', pic: picHtml(D, D.kinds.areas.gcp.art, 'cloud', 'medal-img'), title: W.title, sub: D.kinds.areas.gcp.about, tone: 'blue' });
    tiles.push(tile('o-cluster', { word: T.cluster, glyph: 'cluster', value: P.cluster.cluster, sub: fill(T.clusterSub, { region: P.cluster.region, mode: P.cluster.mode, version: valuesOf(S, D, 'cluster').version }), go: { sel: 'tier:cluster' }, pop: `${P.cluster.project} · ${P.cluster.region}\n${P.cluster.origin}\n${fill(T.revision, { n: P.cluster.revision })}` }));
    tiles.push(tile('o-pods', { word: T.pods, glyph: 'cube', value: String(pods), sub: fill(T.podsSub, { kernels: allKernels(D).length }), go: { sel: 'tier:request' } }));
    tiles.push(tile('o-month', { word: T.month, glyph: 'calc', value: usd(platformMonth(S, D)), go: costsArea(D) ? { area: costsArea(D) } : undefined, sub: fill(T.monthSub, { floor: D.scale.bill.floor }), pop: tiersOf(D).filter((t) => monthOf(S, D, t.id) != null).map((t) => `${t.word}: ${usd(/** @type {number} */ (monthOf(S, D, t.id)))}`).join('\n') }));
    tiles.push(tile('o-found', { word: T.found, glyph: 'finding', value: String(fs.length), sub: fill(T.foundSub, { danger: fs.filter((/** @type {any} */ f) => f.severity === 'danger').length, warn: fs.filter((/** @type {any} */ f) => f.severity === 'warn').length }), tone: fs.some((/** @type {any} */ f) => f.severity === 'danger') ? 'danger' : fs.length ? 'warn' : 'ok', go: fs[0] ? { sel: `tier:${fs[0].on[0]}` } : undefined, pop: fs.map((/** @type {any} */ f) => `${f.short}: ${f.title}`).join('\n') || T.foundNone }));
    tiles.push(tile('o-classes', { word: T.classes, glyph: 'gauge', value: fill(T.classesValue, { met, n: D.scale.classes.length }), sub: W.by.staging, tone: met === D.scale.classes.length ? 'ok' : 'warn', go: { sel: `class:${D.scale.classes[0].id}` } }));
    tiles.push(tile('o-next', { word: T.next, glyph: 'stages', value: next ? `${fill(W.stageN, next)} · ${next.word}` : T.allMet, sub: next ? cut(next.exit, 300, 10) : undefined, go: next ? { sel: `stage:${next.n}` } : undefined }));
    tiles.push(tile('o-load', { word: T.load, glyph: 'measure', value: S.G.load ? fill(T.loadRan, { cost: S.G.load.cost.word }) : T.loadNone, sub: T.loadSub, go: { gedit: 'gcp-load' } }));
    const st = S.X.staged.filter((/** @type {any} */ c) => c.area === 'gcp');
    tiles.push(tile('o-staged', { word: D.surface.engineering.legend.staged, glyph: 'proposal', value: String(st.length), sub: st.map((/** @type {any} */ c) => c.full).join(', ') || D.surface.engineering.tiles.stagedNone, go: { panel: 'changes' } }));
    acts.push(act(D, 'gcp-load', { gedit: 'gcp-load' }, { primary: !S.G.load }));
    const within = Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.within === S.area && D.kinds.areas[k].kind === 'files');
    if (within) acts.push(act(D, 'opentofu', { area: within }));
    const costs = Object.keys(D.kinds.areas).find((k) => D.kinds.areas[k]?.within === S.area && D.kinds.areas[k].kind === 'estimate');
    if (costs) acts.push(act(D, 'estimate', { area: costs }));
    extra = loadView(S, D);
  }
  const ed = S.editor ? gcpEditorOf(S, D) : '';
  return `<section class="lens eg-lens gp-lens" aria-label="${esc(D.surface.lens.aria)}">${head}${extra}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}</section>`;
}

// ------------------------------------------------------------------ editors

/** The values a tier's editor opens with: as they stand, or as a repair sets them. @param {any} S @param {any} D @param {string} tier @param {any} [set] */
const formOfTier = (S, D, tier, set = {}) => ({ ...valuesOf(S, D, tier), ...set });

/** The editor open on Google Cloud. @param {any} S @param {any} D */
export function gcpEditorOf(S, D) {
  const W = D.surface.gcp, E = W.editors, ed = S.editor, f = S.form ?? {};
  const h = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const foot = (/** @type {string} */ inner) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${inner}</div>`;
  if (ed.id === 'gcp-load') {
    const cost = costOf(D, f.cost ?? S.G.cost);
    const loads = D.scale.load.loads.map((/** @type {any} */ l) => `<li>${icon(l.glyph)}<b>${esc(l.word)}</b><span>${esc(fill(W.load.rps, { n: rpsOf(D, l) < 10 ? rpsOf(D, l).toFixed(2) : num(rpsOf(D, l)) }))}</span></li>`).join('');
    return `<div class="editor eg-editor gp-editor" data-editor="gcp-load">${h(E.load.title, 'measure')}<p class="ed-note">${icon('info')}${esc(fill(E.load.note, D.scale.load.users))}</p><div class="eg-cols"><div class="eg-col"><div class="fld"><span>${esc(E.load.cost)}</span>${choices(S, 'cost', D.scale.load.costs.map((/** @type {any} */ c) => ({ value: c.id, word: c.word })))}</div><p class="ed-note">${icon(cost.kind === 'measured' ? 'measure' : 'target')}${esc(fill(E.load.costIs, { s: secs(cost.seconds), cpu: secs(cost.cpuSeconds), kind: W.kinds[cost.kind] }))}</p><ul class="gp-loads">${loads}</ul></div><div class="eg-col">${stepsOf(S, D, { area: 'gcp', verb: 'load' }, { checked: true, pre: false })}${foot(btn('run', { gload: true }, `${icon('play')}<span>${esc(E.load.run)}</span>`, 'act primary'))}</div></div></div>`;
  }
  // A tier's settings, each a row of choices; beside them what the change would do: its plan, the findings it would stand on, its cost.
  const tier = ed.key, t = tierOf(D, tier), was = valuesOf(S, D, tier);
  const now = Object.fromEntries(t.settings.map((/** @type {any} */ s) => [s.id, f[s.id] === undefined ? was[s.id] : f[s.id]]));
  const fields = t.settings.filter((/** @type {any} */ s) => inForce(s, now)).map((/** @type {any} */ s) => `<div class="fld gp-fld${now[s.id] !== was[s.id] ? ' changed' : ''}"><span>${esc(s.word)}<small>${esc(`${s.object} · ${s.field}`)}</small></span>${picChoices(S, D, s.id, s.choices)}</div>`).join('');
  const plan = tierPlanOf(D, tier, was, now);
  const c = scaleChange(S, D, tier, now);
  const held = !!ed.pre && ed.pre.digest === c.digest, stale = !!ed.pre && !held;
  const found = findingsOn(S, D, tier, now);
  const wasM = monthOf(S, D, tier), nowM = monthOf({ ...S, G: { ...S.G, set: { ...S.G.set, [tier]: now } } }, D, tier);
  const PW = D.surface.engineering.plan;
  const planList = plan.length ? `<ul class="eg-pre-rows gp-plan">${plan.map((r) => `<li class="op-${r.op}">${icon(PW[r.op].glyph)}<b>${esc(`${PW[r.op].mark} ${r.addr}`)}</b><span>${esc(r.settings.map((s) => `${s[0]}: ${s[1]} → ${s[2]}`).join(' · '))}</span></li>`).join('')}</ul>` : `<p class="ed-note">${icon('equal')}${esc(E.scale.same)}</p>`;
  const foundList = found.length ? `<ul class="ac-would">${found.map((/** @type {any} */ r) => `<li class="sev-${r.severity}">${icon(D.checks.severity[r.severity].glyph)}<b>${esc(r.short)}</b><span>${esc(r.title)}</span></li>`).join('')}</ul>` : `<p class="ed-note eg-ok">${icon('check-circle')}${esc(E.scale.none)}</p>`;
  const cost = wasM != null || nowM != null ? `<p class="ed-note gp-cost">${icon('calc')}${esc(fill(E.scale.cost, { was: wasM == null ? '—' : usd(wasM), now: nowM == null ? '—' : usd(nowM) }))}</p>` : '';
  const pre = ed.pre ? (stale ? `<p class="ed-note eg-stale">${icon('stale')}${esc(D.surface.engineering.editors.stale)}</p>` : `<div class="ac-run eg-pre" data-t="preflight"><p class="ac-run-h">${icon('rehearsal')}<b>${esc(E.scale.planned)}</b><span>${esc(fill(D.surface.engineering.pre.sub, { run: ed.pre.run.slice(0, 8), ms: ed.pre.ms }))}</span></p><p class="ed-note ${ed.pre.ok ? 'eg-ok' : 'eg-stale'}">${icon(ed.pre.ok ? 'check-circle' : 'refused')}${esc(ed.pre.ok ? E.scale.planOk : fill(E.scale.planNo, { list: found.filter((/** @type {any} */ r) => r.severity === 'danger').map((/** @type {any} */ r) => r.short).join(', ') }))}</p>${ed.pre.simulated ? `<p class="ed-note">${icon('info')}${esc(D.surface.engineering.pre.simulated)}</p>` : ''}</div>`) : '';
  const steps = stepsOf(S, D, { area: 'gcp', verb: t.verb }, { checked: !found.some((/** @type {any} */ r) => r.severity === 'danger'), pre: held });
  const pass = held && ed.pre.ok;
  const last = foot(`${btn('plan', { gplan: true }, `${icon('rehearsal')}<span>${esc(E.scale.plan)}</span>`, `act${pass ? '' : ' primary'}`, !plan.length)}${btn('stage', { gstage: true }, `${icon('proposal')}<span>${esc(D.surface.engineering.editors.stage)}</span>`, `act${pass ? ' primary' : ''}`, !pass)}`);
  return `<div class="editor eg-editor gp-editor" data-editor="gcp-scale">${h(fill(E.scale.title, { tier: t.word }), 'sliders')}<p class="ed-note">${icon('info')}${esc(E.scale.note)}</p><div class="eg-cols"><div class="eg-col">${fields}</div><div class="eg-col"><h4 class="gp-h">${esc(E.scale.changes)}</h4>${planList}${foundList}${cost}${pre}${steps}${last}</div></div></div>`;
}

// ------------------------------------------------------------------ the one step for Google Cloud's commands

/**
 * Google Cloud's commands: open a tier's editor (or a finding's repair), plan, stage and apply a tier's change, run the load test and show
 * a load. A plan, an apply and a load test carry `ran`, the run's answer, when the page admitted the command (js/engineering-runs.js ranOf);
 * without it they are the design's simulation, which the scene replays use and the page never sends. Returns the next state, or null when the
 * command is not one of theirs.
 * @param {any} S the state before (toast cleared, counted) @param {any} c @param {any} D
 */
export function gcpStep(S, c, D) {
  const Tw = D.surface.gcp.toasts;
  if (c.gedit === 'gcp-scale') return { ...S, view: 'area', area: S.area ?? 'gcp', sel: `tier:${c.tier}`, editor: { id: 'gcp-scale', key: c.tier, pre: null }, panel: null, form: formOfTier(S, D, c.tier) };
  if (c.gedit === 'gcp-load') return { ...S, editor: { id: 'gcp-load', key: null, pre: null }, panel: null, form: { cost: S.G.cost } };
  if (c.repair) {
    const r = D.scale.rules.find((/** @type {any} */ x) => x.id === c.repair);
    if (!r) return S;
    return { ...S, sel: `tier:${r.repair.tier}`, editor: { id: 'gcp-scale', key: r.repair.tier, pre: null }, panel: null, form: formOfTier(S, D, r.repair.tier, r.repair.set) };
  }
  if (c.gplan) {
    const t = tierOf(D, S.editor.key);
    const ch = scaleChange(S, D, t.id, S.form);
    const pre = planRun(S, D, ch, c.ran ?? null);
    return { ...S, editor: { ...S.editor, pre }, toast: fill(pre.ok ? Tw.planned : Tw.planNo, { n: pre.plan.length, ms: pre.ms }) };
  }
  if (c.gstage) {
    const ch = scaleChange(S, D, S.editor.key, S.form);
    if (!S.editor.pre || S.editor.pre.digest !== ch.digest || !S.editor.pre.ok) return S;
    const next = stageChange(S, { ...ch, pre: S.editor.pre });
    return { ...next, editor: null, form: {}, sel: `tier:${ch.key}`, toast: fill(D.surface.engineering.toasts.staged, { n: next.X.staged.length + S.changes.length }) };
  }
  if (c.apply && S.X.staged.find((/** @type {any} */ x) => x.id === c.apply)?.area === 'gcp') {
    const ch = S.X.staged.find((/** @type {any} */ x) => x.id === c.apply);
    const { S: next, receipt } = applyScale(S, D, c.apply, c.ran ?? null);
    return { ...next, view: 'area', area: 'gcp', sel: `tier:${ch.key}`, panel: null, editor: null, form: {}, toast: receipt?.ok ? fill(Tw.applied, { full: ch.full, n: receipt.plan.length }) : fill(Tw.refused, { full: ch.full, code: receipt?.code ?? '' }) };
  }
  if (c.gload) {
    const L = loadTest(S, D, S.form.cost ?? S.G.cost, c.ran ?? null);
    return { ...S, G: { ...S.G, load: L, at: L.phases.length - 1, cost: L.cost.id }, editor: null, form: {}, toast: fill(Tw.loaded, { n: L.phases.length, cost: L.cost.word }) };
  }
  if (c.phase !== undefined) {
    if (!S.G.load) return S;
    const at = c.phase == null ? null : S.G.load.phases.findIndex((/** @type {any} */ p) => p.id === c.phase);
    return { ...S, G: { ...S.G, at: at != null && at < 0 ? null : at } };
  }
  return null;
}

// ------------------------------------------------------------------ the trail and the popups

/** The word the trail shows for what is open on Google Cloud. @param {any} S @param {any} D */
export function gcpCrumbOf(S, D) {
  const { kind, key } = partOf(S.sel);
  if (kind === 'tier') return tierOf(D, key ?? '')?.word ?? key;
  if (kind === 'class') return `${key} · ${D.scale.classes.find((/** @type {any} */ x) => x.id === key)?.word ?? ''}`;
  if (kind === 'stage') return `${fill(D.surface.gcp.stageN, { n: key })} · ${D.scale.stages[Number(key)]?.word ?? ''}`;
  return key ?? '';
}

/** The popup a part of Google Cloud's canvas opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function gcpPopupOf(S, D, t) {
  if (unreadOf(D, S.area)) return areaPopupOf(S, D, t);
  const W = D.surface.gcp, Pp = D.surface.popup;
  const { kind, key } = partOf(t);
  /** @type {[string, string][]} */
  const rows = [];
  let title = key ?? '', g = 'info';
  /** @type {string | undefined} */
  let art;
  /** @type {string[]} */
  const notes = [];
  if (kind === 'tier' && key) {
    const tr = tierOf(D, key), v = valuesOf(S, D, key);
    title = tr.word; g = tr.glyph; art = tr.art;
    for (const s of tr.settings.filter((/** @type {any} */ x) => inForce(x, v))) rows.push([s.word, wordOf(s, v[s.id])]);
    const m = monthOf(S, D, key);
    if (m != null) rows.push([W.tiles.month, usd(m)]);
    rows.push([W.tiles.classes, tr.classes.join(', ') || '—'], [W.from, tr.from]);
    for (const r of foundOn(S, D, key)) notes.push(`<p class="sev-${r.severity}">${icon(D.checks.severity[r.severity].glyph)}${esc(r.title)}</p>`);
  } else if (kind === 'pod' && key) {
    const tr = tiersOf(D).find((x) => podsOf(S, D, x.id).some((p) => p.id === key));
    const p = tr ? podsOf(S, D, tr.id).find((x) => x.id === key) : null;
    if (!p || !tr) return '';
    title = p.id; g = 'cube';
    rows.push([W.tiles.tier, tr.word], [W.zoneWord, String(p.zone + 1)], [W.tiles.size, `${p.cpu} vCPU · ${p.memory} GiB`], [W.tiles.kernels, [...new Set(p.kernels.map((k) => k.role))].map((r) => `${r} ${p.kernels.filter((k) => k.role === r).length}`).join('\n')]);
  } else if (kind === 'class' && key) {
    const k = D.scale.classes.find((/** @type {any} */ x) => x.id === key), now = classNow(S, D, k);
    title = `${k.id} · ${k.word}`; g = k.glyph;
    rows.push([W.tiles.objective, k.objective], [W.tiles.window, k.window], [W.verdictWord, `${W.verdict[now.verdict].word}${now.value == null ? '' : ` · ${valueOf(k, now.value)}`}`], [W.tiles.sli, k.sli]);
  } else if (kind === 'stage' && key) {
    const st = D.scale.stages[Number(key)];
    title = `${fill(W.stageN, st)} · ${st.word}`; g = st.glyph;
    rows.push([W.tiles.exit, st.exit], [W.tiles.repos, st.repos.join(', ')], [W.tiles.after, st.after.length ? st.after.map((/** @type {number} */ n) => fill(W.stageN, { n })).join(', ') : '—']);
  } else if (kind === 'gcap' && key) {
    const C = capOf(S, D, key);
    title = key; g = D.surface.engineering.status[C.status].glyph; art = C.art;
    rows.push([W.tiles.status, D.surface.engineering.status[C.status].word], [W.tiles.where, D.surface.engineering.where[C.where]], [Pp.meaning, C.does]);
    if (C.today) rows.push([D.surface.engineering.today, C.today]);
  } else if (kind === 'tf' && key) return areaPopupOf(S, D, `file:${key}`);
  else return '';
  if (art) rows.push([W.pictured, artWord(D, art)]);
  return `<b>${picHtml(D, art, g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${notes.join('')}<em>${esc(Pp.open)}</em>`;
}
