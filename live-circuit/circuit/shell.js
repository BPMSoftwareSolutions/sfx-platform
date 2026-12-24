// The one shell both apps draw (sfx-website design sfx-platform-web-desktop-application-parity at 566d6a7f), from the one
// navigation (shell/data/navigation.json) and the shell's block types, by the console's block renderer: the bar, the rail
// of places, the open place's sections, the trail with the switch between a place's views, the status bar, and over them
// the palette, the account menu, the keyboard shortcuts and the sign-in sheet. A page draws no bar or section panel of
// its own: it mounts the shell, draws into shell.page, and tells the shell where it stands (update) and what its live
// channel says (status). The shell is mounted before any read. A client adds only its frame and its carriers: the web's
// (the gateway's session, the site's storage, the browser's tabs) or the desktop's (window.sidefx, the window's tabs,
// the operating system's store), chosen here by whether the desktop's bridge is present.
//   mountShell({ place, section, view, subject, steps, views, list, dock, reload, signIn, signedIn, changed })
//     → { page, root, update(state), list(state), status(id, said), command(id), signIn(), session(), docked(), redock() }
//   dock(body): the page's dock adapter (sej/js/dock.js), told the dock's body each time the dock opens and null as it closes: the page
//   draws its dock there, and redraws it as it likes. A page without one leaves the dock saying the navigation's dock.none, and so does
//   an adapter that answers false: its view hands the dock nothing. One that answers 'page' lays the agent out among its own windows
//   (an IDE's workspace, whose Agent and Inspector the engineer docks, tabs, floats and hides): the dock stays open and the panel
//   empty. redock(): the page's view changed while the dock is open, so the page is told null and asked again with a new body.
//   list: a place's own list (the coding agent's conversations), drawn in the sections column from what the page read. A list that
//   folds (navigation list.fold, shell/data/features/fold-place-list.v1.feature) stands open while nothing is chosen, folds to a tab on
//   the rail's edge while an item or group is open, slides out beside the page when its tab is pressed and folds again when another is
//   chosen or the page is pressed; pinned, it stays open. The shell keeps where it stands, and the pin on the device: foldOf, folding.
//   reload(): what Reload does on the page (else the page loads again); signIn: false keeps the sheet closed on mount;
//   signedIn(): what follows a sign-in (else the page loads again); changed({ session, release }): told after each draw.
import { navigation as N, shells, blocks, sizes, panels as PANELS } from './shell-data.js';
import { withBlocks, block, mountSprite, redraw } from './console-blocks.js';
import { forgetReads } from './workspace-reads.js';
import { resizable } from './sej/js/splitter.js';

const fill = (t, r) => String(t ?? '').replace(/\{([a-z]+)\}/g, (m, k) => (r[k] === undefined || r[k] === null ? '' : String(r[k])));
const places = new Map(N.places.map(p => [p.id, p])), commands = new Map(N.commands.map(c => [c.id, c]));
const mac = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');
const keysOf = c => c?.keys ? (mac ? c.keys.mac : c.keys.pc) : '';
const set = { blocks, sizes, links: /^\/(?:healthz|download)$/ };
const draw = (host, id, slots) => withBlocks(set, () => block(host, id, slots));
export const addressOf = (place, section = place.section) => place.address.replace('{section}', section ?? '');
// The item or group open on a place's list, as the page handed it: its open item, else its open group, else none.
export const openOf = list => list?.current ?? list?.groups?.items?.find(g => g.current)?.id ?? null;
// Where a list that folds stands (fold-place-list): open while pinned or while nothing is chosen, slid out beside the page once its tab
// is pressed, else folded to its tab.
export const foldOf = (list, fold) => (fold.pinned || openOf(list) === null ? 'open' : fold.slid ? 'slid' : 'folded');
// What a press does to the fold: the tab slides the list out; a press in the page, or another item or group opened, folds it again; the
// pin keeps it open, or lets it fold.
export function folding(fold, { tab = false, page = false, pin = false, open = null }) {
  if (pin) return { slid: false, pinned: !fold.pinned };
  if (tab) return { ...fold, slid: true };
  if (page || (open && open.was !== open.now)) return { ...fold, slid: false };
  return fold;
}

