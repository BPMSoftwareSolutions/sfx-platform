// The parity check of the web and desktop apps (sfx-website design sfx-platform-web-desktop-application-parity at
// 566d6a7f, scripts/parity.mjs): what each observed page must show of the one navigation, and what it does show, read
// back from the data-pp-* marks the shell's block types draw. Environment-neutral: the tests hold the facts a browser
// or the desktop records from each app's real pages (observe(), run in the page) to the facts the navigation says.
//   OBSERVED: the pages the check observes, as the design names them
//   rulesOf(nav, shells) → the rules no schema can say that the navigation or a shell breaks, one sentence each
//   subjectOf(page, address) → the subject the page is titled by, from the address it was observed at
//   expectedOf(nav, page, subject) → { fact: words | null }, what the page must show
//   observedOf(nav, marks) → { fact: words | null }, from the marks recorded signed in, palette open and signed out
//   cellsOf(expected, observed) → [{ fact, expected, value, state: holds | drifts | missing | na }]
//   observe(root) → every marked element's attributes, in document order (run in a page)
export const OBSERVED = [
  { id: 'explorer', place: 'explorer', view: 'circuit', address: '/circuit/explorer?capability=generate-executive-financial-report', subject: 'generate-executive-financial-report' },
  { id: 'experience', place: 'explorer', view: 'experience', address: '/circuit/experience?run={run}', subject: 'Run {short}' },
  { id: 'ontology', place: 'maintenance', view: 'review', address: '/circuit/ontology', subject: 'Ontology review' },
  { id: 'api-catalogue', place: 'api-catalogue', address: '/circuit/api-catalogue', subject: 'API capability catalogue' },
  { id: 'agent', place: 'agent', address: '/circuit/agent', subject: 'New conversation' },
  { id: 'estate-foundry', place: 'estate-foundry', address: '/circuit/estate-foundry', subject: 'Estate' },
  { id: 'run-analysis', place: 'run-analysis', address: '/circuit/run-analysis', subject: 'Runs · All history' },
];
const fill = (t, r) => t.replace(/\{([a-z]+)\}/g, (m, k) => r[k] ?? m);
// The subject an observed page is titled by, from the address it was observed at: the experience names its run.
export function subjectOf(page, address = page.address) {
  const run = new URL(address, 'https://observed.invalid').searchParams.get('run');
  return run ? fill(page.subject, { run, short: run.slice(0, 8) }) : page.subject;
}

export function rulesOf(nav, shells) {
  const found = [], places = new Map(nav.places.map(p => [p.id, p])), commands = new Map(nav.commands.map(c => [c.id, c]));
  const labels = new Map(), glyphs = new Map();
  const members = nav.places.flatMap(p => [{ what: `place ${p.id}`, ...p }, ...(p.sections ?? []).map(s => ({ what: `section ${p.id}/${s.id}`, ...s }))]);
  for (const m of members) {
    const l = m.label.toLowerCase();
    if (labels.has(l)) found.push(`navigation: ${m.what} is named ${m.label}, as ${labels.get(l)} is`); else labels.set(l, m.what);
    if (glyphs.has(m.glyph)) found.push(`navigation: ${m.what} wears the glyph ${m.glyph}, as ${glyphs.get(m.glyph)} does`); else glyphs.set(m.glyph, m.what);
  }
  for (const p of nav.places) if (p.sections && !p.sections.some(s => s.id === p.section)) found.push(`navigation: place ${p.id} opens on ${p.section}, which is none of its sections`);
  for (const p of nav.places) if (p.views && p.views.items[0].id !== p.view) found.push(`navigation: place ${p.id} opens on ${p.view}, which is not its first view`);
  if (!places.has(nav.product.home)) found.push(`navigation: the brand opens ${nav.product.home}, which is no place`);
  for (const t of nav.phone.tabs) if (!places.has(t)) found.push(`navigation: the phone's tab ${t} is no place`);
  for (const a of nav.trail.actions) if (commands.get(a)?.home !== 'trail') found.push(`navigation: the trail's action ${a} is no command the trail homes`);
  for (const s of nav.bar) if (s.command && !commands.has(s.command)) found.push(`navigation: the bar's ${s.id} runs ${s.command}, which is no command`);
  const groups = new Set(nav.groups.map(g => g.id));
  for (const c of nav.commands) if (!groups.has(c.group)) found.push(`navigation: command ${c.id} is in group ${c.group}, which is none of its groups`);
  for (const [client, sh] of Object.entries(shells)) {
    const roles = new Set((sh.roles ?? []).map(r => r.id)), adds = new Set(sh.adds.map(a => a.id));
    if (sh.client !== client) found.push(`shells/${client}.json says it is ${sh.client}`);
    for (const m of sh.menu ?? []) for (const it of m.items) {
      if (it.command && !commands.has(it.command)) found.push(`shells/${client}.json menu ${m.label}: ${it.command} is none of the navigation's commands`);
      if (it.role && !roles.has(it.role)) found.push(`shells/${client}.json menu ${m.label}: ${it.role} is none of its roles`);
      if (it.add && !adds.has(it.add)) found.push(`shells/${client}.json menu ${m.label}: ${it.add} is none of its adds`);
    }
    for (const a of sh.adds) if (commands.has(a.id) || places.has(a.id)) found.push(`shells/${client}.json adds ${a.id}, which the navigation already declares`);
  }
  return found;
}

