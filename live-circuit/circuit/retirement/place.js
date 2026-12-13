// A place of the one navigation at its own address, inside the one shell (shell.js): its head, from the navigation's
// words for the place and its section. Where this app does not draw the place yet (the shell document's elsewhere),
// the head says where it is drawn and links there. Workspace states the session as the shell holds it: who is signed
// in, until when, the workspace API and its environment, and the app's release, with the account's own commands.
// The page reads nothing of its own: the shell reads the session and the release.
import { mountShell, addressOf, client } from './shell.js';
import { navigation as N, shells, blocks, sizes } from './shell-data.js';
import { withBlocks, block, redraw } from './console-blocks.js';

const places = N.places;
const at = location.pathname.replace(/\/+$/, '');
const place = places.find(p => !p.sections && p.address === at)
  ?? places.find(p => p.sections && p.sections.some(s => addressOf(p, s.id) === at))
  ?? places.find(p => p.id === 'workspace');
const section = place.sections?.find(s => addressOf(place, s.id) === at) ?? null;
const elsewhere = (shells[client].elsewhere ?? []).find(e => e.place === place.id) ?? null;
const commands = new Map(N.commands.map(c => [c.id, c]));
const state = N.session.states;

// The shell tells the page what it holds after each draw: the head is drawn again only when what it says changes.
let host = null, shown = '', last = {};
const shell = mountShell({ place: place.id, section: section?.id ?? place.section ?? null, subject: section?.title ?? place.title,
  signIn: place.needs === 'session', changed: held => { last = held; draw(held); } });
host = document.createElement('div');
host.className = 'pp-place';
shell.page.append(host);

function draw({ session, release } = {}) {
  if (!host) return;
  const slots = { eyebrow: place.label, glyph: section?.glyph ?? place.glyph, title: section?.title ?? place.title, about: section?.about ?? place.about };
  if (elsewhere) Object.assign(slots, { note: elsewhere.note, 'note-glyph': elsewhere.glyph, link: elsewhere.link, 'link-href': elsewhere.href });
  if (place.id === 'workspace' && session) {
    const now = state.find(x => x.id === session.state);
    const fact = (label, value, glyph) => ({ label, value: value || '—', glyph });
    slots.facts = [
      fact(N.status.find(x => x.id === 'session').label, now?.label, now?.glyph ?? 'lock'),
      ...(session.who ? [fact(N.session.who.replace(' {who}', ''), session.who, 'user')] : []),
      ...(session.expires ? [fact(N.session.expires.replace(' {at}', ''), new Date(session.expires).toLocaleString(), 'clock')] : []),
      fact(N.session.sheet.workspace, session.workspace, 'cloud'),
      fact(N.bar.find(b => b.id === 'environment').label, session.environment, N.bar.find(b => b.id === 'environment').glyph),
      fact(N.status.find(x => x.id === 'client').label, shells[client].release.replace('{release}', release ?? '—'), shells[client].glyph)];
    const signedIn = session.state === 'verified';
    slots.actions = (signedIn ? ['change-workspace', 'sign-out'] : ['sign-in']).map(id => commands.get(id))
      .map(c => ({ href: '#' + c.id, label: c.label, glyph: c.glyph, about: c.about }));
  }
  const key = JSON.stringify(slots);
  if (key === shown) return;
  shown = key;
  withBlocks({ blocks, sizes, links: /^\/download$/ }, () => redraw(host, n => block(n, 'pp-head', slots)));
}
draw(last);