// ------------------------------------------------------------------------------------------------ the client's carriers
const bridge = globalThis.sidefx?.shell ? globalThis.sidefx : null;
export const client = bridge ? 'desktop' : 'web';
async function call(path, init = {}) {
  const r = await fetch(path, { credentials: 'same-origin', redirect: 'error', ...init,
    headers: { accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}) } });
  let body = null; try { body = await r.json(); } catch {}
  return { ok: r.ok, status: r.status, body };
}
const hostOf = url => { try { return new URL(url).host; } catch { return ''; } };
// The environment a workspace API names in its host (api-staging.sidefx.io: Staging), else its host.
export const environmentOf = url => { const h = hostOf(url), m = /^api-([a-z]+)\./.exec(h); return m ? m[1][0].toUpperCase() + m[1].slice(1) : h; };
const web = {
  async session() {
    const s = await call('/workspace/session').catch(() => null);
    const b = s?.body ?? {}, signedIn = b.authenticated === true;
    return { state: !s?.ok ? 'unavailable' : signedIn ? 'verified' : b.disposition === 'SESSION_ENDED' ? 'expired' : 'signed-out',
      who: b.identifier ?? (b.principalId ? 'principal ' + String(b.principalId).slice(0, 8) : ''), expires: b.expiresAt ?? null,
      workspace: b.workspace ?? '', environment: environmentOf(b.workspace ?? '') };
  },
  // The web app's own health (the gateway's /healthz): a commit's release is said by its first seven characters.
  async release() { const r = await call('/healthz').catch(() => null), v = r?.ok ? r.body?.release : null; return v ? (/^[0-9a-f]{40}$/.test(v) ? v.slice(0, 7) : v) : null; },
  async signIn({ username, password }) {
    await forgetReads();
    const r = await call('/workspace/session', { method: 'POST', body: JSON.stringify({ identifier: username, password }) });
    if (r.ok && r.body?.disposition === 'AUTHENTICATED') return { ok: true, principal: r.body.principalId ?? null };
    return { ok: false, code: r.body?.disposition ?? 'HTTP_' + r.status };
  },
  async signOut() { await forgetReads(); await call('/workspace/session/logout', { method: 'POST', body: '{}' }); },
  theme: { get: async () => { try { return localStorage.getItem(N.theme.key) ?? localStorage.getItem('sfx.console.theme'); } catch { return null; } },
    set: async v => { try { localStorage.setItem(N.theme.key, v); } catch {} } },
  link: () => location.href,
  // The platform's status: the web app's own health.
  status: () => '/healthz',
  openTab: href => window.open(href, '_blank', 'noopener'),
  workspaceReadonly: true,
  // An open place's session that ended, which the session guard reports (session-guard.js); every other page goes to sign-in.
  onSessionRequired: listener => document.addEventListener('pp-session-required', e => listener(e.detail)),
  onCommand: () => {},
};
const desktop = bridge && {
  async session() {
    const s = await bridge.status().then(r => r.ok ? r.value : null).catch(() => null);
    return { state: !s || s.reason === 'IDENTITY_UNAVAILABLE' ? 'unavailable' : s.local ? 'local' : s.verified ? 'verified' : s.reason === 'SESSION_EXPIRED' ? 'expired' : 'signed-out',
      who: s?.identifier ?? (s?.principalId ? 'principal ' + String(s.principalId).slice(0, 8) : ''), expires: s?.expiresAt ?? null,
      workspace: s?.endpoint ?? '', environment: environmentOf(s?.endpoint ?? '') };
  },
  async release() { const s = await bridge.status().catch(() => null); return s?.ok ? s.value.release ?? null : null; },
  async signIn({ workspace, username, password }) {
    const s = await bridge.status().catch(() => null);
    if (workspace && workspace !== s?.value?.endpoint) { const c = await bridge.connect(workspace); if (!c.ok) return { ok: false, code: c.error }; }
    const r = await bridge.login({ username, password });
    return r.ok ? { ok: true, principal: r.value?.principalId ?? null } : { ok: false, code: r.error };
  },
  // Signed out on this device; LOGOUT_UNCONFIRMED where the server's revocation of the session was not confirmed.
  async signOut() { const r = await bridge.logout().catch(() => null); return r?.ok && r.value?.remoteRevocationConfirmed === false ? 'LOGOUT_UNCONFIRMED' : null; },
  theme: { get: async () => (await bridge.preference(N.theme.key).catch(() => null))?.value ?? null, set: v => bridge.preference(N.theme.key, v) },
  link: () => 'sfx://' + location.pathname.slice(1) + location.search,
  // The platform's status: the Workspace page, which states the session, the workspace API and the app's release.
  status: () => addressOf(N.places.find(p => p.id === 'workspace')),
  openTab: href => bridge.openTab(href),
  workspaceReadonly: false,
  onSessionRequired: listener => bridge.onSessionRequired(listener),
  onCommand: listener => bridge.onCommand(listener),
};
const carrier = desktop || web;
const SH = shells[client];

// ------------------------------------------------------------------------------------------------ the theme
const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
let chosen = null;
const themeNow = () => chosen ?? (N.theme.default === 'system' ? (media?.matches ? 'dark' : 'light') : N.theme.default);
const themed = new Set();
function applyTheme() {
  const t = themeNow();
  document.documentElement.dataset.theme = t;
  for (const f of themed) f(t);
}
export const theme = { now: themeNow, follow(f) { themed.add(f); f(themeNow()); },
  // The page wears the theme the moment it is chosen; the app keeps it for the next visit after.
  async set(t) { chosen = t; applyTheme(); await carrier.theme.set(t); } };
media?.addEventListener?.('change', () => { if (!chosen) applyTheme(); });

// ------------------------------------------------------------------------------------------------ explanations
// An explanation opens while what it explains is pointed at or focused, below it, or above where the window has no room
// below, always inside the window; a closed one is not displayed, so it never widens the page.
function explain(pop) {
  pop.setAttribute('data-pp-open', '');
  const a = pop.parentElement.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, m = 8;
  const side = pop.classList.contains('pp-pop-side'), up = pop.classList.contains('pp-pop-up');
  let left = side ? a.right + m : pop.classList.contains('pp-pop-end') ? a.right - w : a.left;
  let top = side ? a.top + a.height / 2 - h / 2 : up || a.bottom + m + h > innerHeight - m ? a.top - m - h : a.bottom + m;
  left = Math.max(m, Math.min(left, innerWidth - w - m)); top = Math.max(m, Math.min(top, innerHeight - h - m));
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
}
const shut = () => document.querySelectorAll('.pp-pop[data-pp-open]').forEach(p => p.removeAttribute('data-pp-open'));
const popOf = e => [...(e.target.closest?.(':has(> .pp-pop)')?.children ?? [])].find(c => c.classList.contains('pp-pop'));

