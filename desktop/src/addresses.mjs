// The desktop's addresses: every page is at the address the web serves it (/circuit/...), on the app's own server.
// An sfx:// link names such a page (sfx://circuit/explorer?capability=... is /circuit/explorer?capability=...), and a
// window opens only the host's own pages.
const PAGE = /^\/circuit(?:\/[a-z0-9][a-z0-9.-]*)+$/;

// The page an sfx:// link names, or null for anything that is not one of the app's pages.
export function addressOfLink(link) {
  if (typeof link !== 'string' || link.length > 2048 || !link.startsWith('sfx://')) return null;
  let url;
  try { url = new URL(link); } catch { return null; }
  if (url.protocol !== 'sfx:' || url.host !== 'circuit' || url.username || url.password || url.port || url.hash) return null;
  const raw = link.slice('sfx://'.length).split(/[?#]/)[0];
  if (/%|\\|\/\.\.?(?:\/|$)/.test('/' + raw)) return null;
  const address = ('/circuit' + url.pathname).replace(/\/+$/, '');
  return PAGE.test(address) ? address + url.search : null;
}
export const linkOf = address => 'sfx://' + address.replace(/^\//, '');

// Whether a window may show this URL: one of the host's own pages, never its workspace transport or another origin.
export function pageAllowed(origin, href) {
  try {
    const url = new URL(href);
    return url.origin === origin && PAGE.test(url.pathname);
  } catch { return false; }
}

// Whether the walk may open this URL: one of the host's own pages, or any page on the web. A walk is robotic process
// automation — the work a person would do in a browser — so the address it is given is any address, and what keeps a
// page that is not ours away from what is ours is the window it is walked in (main.mjs), never a list of sites.
// Credentials in the address are refused: a walk carries nobody's sign-in, and one written there would be read back.
export function walkAllowed(origin, href) {
  if (pageAllowed(origin, href)) return true;
  try {
    const url = new URL(href);
    return ['http:', 'https:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}

// What a walked page of this application may ask the app for. A walk reads the app and presses it, and decides
// nothing, so the window it opens is answered only the reads a page needs to draw itself as the person it is: who the
// person is, whether the session verifies, and a preference's value. It is never answered anything that acts as the
// person — signing in or out, moving the workspace, writing a preference, opening a window, reaching the disk, or
// asking for a walk of its own. A preference read names no value; naming one is a write, and is refused with the rest.
const WALKED_READS = new Set(['status', 'verify']);
export function walkedMayAsk(name, argument) {
  return WALKED_READS.has(name) || (name === 'preference' && argument?.value === undefined);
}

// Whether this URL is one of the host's own pages. The walk's window for a page that is not ours may reach neither
// the host nor its transport, so nothing of this application's is in reach of a page it walks.
export const ofTheHost = (origin, href) => { try { return new URL(href).origin === origin; } catch { return false; } };
