// @ts-check
/**
 * The scenario circuit blueprint, laid out from a circuit: Given on the left, the declared providers over their slots (the call boxes), the
 * event, the execution lane in pages of operations with each model role's chip under the step that dispatches it, Then on the right, and the
 * observation band beneath, as the platform draws it. Every size is look.json `layout`, in the drawing's own units. A pure function: the
 * workbench lays a circuit out again after every edit, so an added part takes its place and a removed one stays drawn as a ghost.
 */
import { live } from '../../sej/js/model.js';
import { KERNELS, kernelOfProvider } from '../../sej/js/kernels.js';

/** @typedef {{ t: string, kind: string, key: string | null, x: number, y: number, w: number, h: number, state?: string | null, item?: any }} Part */
/** @typedef {{ from: string, to: string, d: string, tone: string, kind: string }} Wire */

/** A port's short name: what follows the capability's own id. @param {string} port @param {string} cap */
export const shortPort = (port, cap) => (port.startsWith(`${cap}-`) ? port.slice(cap.length + 1) : port);

/** An orthogonal route with rounded corners through the points given. @param {number[][]} pts @param {number} r */
function route(pts, r) {
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  if (p.length < 2) return '';
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i += 1) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const k = Math.min(r, l1 / 2, l2 / 2);
    const s = [b[0] - ((b[0] - a[0]) / (l1 || 1)) * k, b[1] - ((b[1] - a[1]) / (l1 || 1)) * k];
    const e = [b[0] + ((c[0] - b[0]) / (l2 || 1)) * k, b[1] + ((c[1] - b[1]) / (l2 || 1)) * k];
    d += ` L${s[0].toFixed(1)},${s[1].toFixed(1)} Q${b[0]},${b[1]} ${e[0].toFixed(1)},${e[1].toFixed(1)}`;
  }
  const z = p[p.length - 1];
  return `${d} L${z[0]},${z[1]}`;
}

/** Place boxes of width w along a line near their wanted centres, in order, no two closer than gap, all within [lo, hi]. @param {{want: number}[]} items @param {number} w @param {number} gap @param {number} lo @param {number} hi */
function spread(items, w, gap, lo, hi) {
  const order = [...items].sort((a, b) => a.want - b.want);
  let x = lo;
  for (const it of order) { /** @type {any} */ (it).x = Math.max(x, it.want - w / 2); x = /** @type {any} */ (it).x + w + gap; }
  const over = x - gap - hi;
  if (over > 0) for (const it of order) /** @type {any} */ (it).x = Math.max(lo, /** @type {any} */ (it).x - over);
  for (let i = order.length - 2; i >= 0; i -= 1) {
    const a = /** @type {any} */ (order[i]), b = /** @type {any} */ (order[i + 1]);
    if (a.x + w + gap > b.x) a.x = b.x - w - gap;
  }
}

/**
 * Lay one circuit out.
 * @param {any} c the circuit, as staged
 * @param {any[]} roles its model roles
 * @param {any} L look.json layout
 * @param {{ edit?: boolean, kernels?: any, kernel?: string | null }} [o] kernels: the runtime kernels and each provider's profile (sej/js/kernels.js
 *   kernelsOf; the engine's sej/data/kernels.json where none is given). Every provider is wired to the kernel that runs it (kernelOfProvider):
 *   the one its profile names, else the run's kernel (kernel, else the first the host keeps), and the kernels stand in a row of their own over
 *   the providers (the shared plan's decision 11). No circuit is laid out without them.
 */