const placesWords = (main, foot) => `rail · ${main.join(', ')} · foot: ${foot.join(', ')}`;
const placeWords = (group, label, glyph) => `${group === 'foot' ? 'rail foot' : 'rail'} · ${label} · ${glyph}`;

export function expectedOf(nav, page, subject = page.subject) {
  const place = nav.places.find(p => p.id === page.place), cmd = id => nav.commands.find(c => c.id === id), f = {};
  f.title = fill(nav.product.title, { subject, place: place.label });
  f.bar = nav.bar.map(s => s.label).join(' · ');
  f.places = placesWords(nav.places.filter(p => p.group === 'main').map(p => p.label), nav.places.filter(p => p.group === 'foot').map(p => p.label));
  f.current = place.label;
  for (const p of nav.places) f[`place-${p.id}`] = placeWords(p.group, p.label, p.glyph);
  for (const p of nav.places) for (const s of p.sections ?? []) f[`section-${s.id}`] = p.id === place.id ? `${s.label} · ${s.glyph}` : null;
  f.list = place.list ? `${place.list.label} · ${place.list.fresh.label} · ${place.list.fresh.glyph}` : null;
  // A list that folds: its tab on the rail's edge and its pin, drawn whether it stands open, folded or slid out.
  f.fold = place.list?.fold ? `tab ${place.list.fold.tab} · pin ${place.list.fold.pin}` : null;
  f.trail = `from ${place.label} · ${nav.trail.actions.map(a => cmd(a).label).join(', ')}`;
  f.switch = place.views ? `trail · ${place.views.items.map(v => v.label).join(', ')}` : null;
  f.strip = place.strip ? `${place.strip.label} · ${place.strip.controls.map(c => c.label).join(', ')}` : null;
  // The agent's dock: open beside the page in its panel, with Agent in the bar.
  f.dock = `${nav.dock.label} · panel ${nav.dock.panel} · ${cmd('agent').label}`;
  for (const c of nav.commands) f[`command-${c.id}`] = `${c.home} · ${c.keys?.pc ?? 'no key'}`;
  f.theme = `bar · ${nav.theme.options.map(o => o.label).join(', ')}`;
  f.account = `bar · ${nav.commands.filter(c => c.home === 'account').map(c => c.label).join(', ')}`;
  f.status = `status bar · ${nav.status.map(s => s.label).join(', ')}`;
  f.sheet = `a sheet over the shell · ${[nav.session.sheet.choose, nav.session.sheet.title, nav.session.sheet.local].join(', ')}`;
  return f;
}

