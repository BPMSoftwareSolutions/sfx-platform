// Sign-in on the web: the one shell (shell.js) at the place the return address belongs to, its sign-in sheet open over
// it. The sheet posts { identifier, password } to the same-origin session transport (the shell's web carrier), which
// runs authenticate-ide-user through the identity host; the bearer never reaches this script, it lives in an HttpOnly
// cookie. Signed in, or already signed in, the page asked for opens: only a same-origin circuit or operator address
// (access-policy.mjs), and never a repeated request or execution. This public gate reads no estate, scene or event data.
import { mountShell, addressOf } from './shell.js';
import { navigation as N } from './shell-data.js';
import { safeReturn } from './access-policy.mjs';

const target = safeReturn(new URLSearchParams(location.search).get('return'));
const path = new URL(target, location.origin).pathname;
// The place the return address belongs to, and its section: the sheet says which page opens once signed in.
const place = N.places.find(p => p.address === path || p.views?.items.some(v => v.address === path)
  || p.sections?.some(s => addressOf(p, s.id) === path)) ?? N.places.find(p => p.id === N.product.home);
const section = place.sections?.find(s => addressOf(place, s.id) === path)?.id ?? null;
let leaving = false;
const open = () => { if (!leaving) { leaving = true; location.assign(target); } };
const shell = mountShell({ place: place.id, section, subject: N.session.sheet.title, reload: () => location.reload(),
  signedIn: open, changed: ({ session }) => { if (session.state === 'verified') open(); } });
shell.signIn();
