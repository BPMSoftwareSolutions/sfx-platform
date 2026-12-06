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