// ------------------------------------------------------------------------------------------------ the shell
export function mountShell(initial) {
  mountSprite();
  const st = { place: initial.place, section: initial.section ?? null, view: initial.view ?? null, subject: initial.subject ?? null,
    steps: initial.steps ?? [], views: initial.views ?? {}, overlay: null, sheet: { error: '', progress: '', workspace: '' },
    session: { state: 'checking', who: '', expires: null, workspace: '', environment: '' }, release: null,
    said: { channel: null }, collapsed: false, account: false, dock: 'closed',
    // A place's own list (navigation `list`): what the page read into it, the one open, and what the page said of its read.
    list: { items: [], current: null, said: '', ...initial.list },
    // The list's groups folded open or shut by hand, by ID: kept as the page hands the list again.
    folds: {},
    // Where a list that folds stands beside the work: slid out by its tab, and pinned open on this device.
    fold: { slid: false, pinned: false } };
  try { st.collapsed = localStorage.getItem('sfx.rail') === 'collapsed'; } catch {}
  // The dock stays open as the person moves between places, on this device.
  try { st.dock = localStorage.getItem('sfx.dock') === 'open' ? 'open' : 'closed'; } catch {}
  const place = () => places.get(st.place);
  const F = place().list?.fold;
  try { st.fold.pinned = !!F && localStorage.getItem(F.key) === 'pinned'; } catch {}
  const root = document.createElement('div');
  root.className = 'pp-app'; root.dataset.ppClient = client;
  draw(root, 'pp-shell', { layout: 'wide', bar: [], rail: [], sections: [{}], trail: [], page: [], dock: [], status: [], tabs: [{}], overlay: [{}] });
  const shell = root.firstElementChild, region = n => shell.querySelector('.pp-shell-' + n);
  const hosts = { bar: region('bar'), rail: region('rail'), sections: region('sections'), trail: region('trail'), page: region('page'), dock: region('dock'), status: region('status'), tabs: region('tabs'), overlay: region('overlay') };
  hosts.sections.replaceChildren(); hosts.tabs.replaceChildren(); hosts.overlay.replaceChildren();
  document.body.prepend(root);
  document.body.classList.add('pp-body');

  const cmd = id => { const c = commands.get(id); return { command: id, label: c.label, glyph: c.glyph, keys: keysOf(c), about: c.about, href: '#' + id }; };
  const placeHref = p => p.id === st.place && p.views ? (st.views[st.view] ?? addressOf(p)) : addressOf(p);
  function barSlots() {
    const B = Object.fromEntries(N.bar.map(b => [b.id, b])), s = st.session, signedOut = ['signed-out', 'expired', 'unavailable'].includes(s.state);
    const ws = places.get('workspace');
    return { label: N.product.brand, brand: B.brand.label, 'brand-href': addressOf(places.get(N.product.home)), 'brand-about': B.brand.about,
      search: B.search.label, 'search-href': '#palette', 'search-keys': keysOf(commands.get('palette')), 'search-about': B.search.about,
      environment: s.environment || hostOf(s.workspace) || B.environment.label, 'environment-label': B.environment.label, 'environment-glyph': B.environment.glyph, 'environment-href': addressOf(ws),
      'environment-about': fill(B.environment.about, {}) + (s.workspace ? ' ' + hostOf(s.workspace) : ''),
      theme: B.theme.label, themes: N.theme.options.map(o => ({ id: o.id, label: o.label, href: '#theme-' + o.id })),
      agent: B.agent.label, 'agent-href': '#agent', 'agent-keys': keysOf(commands.get('agent')), 'agent-about': B.agent.about, dock: st.dock,
      account: B.account.label, open: st.account ? 'open' : '', who: s.who ? fill(N.session.who, { who: s.who }) : N.session.states.find(x => x.id === s.state)?.label ?? '',
      workspace: hostOf(s.workspace) || s.workspace, expires: s.expires ? fill(N.session.expires, { at: new Date(s.expires).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }) : '',
      items: N.commands.filter(c => c.home === 'account').map(c => cmd(c.id)),
      adds: SH.adds.map(a => ({ href: a.id === 'get-desktop' ? '/download' : '#' + a.id, label: a.label, glyph: a.glyph, about: a.about })),
      'signed-out': signedOut, 'sign-in': commands.get('sign-in').label, 'sign-in-href': '#sign-in' };
  }
  function railSlots() {
    const c = commands.get('rail');
    return { label: N.rail.label, items: N.places.map(p => ({ id: p.id, href: placeHref(p), label: p.label, glyph: p.glyph, about: p.about, current: p.id === st.place ? 'page' : '', foot: p.group === 'foot' })),
      collapse: st.collapsed ? N.rail.expand : N.rail.collapse, 'collapse-href': '#rail', 'collapse-keys': keysOf(c), 'collapse-about': c.about };
  }
  function trailSlots() {
    const p = place(), steps = [{ href: placeHref(p), label: p.label, glyph: p.glyph }];
    const section = p.sections?.find(s => s.id === st.section), view = p.views?.items.find(v => v.id === st.view);
    if (section) steps.push({ href: addressOf(p, section.id), label: section.label, glyph: section.glyph });
    if (view) steps.push({ href: st.views[view.id] ?? view.address, label: view.label, glyph: view.glyph });
    const more = st.steps.map(s => ({ instance: { block: 'pp-step', href: s.href, label: s.label, glyph: s.glyph ?? 'chev-right' }, scope: {} }));
    const [start, end] = [N.trail.actions.slice(0, 2), N.trail.actions.slice(2)].map(a => a.map(id => cmd(id)));
    return { label: N.trail.label, start, steps, more, end, 'views-label': p.views?.label, 'views-keeps': p.views?.keeps,
      views: p.views ? p.views.items.map(v => ({ href: st.views[v.id] ?? v.address, label: v.label, glyph: v.glyph, about: v.about, current: v.id === st.view ? 'page' : '' })) : undefined };
  }
  function sectionSlots() {
    const p = place();
    return { label: N.sections.label, place: p.label, glyph: p.glyph,
      items: p.sections.map(s => ({ id: s.id, href: addressOf(p, s.id), label: s.label, glyph: s.glyph, about: s.about, current: s.id === st.section ? 'page' : '' })) };
  }
  // A place's list as the page handed it: each item a link at the place's address with its key, and its menu; the page's groups (a
  // project) each a link with the groups' key, folding on what it holds; the naming form. What a menu, an add or the form asks goes
  // back to the page whole, as JSON (data-pp-list-do): the shell draws it and decides nothing of it.
  function listSlots() {
    const p = place(), L = p.list, at = addressOf(p), G = L.groups && st.list.groups, json = v => (v == null ? '' : JSON.stringify(v));
    const row = i => ({ id: i.id, href: i.href ?? at + '?' + new URLSearchParams({ [L.key]: i.id }), label: i.label, glyph: i.glyph ?? L.glyph, t: 'thread:' + i.id,
      current: i.current ?? i.id === st.list.current ? 'page' : '', state: i.current ?? i.id === st.list.current ? 'is-current' : '', working: !!i.working, 'working-label': L.working,
      open: false, openable: !i.pick, ...(i.pick ? { pick: i.pick.label, 'pick-t': i.pick.t, 'pick-do': json(i.pick.do), picked: i.pick.on ? 'true' : 'false' } : {}),
      ...(i.archive ? { archive: i.archive.label, 'archive-t': i.archive.t, 'archive-do': json(i.archive.do) } : {}),
      ...(i.menu ? { more: i.menu.label, 'more-t': i.menu.t, 'more-do': json(i.menu.do), expanded: i.menu.open ? 'true' : 'false', open: !!i.menu.open, move: i.menu.title,
        moves: i.menu.moves.map(m => ({ label: m.label, color: m.color, here: m.here ?? '', t: m.t ?? '', do: json(m.do) })),
        remove: i.menu.remove?.label ?? '', 'remove-t': i.menu.remove?.t ?? '', 'remove-do': json(i.menu.remove?.do),
        fresh: i.menu.fresh.label, 'fresh-t': i.menu.fresh.t, 'fresh-do': json(i.menu.fresh.do) } : {}) });
    const N = G?.naming;
    const groups = G ? { groups: G.label, 'groups-add': G.fresh.label, 'groups-add-t': G.fresh.t, 'groups-add-do': json(G.fresh.do),
      'groups-none': G.items.length || N ? '' : G.none,
      'group-items': G.items.map(g => ({ id: g.id, href: g.href ?? at + '?' + new URLSearchParams({ [L.groups.key]: g.id }), label: g.label, glyph: L.groups.glyph, color: g.color,
        current: g.current ? 'page' : '', state: g.current ? 'is-current' : '', open: st.folds[g.id] ?? !!g.open, show: g.show, t: g.t, count: g.count || '', counted: g.counted,
        items: [...(g.code ? [g.code] : []), ...g.items].map(row), empty: g.items.length || g.code ? '' : g.empty })),
      ...(N ? { naming: true, 'naming-label': N.label, 'naming-value': N.value, 'naming-placeholder': N.placeholder, 'naming-t': N.t, 'naming-form': N.form,
        'naming-cancel': N.cancel.label, 'naming-cancel-t': N.cancel.t, 'naming-cancel-do': json(N.cancel.do),
        'naming-create': N.create.label, 'naming-create-t': N.create.t, 'naming-create-do': json(N.create.do), 'naming-unready': N.create.ready ? '' : 'disabled' } : {}) } : {};
    const inGroup = G?.items.some(g => g.current);
    const F = L.fold, folds = F ? { fold: foldOf(st.list, st.fold), tab: F.tab, 'tab-about': F.slide, pin: F.pin, 'pin-label': st.fold.pinned ? F.unpin : F.pin, pinned: String(st.fold.pinned) } : {};
    return { label: L.label, place: p.label, glyph: p.glyph, ...folds,
      fresh: L.fresh.label, 'fresh-href': at, 'fresh-glyph': L.fresh.glyph, 'fresh-about': L.fresh.about, 'fresh-current': st.list.current || inGroup ? '' : 'page',
      ...groups, items: st.list.items.map(row), said: st.list.said || '',
      ...(st.list.undo ? { undo: st.list.undo.label, 'undo-t': st.list.undo.t, 'undo-do': json(st.list.undo.do) } : {}),
      ...(st.list.tidy?.start ? { select: st.list.tidy.start.label, 'select-t': st.list.tidy.start.t, 'select-do': json(st.list.tidy.start.do) } : {}),
      ...(st.list.tidy?.bar ? (b => ({ tidy: b.label, all: b.all.label, 'all-t': b.all.t, 'all-do': json(b.all.do), stop: b.stop.label, 'stop-t': b.stop.t, 'stop-do': json(b.stop.do),
        go: b.go.label, 'go-t': b.go.t, 'go-do': json(b.go.do), 'go-unready': b.go.ready ? '' : 'disabled' }))(st.list.tidy.bar) : {}),
      ...(st.list.away ? (a => ({ away: a.label, 'away-count': String(a.count), 'away-open': a.open ? 'true' : 'false', 'away-t': a.t, 'away-do': json(a.do),
        'away-items': a.items.map(i => ({ id: i.id, label: i.label, href: at + '?' + new URLSearchParams({ [L.key]: i.id }), restore: i.restore.label, 't': i.restore.t, 'do': json(i.restore.do) })) }))(st.list.away) : {}) };
  }
  function statusSlots() {
    const s = st.session, state = N.session.states.find(x => x.id === s.state) ?? N.session.states[1];
    const item = id => N.status.find(x => x.id === id);
    const ch = st.said.channel;
    return { label: N.status.map(x => x.label).join(', '), items: [
      { id: 'session', name: item('session').label, value: state.label, glyph: state.glyph, tone: state.tone, about: item('session').about, href: addressOf(places.get('workspace')) },
      { id: 'workspace', name: item('workspace').label, value: hostOf(s.workspace) || s.workspace || '—', glyph: 'cloud', tone: 'quiet', about: item('workspace').about, href: addressOf(places.get('workspace')) },
      { id: 'channel', name: item('channel').label, value: ch?.value ?? 'Not followed on this page', glyph: 'signal', tone: ch?.tone ?? 'quiet', about: item('channel').about, href: '#' },
      { id: 'client', name: item('client').label, value: fill(SH.release, { release: st.release ?? '—' }), glyph: SH.glyph, tone: 'quiet', about: item('client').about, href: '#' },
      { id: 'status-link', name: item('status-link').label, value: item('status-link').label, glyph: 'signal', tone: 'quiet', about: item('status-link').about, href: '/healthz', command: 'status' }] };
  }
  function tabsSlots() {
    const all = N.places.map(p => ({ href: placeHref(p), label: p.label, glyph: p.glyph, current: p.id === st.place ? 'page' : '' }));
    return { label: N.rail.label, items: N.phone.tabs.map(id => all[N.places.findIndex(p => p.id === id)]), more: N.phone.more, 'more-about': N.phone['more-about'], all };
  }
  function paletteSlots() {
    const p = place(), item = (href, label, glyph, sub, command, keys) => ({ href, label, glyph, sub, ...(command ? { command } : {}), ...(keys ? { keys } : {}) });
    const groups = [{ label: N.palette.places, items: N.places.map(x => item(placeHref(x), x.label, x.glyph, x.title)) }];
    if (p.sections) groups.push({ label: fill(N.palette.sections, { place: p.label }), items: p.sections.map(s => item(addressOf(p, s.id), s.label, s.glyph, s.title)) });
    groups.push({ label: N.palette.commands, items: N.commands.map(c => item('#' + c.id, c.label, c.glyph, c.about, c.id, keysOf(c))) });
    return { label: N.palette.label, placeholder: N.palette.placeholder, close: N.palette.close.split(' ')[0], 'close-href': '#close', groups,
      hints: [{ label: N.palette.capabilities, glyph: 'cube', about: N.palette['capabilities-about'] }, { label: N.palette.runs, glyph: 'replay', about: N.palette['runs-about'] }] };
  }
  function keysSlots() {
    return { title: commands.get('shortcuts').label, close: N.palette.close.split(' ')[0], 'close-href': '#close', command: N.palette.commands, pc: 'Windows, Linux', mac: 'macOS',
      rows: N.commands.filter(c => c.keys).map(c => ({ label: c.label, glyph: c.glyph, pc: c.keys.pc, mac: c.keys.mac })),
      note: client === 'web' ? 'A key the browser keeps for itself stays the browser\'s.' : 'The menu shows each key beside its item.' };
  }
  function sheetSlots() {
    const S = N.session.sheet, s = st.session, back = place();
    return { brand: N.product.brand, choose: S.choose, 'choose-about': S['choose-about'], 'workspace-label': S.workspace, workspace: st.sheet.workspace || s.workspace,
      readonly: carrier.workspaceReadonly ? 'readonly' : '', 'workspace-note': carrier.workspaceReadonly ? 'Chosen by this site.' : 'Use the HTTPS address your administrator gave you.',
      change: S.change, title: s.state === 'expired' ? S.again : S.title, username: S.username, password: S.password, show: S.show, submit: S.submit,
      return: fill(S.return, { place: back.label }), local: S.local, 'local-href': addressOf(places.get('providers')), 'local-about': S['local-about'],
      kept: S.kept, help: S.help, error: st.sheet.error, progress: st.sheet.progress, busy: st.sheet.busy ? 'disabled' : '' };
  }

  let shown = null;
  function render() {
    const p = place();
    shell.classList.toggle('pp-rail-collapsed', st.collapsed);
    redraw(hosts.bar, n => draw(n, 'pp-bar', barSlots()));
    redraw(hosts.rail, n => draw(n, 'pp-rail', railSlots()));
    if (p.sections) redraw(hosts.sections, n => draw(n, 'pp-sections', sectionSlots()));
    else if (p.list) {
      // The naming field takes the keyboard as it opens.
      const had = hosts.sections.querySelector('#pp-list-naming');
      redraw(hosts.sections, n => draw(n, 'pp-list', listSlots()));
      if (!had) hosts.sections.querySelector('#pp-list-naming')?.focus();
      // An item's open menu floats over the page beside its button, inside the window, so the list's scroll never clips it.
      const pop = hosts.sections.querySelector('.pp-list-pop'), by = pop?.previousElementSibling?.getBoundingClientRect();
      if (pop && by) {
        const w = Math.min(264, innerWidth - 16), h = pop.offsetHeight, below = by.bottom + 4 + h <= innerHeight - 8;
        pop.style.setProperty('--pp-w', w + 'px');
        pop.style.setProperty('--pp-x', Math.max(8, Math.min(by.right - w, innerWidth - w - 8)) + 'px');
        pop.style.setProperty('--pp-y', Math.max(8, below ? by.bottom + 4 : by.top - 4 - h) + 'px');
      }
    }
    else hosts.sections.replaceChildren();
    redraw(hosts.trail, n => draw(n, 'pp-trail', trailSlots()));
    docking();
    redraw(hosts.status, n => draw(n, 'pp-status', statusSlots()));
    redraw(hosts.tabs, n => draw(n, 'pp-tabs', tabsSlots()));
    if (shown !== st.overlay) {
      hosts.overlay.replaceChildren();
      if (st.overlay === 'palette') draw(hosts.overlay, 'pp-palette', paletteSlots());
      if (st.overlay === 'keys') draw(hosts.overlay, 'pp-keys', keysSlots());
      if (st.overlay === 'sheet') draw(hosts.overlay, 'pp-sheet', sheetSlots());
      shown = st.overlay;
      opened();
    } else if (st.overlay === 'sheet') redraw(hosts.overlay, n => draw(n, 'pp-sheet', sheetSlots()));
    // The sheet stands over the page: nothing beneath it takes input or focus until it is put away.
    for (const k of ['bar', 'rail', 'sections', 'trail', 'page', 'dock', 'status', 'tabs']) hosts[k].inert = st.overlay === 'sheet';
    // Every panel the shell draws can be resized, hidden and brought back: a handle on each after every redraw (sej/js/splitter.js).
    resizable(root, PANELS.panels, { key: PANELS.key, words: { handle: PANELS.handle, collapsed: '' } });
    document.title = fill(N.product.title, { subject: st.subject ?? p.views?.items.find(v => v.id === st.view)?.title ?? p.title, place: p.label });
    initial.changed?.({ session: st.session, release: st.release });
  }
  // The dock is drawn as it opens and emptied as it closes, never in a redraw: its body is the page's to draw.
  let docked = false;
  function docking() {
    const open = st.dock === 'open';
    if (open === docked) return;
    docked = open;
    hosts.dock.replaceChildren();
    if (!open) { initial.dock?.(null); return; }
    const D = N.dock, dock = (/** @type {string} */ none) => draw(hosts.dock, 'pp-dock', { label: D.label, panel: D.panel, glyph: D.glyph, close: D.close, 'close-href': '#agent', none });
    // A page's adapter draws the body; one that answers false hands this view nothing, and the dock says so as on a page without one.
    dock(initial.dock ? '' : D.none);
    const answer = initial.dock?.(hosts.dock.querySelector('.pp-dock-body'));
    if (answer === false) { hosts.dock.replaceChildren(); dock(D.none); }
    // The page draws the agent as a window of its own workspace: the panel stays empty, so it takes no room.
    else if (answer === 'page') hosts.dock.replaceChildren();
  }
  function opened() {
    const o = hosts.overlay;
    if (st.overlay === 'palette') { const input = o.querySelector('.pp-palette-input'); input.setAttribute('autocomplete', 'off'); input.focus(); }
    if (st.overlay === 'keys') o.querySelector('.pp-close')?.focus();
    if (st.overlay === 'sheet') {
      const f = o.querySelector('form');
      f.elements.workspace.setAttribute('autocomplete', 'url'); f.elements.workspace.spellcheck = false;
      f.elements.username.setAttribute('autocomplete', 'username'); f.elements.username.spellcheck = false; f.elements.username.setAttribute('autocapitalize', 'none');
      f.elements.password.setAttribute('autocomplete', 'current-password');
      (carrier.workspaceReadonly || f.elements.workspace.value ? f.elements.username : f.elements.workspace).focus();
    }
  }

  // ---------------------------------------------------------------------------------------------- the palette's search
  let catalogue = null;
  async function search(q) {
    const list = hosts.overlay.querySelector('.pp-palette-list'), words = q.trim().toLowerCase();
    if (!list) return;
    for (const a of list.querySelectorAll('.pp-palette-item:not([data-pp-found])')) a.parentElement.hidden = !!words && !a.textContent.toLowerCase().includes(words);
    for (const g of list.querySelectorAll('.pp-palette-group:not([data-pp-found])')) g.hidden = ![...g.querySelectorAll('li')].some(li => !li.hidden);
    list.querySelectorAll('[data-pp-found]').forEach(n => n.remove());
    const found = [];
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q.trim()))
      found.push([N.palette.runs, [{ href: '/circuit/explorer?run=' + encodeURIComponent(q.trim()), label: q.trim(), glyph: 'replay', sub: places.get('explorer').label }]]);
    if (words.length >= 2) {
      catalogue ??= call('/workspace/circuits').then(r => r.ok ? (r.body?.capabilities ?? r.body?.circuits ?? r.body ?? []) : []).catch(() => []);
      const items = (await catalogue).filter?.(c => [c.capabilityId, c.title, c.name].some(v => String(v ?? '').toLowerCase().includes(words))).slice(0, 8) ?? [];
      if (hosts.overlay.querySelector('.pp-palette-input')?.value.trim().toLowerCase() !== words) return;
      if (items.length) found.push([N.palette.capabilities, items.map(c => ({ href: '/circuit/explorer?capability=' + encodeURIComponent(c.capabilityId), label: c.capabilityId, glyph: 'cube', sub: c.title ?? '' }))]);
    }
    for (const [label, items] of found) {
      const g = document.createElement('section');
      draw(g, 'pp-palette', { ...paletteSlots(), groups: [{ label, items }], hints: [] });
      const section = g.querySelector('.pp-palette-group'); section.setAttribute('data-pp-found', ''); list.prepend(section);
    }
  }

  // ---------------------------------------------------------------------------------------------- commands
  async function run(id) {
    st.account = false;
    if (id === 'palette') { st.overlay = 'palette'; return render(); }
    if (id === 'close') { st.overlay = st.session.state === 'verified' || !needsSession() ? null : 'sheet'; return render(); }
    if (id === 'back') return history.back();
    if (id === 'forward') return history.forward();
    if (id === 'reload') { st.overlay = null; render(); return initial.reload ? initial.reload() : location.reload(); }
    if (id === 'copy-link') { await navigator.clipboard?.writeText(carrier.link()).catch(() => {}); return say('channel', st.said.channel); }
    if (id === 'new-tab') { st.overlay = null; render(); return carrier.openTab(location.pathname + location.search); }
    if (id === 'rail') { st.collapsed = !st.collapsed; try { localStorage.setItem('sfx.rail', st.collapsed ? 'collapsed' : 'open'); } catch {} return render(); }
    if (id === 'theme') return theme.set(themeNow() === 'dark' ? 'light' : 'dark');
    if (id === 'agent') { st.dock = st.dock === 'open' ? 'closed' : 'open'; try { localStorage.setItem('sfx.dock', st.dock); } catch {} return render(); }
    if (id === 'shortcuts') { st.overlay = 'keys'; return render(); }
    if (id === 'status') return void location.assign(carrier.status());
    if (id === 'change-workspace' || id === 'sign-in') { st.sheet.error = ''; st.overlay = 'sheet'; return render(); }
    if (id === 'sign-out') {
      // Signed out on this device; where the app could not confirm the server revoked the session, the sheet says so.
      const said = await carrier.signOut();
      document.dispatchEvent(new CustomEvent('pp-signed-out'));
      st.session = { ...st.session, state: 'signed-out', who: '', expires: null };
      st.sheet = { ...st.sheet, error: said ? refusals[said] ?? '' : '', progress: '', busy: false }; st.overlay = 'sheet'; return render();
    }
  }
  const needsSession = () => place().needs === 'session';
  function say(id, said) { st.said[id] = said; render(); }

  // ---------------------------------------------------------------------------------------------- events
  root.addEventListener('click', e => {
    const a = e.target.closest('a, button');
    if (!a || e.button !== 0 || !root.contains(a)) return;
    const t = a.getAttribute('href');
    if (t?.startsWith('#theme-')) { e.preventDefault(); return void theme.set(t.slice(7)); }
    if (a.dataset.ppDo === 'show') { const p = a.closest('form').elements.password, on = p.type === 'password'; p.type = on ? 'text' : 'password'; a.setAttribute('aria-pressed', String(on)); return; }
    if (a.dataset.ppDo === 'change') { const w = a.closest('form').elements.workspace; w.readOnly = false; w.select(); w.focus(); return; }
    const id = a.dataset.ppCommand ?? (t?.startsWith('#') ? t.slice(1) : null);
    if (id && (commands.has(id) || id === 'close')) { e.preventDefault(); return void run(id); }
    if (t === '#' || t?.startsWith('#')) { e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && t?.startsWith('/circuit/')) { e.preventDefault(); return void carrier.openTab(t); }
    if (st.overlay === 'palette' && t) { st.overlay = null; render(); }
  });
  // The list's own controls hand what they ask back to the page whole: a menu, a move, a new group, its name as it is typed (pp-list-do).
  // Enter in the naming field is its form's go, Escape its cancel. A group folded open or shut by hand stays so as the list is drawn again.
  const listDo = cmd => document.dispatchEvent(new CustomEvent('pp-list-do', { detail: cmd }));
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-pp-list-do]');
    if (!b || b.disabled || !hosts.sections.contains(b)) return;
    const opens = b.matches('.pp-list-away-head[aria-expanded="false"]');
    e.preventDefault(); listDo(JSON.parse(b.dataset.ppListDo));
    // What was put away opens at the foot of the list, below what is in view: brought up, so a press shows what it opened.
    if (opens) hosts.sections.querySelector('.pp-list-away')?.scrollIntoView({ block: 'start' });
  });
  root.addEventListener('input', e => { const f = e.target.dataset?.ppListForm; if (f) listDo({ form: { [f]: e.target.value } }); });
  root.addEventListener('keydown', e => {
    if (!e.target.dataset?.ppListForm || (e.key !== 'Enter' && e.key !== 'Escape')) return;
    const b = e.target.closest('.pp-list-naming')?.querySelector(e.key === 'Enter' ? '.pp-list-btn-go' : '.pp-list-btn:not(.pp-list-btn-go)');
    e.preventDefault(); e.stopPropagation();
    if (b && !b.disabled) listDo(JSON.parse(b.dataset.ppListDo));
  });
  // The list's tab slides it out beside the page, its pin keeps it open (kept on this device), and a press in the page folds it again.
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-pp-list-tab], [data-pp-list-pin]'), F = place().list?.fold;
    if (!b || !F || !hosts.sections.contains(b)) return;
    e.preventDefault();
    const pin = b.hasAttribute('data-pp-list-pin');
    st.fold = folding(st.fold, pin ? { pin: true } : { tab: true });
    if (pin) try { localStorage.setItem(F.key, st.fold.pinned ? 'pinned' : 'folds'); } catch {}
    render();
    // Slid out, the list takes the keyboard where it shows what is open.
    if (!pin) (hosts.sections.querySelector('.pp-list [aria-current="page"]') ?? hosts.sections.querySelector('.pp-list-fresh'))?.focus();
  });
  hosts.page.addEventListener('pointerdown', () => { if (place().list?.fold && foldOf(st.list, st.fold) === 'slid') { st.fold = folding(st.fold, { page: true }); render(); } });
  root.addEventListener('click', e => {
    const t = e.target.closest('.pp-list-toggle'), g = t?.closest('[data-pp-list-group]')?.dataset.ppListGroup;
    if (g) st.folds[g] = !t.parentElement.open;
  });
  root.addEventListener('toggle', e => { if (e.target.classList?.contains('pp-account')) st.account = e.target.open; }, true);
  root.addEventListener('input', e => { if (e.target.classList.contains('pp-palette-input')) search(e.target.value); });
  root.addEventListener('submit', async e => {
    const f = e.target.closest('[data-pp-form="sign-in"]'); if (!f) return;
    e.preventDefault();
    // One sign-in at a time: while one is under way the sheet takes no second.
    if (st.sheet.busy) return;
    const v = { workspace: f.elements.workspace.value.trim(), username: f.elements.username.value.trim(), password: f.elements.password.value };
    f.elements.password.value = '';
    st.sheet = { ...st.sheet, workspace: v.workspace, error: '', progress: 'Signing in…', busy: true }; render();
    const r = await carrier.signIn(v).catch(() => ({ ok: false, code: 'IDENTITY_UNAVAILABLE' }));
    if (r.ok) {
      st.sheet.progress = 'Signed in.'; render();
      if (initial.signedIn) return void initial.signedIn();
      // A page holding a person's unsent work (a draft) may keep it through a sign-in of the principal it was read under:
      // it takes the sign-in itself (pp-signed-in, cancelled), and the shell reads the session again and closes the sheet.
      // Every other page loads again.
      if (document.dispatchEvent(new CustomEvent('pp-signed-in', { cancelable: true, detail: { principal: r.principal ?? null } }))) return void location.reload();
      st.session = await carrier.session(); st.overlay = null; st.sheet = { ...st.sheet, progress: '', busy: false }; return void render();
    }
    // Refused: the sheet says why, keeps the username and returns the person to the emptied password.
    st.sheet = { ...st.sheet, error: refusals[r.code] ?? `Sign-in was refused (${r.code}).`, progress: '', busy: false }; render();
    hosts.overlay.querySelector('[data-pp-form="sign-in"]')?.elements.password.focus();
  });
  root.addEventListener('pointerover', e => { const p = popOf(e); if (p) explain(p); });
  root.addEventListener('pointerout', e => { if (!e.relatedTarget || !e.target.closest(':has(> .pp-pop)')?.contains(e.relatedTarget)) shut(); });
  root.addEventListener('focusin', e => { shut(); const p = popOf(e); if (p && e.target.matches(':focus-visible')) explain(p); });
  root.addEventListener('focusout', shut);
  addEventListener('scroll', shut, true);
  document.addEventListener('keydown', e => {
    const mod = mac ? e.metaKey : e.ctrlKey, typing = e.target.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); return void run('palette'); }
    if (mod && e.key === '\\') { e.preventDefault(); return void run('rail'); }
    if (mod && e.key.toLowerCase() === 'j' && !e.shiftKey && !e.altKey) { e.preventDefault(); return void run('agent'); }
    if (e.key === '?' && !typing && !mod && !e.altKey) { e.preventDefault(); return void run('shortcuts'); }
    if (e.key === 'Escape' && st.overlay && st.overlay !== 'sheet') { e.preventDefault(); return void run('close'); }
    if (e.key === 'Escape' && st.account) { st.account = false; return render(); }
    // The sheet keeps keyboard focus: Tab past its last control comes round to its first, and Shift Tab the other way.
    if (e.key === 'Tab' && st.overlay === 'sheet') {
      const items = [...hosts.overlay.querySelectorAll('input, button, a[href], select, textarea')].filter(n => !n.disabled && n.getClientRects().length);
      const at = items.indexOf(document.activeElement), last = items.length - 1;
      if (e.shiftKey ? at <= 0 : at < 0 || at === last) { e.preventDefault(); items[e.shiftKey ? last : 0]?.focus(); }
      return;
    }
    if (st.overlay === 'palette' && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
      const items = [...hosts.overlay.querySelectorAll('li:not([hidden]) .pp-palette-item')].filter(a => !a.closest('[hidden]'));
      const at = items.indexOf(document.activeElement);
      if (e.key === 'Enter') { if (at < 0 && items[0]) { e.preventDefault(); items[0].click(); } return; }
      e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    }
  });
  carrier.onCommand(id => commands.has(id) ? run(id) : places.has(id) ? location.assign(placeHref(places.get(id))) : null);
  // The session needed again. An ended session puts the sheet over the page at once, saying why. A read the workspace
  // refused (SESSION_CHECK_REQUIRED) asks for the session to be checked first: still verified, nothing is asked of the
  // person and the page reports the refused read itself; not, the sheet says why.
  carrier.onSessionRequired(async required => {
    const reason = required?.reason;
    const s = reason === 'SESSION_CHECK_REQUIRED' ? await carrier.session() : { ...st.session, state: 'expired' };
    st.session = s;
    if (s.state === 'verified') return render();
    document.dispatchEvent(new CustomEvent('pp-signed-out'));
    st.sheet = { ...st.sheet, error: refusals[s.state === 'unavailable' ? 'IDENTITY_UNAVAILABLE' : reason] ?? '', progress: '', busy: false };
    st.overlay = 'sheet'; render();
  });

  // ---------------------------------------------------------------------------------------------- mount, then read
  carrier.theme.get().then(t => { chosen = N.theme.options.some(o => o.id === t) ? t : null; applyTheme(); });
  applyTheme();
  render();
  carrier.session().then(s => {
    st.session = s;
    // The sheet says why a session it was handed cannot open the page: the identity service unreachable, or the session ended.
    if (!st.sheet.error) st.sheet.error = s.state === 'unavailable' ? refusals.IDENTITY_UNAVAILABLE : s.state === 'expired' ? refusals.SESSION_EXPIRED : '';
    if (s.state !== 'verified' && s.state !== 'local' && needsSession() && initial.signIn !== false) st.overlay = 'sheet';
    render();
  });
  const released = carrier.release();
  released.then(r => { st.release = r; render(); });

  return {
    page: hosts.page,
    root,
    update(next) { Object.assign(st, Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined))); render(); },
    // What a place's list holds, as the page read it: { items: [{ id, label, working, menu? }], groups?, current, said }.
    list(next) { const was = openOf(st.list); st.list = { ...st.list, ...next }; st.fold = folding(st.fold, { open: { was, now: openOf(st.list) } }); render(); },
    status: say,
    command: run,
    signIn() { st.overlay = 'sheet'; render(); },
    session: () => st.session,
    // The commit this app was built at, once it's known: null where the client doesn't say.
    release: () => released,
    // Whether the dock is open: a page draws its dock into the body dock() was handed while it is.
    docked: () => st.dock === 'open',
    // The page's view changed while the dock is open: the page is told null, then handed a new body, as when the dock opens.
    redock() { if (!docked) return; initial.dock?.(null); docked = false; docking(); },
  };
}