// What one page shows: on, the marks drawn signed in; pal, with the palette open; out, with the sign-in sheet over it.
export function observedOf(nav, { on, pal = [], out = [], title = null }) {
  const f = {};
  f.title = title ?? on.find(a => a['data-pp-title'])?.['data-pp-title'] ?? null;
  const bar = on.filter(a => a['data-pp-bar']);
  f.bar = bar.length ? bar.map(a => a['data-pp-label']).join(' · ') : null;
  const rail = on.filter(a => a['data-pp-place']);
  f.places = rail.length ? placesWords(rail.filter(a => a['data-pp-group'] === 'main').map(a => a['data-pp-label']), rail.filter(a => a['data-pp-group'] === 'foot').map(a => a['data-pp-label'])) : null;
  f.current = rail.find(a => 'aria-current' in a)?.['data-pp-label'] ?? null;
  for (const p of nav.places) { const a = rail.find(r => r['data-pp-place'] === p.id); f[`place-${p.id}`] = a ? placeWords(a['data-pp-group'], a['data-pp-label'], a['data-pp-glyph']) : null; }
  const sections = on.filter(a => a['data-pp-section']);
  for (const p of nav.places) for (const s of p.sections ?? []) { const a = sections.find(x => x['data-pp-section'] === s.id); f[`section-${s.id}`] = a ? `${a['data-pp-label']} · ${a['data-pp-glyph']}` : null; }
  const list = on.find(a => 'data-pp-list' in a), fresh = on.find(a => 'data-pp-list-fresh' in a);
  f.list = list && fresh ? `${list['data-pp-list']} · ${fresh['data-pp-label']} · ${fresh['data-pp-glyph']}` : null;
  const tab = on.find(a => 'data-pp-list-tab' in a), pin = on.find(a => 'data-pp-list-pin' in a);
  f.fold = tab && pin ? `tab ${tab['data-pp-list-tab']} · pin ${pin['data-pp-list-pin']}` : null;
  const steps = on.filter(a => a['data-pp-step']), acts = on.filter(a => a['data-pp-command'] && a['data-pp-where'] === 'trail');
  f.trail = steps.length ? `from ${steps[0]['data-pp-step']} · ${acts.map(a => a['data-pp-label']).join(', ')}` : null;
  const views = on.filter(a => a['data-pp-view']);
  f.switch = views.length ? `${views[0]['data-pp-where']} · ${views.map(a => a['data-pp-view']).join(', ')}` : null;
  const strip = on.find(a => a['data-pp-strip']);
  f.strip = strip ? `${strip['data-pp-strip']} · ${on.filter(a => a['data-pp-control']).map(a => a['data-pp-control']).join(', ')}` : null;
  const dock = on.find(a => a['data-pp-dock']);
  f.dock = dock ? `${dock['data-pp-dock']} · panel ${dock['data-pp-panel']} · ${on.find(a => a['data-pp-bar'] === 'agent')?.['data-pp-label'] ?? 'no Agent in the bar'}` : null;
  const reached = [...on, ...pal, ...out].filter(a => a['data-pp-command']);
  for (const c of nav.commands) {
    const all = reached.filter(a => a['data-pp-command'] === c.id);
    const at = all.find(a => a['data-pp-where'] === c.home) ?? all.find(a => a['data-pp-where'] !== 'palette') ?? all[0];
    f[`command-${c.id}`] = at ? `${at['data-pp-where']} · ${at['data-pp-keys'] || 'no key'}` : null;
  }
  const theme = on.find(a => a['data-pp-command'] === 'theme' && a['data-pp-where'] === 'bar') ?? on.find(a => a['data-pp-command'] === 'theme'), options = on.filter(a => a['data-pp-theme']);
  f.theme = theme ? `${theme['data-pp-where']} · ${options.map(a => a['data-pp-theme']).join(', ')}` : null;
  const account = on.filter(a => a['data-pp-command'] && a['data-pp-where'] === 'account');
  f.account = account.length && on.some(a => a['data-pp-bar'] === 'account') ? `bar · ${account.map(a => a['data-pp-label']).join(', ')}` : null;
  const status = on.filter(a => a['data-pp-status']);
  f.status = status.length ? `status bar · ${status.map(a => a['data-pp-label']).join(', ')}` : null;
  const sheet = out.filter(a => a['data-pp-sheet']);
  f.sheet = sheet.length ? `a sheet over the shell · ${sheet.map(a => a['data-pp-label']).join(', ')}` : null;
  return f;
}

export const stateOf = (expected, value) => (expected === null ? 'na' : value === null || value === undefined ? 'missing' : value === expected ? 'holds' : 'drifts');
export const cellsOf = (expected, observed) => Object.keys(expected).map(fact => ({ fact, expected: expected[fact], value: observed[fact] ?? null, state: stateOf(expected[fact], observed[fact]) }));

// Run in a page: every element carrying a data-pp-* attribute, with all its attributes, in document order. A mark inside
// a closed menu or palette is still drawn and counts; a mark under [hidden] or display:none counts too, as the design reads
// the drawn document, not the painted one.
export function observe(root = document) {
  return [...root.querySelectorAll('*')].filter(e => [...e.attributes].some(a => a.name.startsWith('data-pp-')))
    .map(e => Object.fromEntries([['tag', e.tagName.toLowerCase()], ...[...e.attributes].map(a => [a.name, a.value])]));
}