export function layoutCircuit(c, roles, L, o = {}) {
  const edit = o.edit ?? true;
  /** @type {Part[]} */
  const parts = [];
  /** @type {Wire[]} */
  const wires = [];
  const P = L.pad, TOP = P + L.head;
  const ops = c.operations ?? [];
  const roleAtOp = (/** @type {string} */ name) => roles.find((r) => r.ops[r.ops.length - 1] === name);
  const hasModels = roles.length > 0;

  // The execution lane: pages of operations side by side.
  const per = L.lane.per, pages = Math.max(1, Math.ceil((ops.length + (edit ? 1 : 0)) / per));
  const opRow = L.op.h + (hasModels ? L.model.gap + L.model.h : 0);
  const pageH = L.lane.head + L.lane.pad * 2 + opRow + L.lane.foot;
  /** @type {{x: number, w: number, from: number, to: number}[]} */
  const pageBoxes = [];
  let laneW = 0;
  for (let p = 0; p < pages; p += 1) {
    const from = p * per, to = Math.min(ops.length, from + per);
    const n = to - from + (edit && p === pages - 1 ? 1 : 0);
    const w = L.lane.pad * 2 + n * L.op.w + Math.max(0, n - 1) * L.op.gap - (edit && p === pages - 1 ? L.op.w - L.add.w : 0);
    pageBoxes.push({ x: laneW, w: Math.max(w, L.lane.least), from, to });
    laneW += Math.max(w, L.lane.least) + (p < pages - 1 ? L.lane.gap : 0);
  }
  const provs = c.providers ?? [], slots = c.slots ?? [];
  const span = (/** @type {number} */ n, /** @type {number} */ w, /** @type {number} */ g) => n * w + Math.max(0, n - 1) * g;
  // The kernels that run the providers, one for each, in the order the providers first name them: a provider's profile's, else the run's.
  const KS = o.kernels ?? KERNELS;
  const kernelOf = (/** @type {string} */ id) => kernelOfProvider(KS, id, o.kernel)?.kernel ?? null;
  // A provider bound under several kernels (its profile's kernels, each by an implementation in its language) stands under each of them.
  const kernelsOfProv = (/** @type {string} */ id) => { const own = (KS?.profiles?.[id]?.kernels ?? []).filter((/** @type {string} */ k) => (KS?.kernels ?? []).some((/** @type {any} */ x) => x.id === k)); return own.length ? own : [kernelOf(id)].filter(Boolean); };
  const kernelIds = [...new Set(provs.filter(live).flatMap((/** @type {any} */ p) => kernelsOfProv(p.id)))];
  const kernelBand = kernelIds.length ? L.kernel.h + L.kernel.rise : 0;
  const midW = Math.max(laneW, span(provs.length, L.provider.w, L.provider.gap), span(slots.length, L.slot.w, L.slot.gap), span(kernelIds.length, L.kernel.w, L.kernel.gap), L.middle.least);
  const mx = P + L.given.w + L.gap, W = mx + midW + L.gap + L.then.w + P;

  const kernelY = TOP + L.middle.top, provY = kernelY + kernelBand, slotY = provY + L.provider.h + L.slot.rise, eventY = slotY + L.slot.h + L.event.rise;
  const laneY = eventY + L.event.h + L.lane.rise, laneX = mx + (midW - laneW) / 2;
  const opY = laneY + L.lane.head + L.lane.pad;

  // Operations.
  /** @type {Record<string, Part>} */
  const opAt = {};
  ops.forEach((op, i) => {
    const p = Math.floor(i / per), j = i - p * per;
    const x = laneX + pageBoxes[p].x + L.lane.pad + j * (L.op.w + L.op.gap);
    const part = { t: `operation:${op.name}`, kind: 'operation', key: op.name, x, y: opY, w: L.op.w, h: L.op.h, state: op._state ?? null, item: op, n: i + 1 };
    parts.push(part);
    opAt[op.name] = part;
    const role = roleAtOp(op.name);
    if (role) parts.push({ t: `model:${role.id}`, kind: 'model', key: role.id, x: x + (L.op.w - L.model.w) / 2, y: opY + L.op.h + L.model.gap, w: L.model.w, h: L.model.h, state: role._state ?? null, item: role });
  });
  if (edit) {
    const p = pages - 1, j = ops.length - p * per;
    parts.push({ t: 'add:operation', kind: 'add', key: 'operation', x: laneX + pageBoxes[p].x + L.lane.pad + j * (L.op.w + L.op.gap), y: opY + (L.op.h - L.add.h) / 2, w: L.add.w, h: L.add.h });
  }
  const lanes = pageBoxes.map((b, p) => ({ t: `page:${p + 1}`, kind: 'page', key: String(p + 1), x: laneX + b.x, y: laneY, w: b.w, h: pageH, from: b.from, to: b.to, of: ops.length, page: p + 1, pages }));

  // Slots over the operations that call through them; providers over the slots they serve.
  const centre = (/** @type {Part} */ q) => q.x + q.w / 2;
  const slotItems = slots.map((s, i) => {
    const users = ops.filter((op) => op.slot === s.id).map((op) => opAt[op.name]);
    return { s, users, want: users.length ? users.reduce((a, q) => a + centre(q), 0) / users.length : mx + midW + i };
  });
  spread(slotItems, L.slot.w, L.slot.gap, mx, mx + midW);
  /** @type {Record<string, Part>} */
  const slotAt = {};
  for (const it of slotItems) {
    const first = ops.findIndex((op) => op.slot === it.s.id);
    const part = { t: `slot:${it.s.id}`, kind: 'slot', key: it.s.id, x: /** @type {any} */ (it).x, y: slotY, w: L.slot.w, h: L.slot.h, state: it.s._state ?? null, item: it.s, n: first + 1 };
    parts.push(part);
    slotAt[it.s.id] = part;
  }
  const serves = (/** @type {any} */ op, /** @type {string} */ id) => op.provider === id || op.calls === id;
  const provItems = provs.map((p, i) => {
    const bound = ops.filter((op) => serves(op, p.id) && slotAt[op.slot]).map((op) => slotAt[op.slot]);
    const via = bound.length ? bound : slots.filter((s) => p.via && s.platform === p.via).map((s) => slotAt[s.id]);
    return { p, want: via.length ? via.reduce((a, q) => a + centre(q), 0) / via.length : mx + midW + i, count: ops.filter((op) => live(op) && serves(op, p.id)).length };
  });
  spread(provItems, L.provider.w, L.provider.gap, mx, mx + midW);
  /** @type {Record<string, Part>} */
  const provAt = {};
  for (const it of provItems) {
    const runs = live(it.p) ? kernelOfProvider(KS, it.p.id, o.kernel) : null;
    const part = { t: `provider:${it.p.id}`, kind: 'provider', key: it.p.id, x: /** @type {any} */ (it).x, y: provY, w: L.provider.w, h: L.provider.h, state: it.p._state ?? null, item: it.p, count: it.count, kernel: runs?.kernel ?? null, through: runs?.through ?? null, kernels: live(it.p) ? kernelsOfProv(it.p.id) : [] };
    parts.push(part);
    provAt[it.p.id] = part;
  }
  // The kernels, in a row over the providers, each over the providers it runs.
  /** @type {Record<string, Part>} */
  const kernelAt = {};
  const kernelItems = kernelIds.map((/** @type {string} */ id, i) => {
    const users = provs.filter((/** @type {any} */ p) => live(p) && kernelsOfProv(p.id).includes(id));
    return { id, users, want: users.length ? users.reduce((a, /** @type {any} */ p) => a + centre(provAt[p.id]), 0) / users.length : mx + midW + i };
  });
  spread(kernelItems, L.kernel.w, L.kernel.gap, mx, mx + midW);
  for (const it of kernelItems) {
    const part = { t: `kernel:${it.id}`, kind: 'kernel', key: it.id, x: /** @type {any} */ (it).x, y: kernelY, w: L.kernel.w, h: L.kernel.h, state: null, item: KS.kernels.find((/** @type {any} */ k) => k.id === it.id), count: it.users.length };
    parts.push(part);
    kernelAt[it.id] = part;
  }

  // The event, over the lane.
  const event = { t: 'event', kind: 'event', key: null, x: mx + (midW - L.event.w) / 2, y: eventY, w: L.event.w, h: L.event.h, state: c.event?._state ?? null, item: c.event };
  parts.push(event);

  // Given: its contract, a pill for each field, and the field to add.
  const laneBottom = laneY + pageH;
  const given = { t: 'given', kind: 'given', key: null, x: P + L.col.pad, y: TOP + L.col.head, w: L.given.w - L.col.pad * 2, h: L.contract.h, state: c.given?._state ?? null, item: c.given };
  parts.push(given);
  let gy = given.y + given.h + L.pill.gap;
  for (const f of c.given?.fields ?? []) {
    parts.push({ t: `field:${f.name}`, kind: 'field', key: f.name, x: given.x + L.pill.inset, y: gy, w: given.w - L.pill.inset, h: L.pill.h, state: f._state ?? null, item: f });
    gy += L.pill.h + L.pill.gap;
  }
  if (edit) { parts.push({ t: 'add:field', kind: 'add', key: 'field', x: given.x + L.pill.inset, y: gy, w: given.w - L.pill.inset, h: L.pill.h }); gy += L.pill.h + L.pill.gap; }
  // The fixtures that drive it, where a page gives them: the head that runs them all, then each fixture, run from where it stands.
  const fixtures = c.given?.fixtures ?? [];
  if (fixtures.length) {
    gy += L.pill.gap;
    parts.push({ t: 'fixtures', kind: 'fixtures', key: null, x: given.x, y: gy, w: given.w, h: L.pill.h, item: c.given });
    gy += L.pill.h + L.pill.gap;
    for (const f of fixtures) {
      parts.push({ t: `fixture:${f.label}`, kind: 'fixture', key: f.label, x: given.x + L.pill.inset, y: gy, w: given.w - L.pill.inset, h: L.pill.h, item: f });
      gy += L.pill.h + L.pill.gap;
    }
  }

  // Then: its contract, a pill for each declared outcome, the outcomes only named in its words, the end no variant matches, and the one to add.
  const tx = W - P - L.then.w;
  const then = { t: 'then', kind: 'then', key: null, x: tx + L.col.pad, y: TOP + L.col.head, w: L.then.w - L.col.pad * 2, h: L.contract.h, state: c.then?._state ?? null, item: c.then };
  parts.push(then);
  let ty = then.y + then.h + L.pill.gap;
  for (const v of c.then?.variants ?? []) {
    parts.push({ t: `variant:${v.id}`, kind: 'variant', key: v.id, x: then.x + L.pill.inset, y: ty, w: then.w - L.pill.inset, h: L.pill.h, state: v._state ?? null, item: v });
    ty += L.pill.h + L.pill.gap;
  }
  if ((c.then?.named ?? []).length) { parts.push({ t: 'named', kind: 'named', key: null, x: then.x + L.pill.inset, y: ty, w: then.w - L.pill.inset, h: L.pill.h, item: c.then }); ty += L.pill.h + L.pill.gap; }
  parts.push({ t: 'unmatched', kind: 'unmatched', key: null, x: then.x + L.pill.inset, y: ty, w: then.w - L.pill.inset, h: L.pill.h });
  ty += L.pill.h + L.pill.gap;
  if (edit) { parts.push({ t: 'add:variant', kind: 'add', key: 'variant', x: then.x + L.pill.inset, y: ty, w: then.w - L.pill.inset, h: L.pill.h }); ty += L.pill.h + L.pill.gap; }

  const colBottom = Math.max(laneBottom, gy, ty) + L.col.pad;
  const obsY = colBottom + L.observe.gap;
  const H = obsY + L.observe.h + P;

  // The frames: the boundary and its head, each column, the middle.
  const frames = [
    { t: 'frame:given', kind: 'frame-given', x: P, y: TOP, w: L.given.w, h: colBottom - TOP },
    { t: 'frame:when', kind: 'frame-when', x: mx - L.gap / 2, y: TOP, w: midW + L.gap, h: colBottom - TOP },
    { t: 'frame:then', kind: 'frame-then', x: tx, y: TOP, w: L.then.w, h: colBottom - TOP },
  ];
  parts.push({ t: 'capability', kind: 'capability', key: null, x: P, y: P, w: L.boundary.w, h: L.head - L.boundary.gap, state: c._state ?? null, item: c });
  parts.push({ t: 'experience', kind: 'experience', key: null, x: P + L.boundary.w + L.boundary.gap, y: P, w: L.experience.w, h: L.head - L.boundary.gap, state: c.experience?._state ?? null, item: c.experience });
  parts.push({ t: 'observe', kind: 'observe', key: null, x: P, y: obsY, w: W - P * 2, h: L.observe.h });

  // Wires: the flow (Given into the event, the event into the lane, step to step, the last step into Then) and the calls (each step up to its
  // slot, each slot up to the provider that answers it, each dispatching step down to its model role).
  const R = L.wire.r;
  const mid = (/** @type {any} */ q) => [q.x + q.w / 2, q.y + q.h / 2];
  wires.push({ from: 'given', to: 'event', tone: 'flow', kind: 'flow', d: route([[given.x + given.w, given.y + given.h / 2], [given.x + given.w + L.gap, given.y + given.h / 2], [given.x + given.w + L.gap, event.y + event.h / 2], [event.x, event.y + event.h / 2]], R) });
  const liveOps = ops.map((op) => opAt[op.name]);
  if (liveOps.length) {
    const f = liveOps[0];
    wires.push({ from: 'event', to: f.t, tone: 'flow', kind: 'flow', d: route([[event.x + event.w / 2, event.y + event.h], [event.x + event.w / 2, laneY - L.lane.rise / 2], [f.x - L.op.gap / 2, laneY - L.lane.rise / 2], [f.x - L.op.gap / 2, f.y + f.h / 2], [f.x, f.y + f.h / 2]], R) });
    for (let i = 0; i + 1 < liveOps.length; i += 1) {
      const a = liveOps[i], b = liveOps[i + 1];
      wires.push({ from: a.t, to: b.t, tone: 'flow', kind: 'flow', d: route([[a.x + a.w, a.y + a.h / 2], [b.x, b.y + b.h / 2]], R) });
    }
    const z = liveOps[liveOps.length - 1];
    const back = laneBottom + L.wire.under;
    wires.push({ from: z.t, to: 'then', tone: 'flow', kind: 'flow', d: route([[z.x + z.w, z.y + z.h / 2], [z.x + z.w + L.op.gap / 2, z.y + z.h / 2], [z.x + z.w + L.op.gap / 2, back], [then.x - L.gap / 2 - L.col.pad, back], [then.x - L.gap / 2 - L.col.pad, then.y + then.h / 2], [then.x, then.y + then.h / 2]], R) });
  }
  ops.forEach((op, i) => {
    const a = opAt[op.name], s = slotAt[op.slot];
    if (s) {
      const yMid = s.y + s.h + (a.y - s.y - s.h) * (0.25 + 0.5 * ((i % 4) / 4));
      wires.push({ from: a.t, to: s.t, tone: 'call', kind: 'call', d: route([[centre(a), a.y], [centre(a), yMid], [centre(s), yMid], [centre(s), s.y + s.h]], R) });
    }
  });
  const seen = new Set();
  for (const op of ops) {
    const s = slotAt[op.slot];
    for (const id of [op.provider, op.calls]) {
      const p = id ? provAt[id] : null;
      if (!s || !p || seen.has(`${s.t}>${p.t}`)) continue;
      seen.add(`${s.t}>${p.t}`);
      const yMid = p.y + p.h + L.slot.rise / 2;
      wires.push({ from: s.t, to: p.t, tone: 'call', kind: 'call', d: route([[centre(s), s.y], [centre(s), yMid], [centre(p), yMid], [centre(p), p.y + p.h]], R) });
    }
  }
  // A provider a mechanic lists that no step binds: a dashed wire from the mechanic's slots up to it.
  for (const p of provs.filter((x) => x.via && !ops.some((op) => serves(op, x.id)))) {
    const to = provAt[p.id];
    for (const s of slots.filter((x) => x.platform === p.via).map((x) => slotAt[x.id]).slice(0, 1)) wires.push({ from: s.t, to: to.t, tone: 'call', kind: 'listed', d: route([[centre(s), s.y], [centre(s), to.y + to.h + L.slot.rise / 2], [centre(to), to.y + to.h + L.slot.rise / 2], [centre(to), to.y + to.h]], R) });
  }
  // A wire from each provider up to the kernel that runs it.
  for (const p of provs.filter(live)) for (const id of kernelsOfProv(p.id)) {
    const k = kernelAt[id], pa = provAt[p.id];
    if (k && pa) wires.push({ from: pa.t, to: k.t, tone: 'kernel', kind: 'kernel', d: route([[centre(pa), pa.y], [centre(pa), k.y + k.h + L.kernel.rise / 2], [centre(k), k.y + k.h + L.kernel.rise / 2], [centre(k), k.y + k.h]], R) });
  }
  for (const part of parts.filter((q) => q.kind === 'model')) {
    const role = part.item, a = opAt[role.ops[role.ops.length - 1]];
    if (a) wires.push({ from: a.t, to: part.t, tone: 'model', kind: 'model', d: route([[centre(a), a.y + a.h], [centre(part), part.y]], R) });
  }

  return { w: W, h: H, parts, wires, frames, lanes, mid };
}