const refusals = {
  AUTHENTICATION_REJECTED: 'The username or password was not accepted.',
  THROTTLED: 'Too many sign-in attempts. Wait a moment, then try again.',
  LOGIN_INPUT_INVALID: 'Enter a username and a password.',
  IDENTITY_NOT_CONFIGURED: 'Sign-in is not configured on this host.',
  IDENTITY_UNAVAILABLE: 'The identity service is unavailable. Try again shortly.',
  IDENTITY_RESPONSE_INVALID: 'The identity service returned an unexpected response. No session was kept.',
  SAME_ORIGIN_JSON_REQUIRED: 'The request was refused by the same-origin check.',
  ENDPOINT_INVALID: 'Enter the HTTPS address of a workspace API.',
  // The desktop's own: its protected store and its one sign-in at a time.
  HTTPS_ENDPOINT_REQUIRED: 'Enter the HTTPS address of a workspace API.',
  SESSION_EXPIRED: 'Your session has expired. Sign in again to continue.',
  SESSION_REJECTED: 'Please sign in again to continue.',
  SESSION_SCOPE_INVALID: 'Please sign in again to continue.',
  LOGIN_REQUIRED: 'Please sign in again to continue.',
  LOGIN_INCOMPLETE: 'Your session could not be saved, and its revocation could not be confirmed. Unlock your device’s credential store, then sign in again.',
  LOGIN_OPERATION_IN_PROGRESS: 'Another sign-in is still in progress. Wait, then try again.',
  LOGOUT_UNCONFIRMED: 'Signed out on this device. The server’s revocation could not be confirmed: the session may stay valid there until it expires.',
  SECURE_SESSION_STORE_UNAVAILABLE: 'Protected session storage is unavailable. Unlock your Windows account, macOS Keychain or Linux keyring, then try again.',
};
