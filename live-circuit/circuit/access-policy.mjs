// Shared route policy, also used by the login page. Returning through sign-in
// navigates to a view only; it never repeats a request or an execution.
export function safeReturn(value) {
  if (typeof value !== 'string' || value.length > 4096 || /[\\\x00-\x20\x7f]/.test(value) || !value.startsWith('/') || value.startsWith('//')) return '/circuit/explorer';
  try {
    const url = new URL(value, 'https://return.invalid');
    if (url.origin !== 'https://return.invalid' || /%2f|%5c|%00/i.test(url.pathname)) return '/circuit/explorer';
    // A circuit page (Maintenance's views and the API catalogue among them) or a projects section
    // (/circuit/projects/<section>), which signing in returns to.
    const circuit = url.pathname === '/circuit' || url.pathname === '/circuit/' ||
      /^\/circuit\/(?:projects\/)?[a-z][a-z0-9-]*$/.test(url.pathname) && !['/circuit/login', '/circuit/home', '/circuit/deck', '/circuit/decks', '/circuit/deck-slide'].includes(url.pathname);
    if (!circuit && !['/operator', '/operator/enrollment'].includes(url.pathname)) return '/circuit/explorer';
    // Keep selection and run context, but never carry credentials through a URL.
    for (const key of [...url.searchParams.keys()]) if (/password|token|identifier|credential|authorization/i.test(key)) url.searchParams.delete(key);
    return url.pathname + url.search;
  } catch { return '/circuit/explorer'; }
}

// The addresses of the places a person may open signed out (the navigation's needs: none, at each section's address):
// the server sends them without a session, and the session guard leaves them standing when one ends.
export const openAddresses = navigation => new Set(navigation.places.filter(p => p.needs === 'none')
  .flatMap(p => p.sections ? p.sections.map(s => p.address.replace('{section}', s.id)) : [p.address]));

export const loginLocation = target => '/circuit/login?return=' + encodeURIComponent(safeReturn(target));
