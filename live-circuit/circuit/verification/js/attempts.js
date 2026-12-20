// @ts-check
// Per-device references only. The published run and its receipts remain authoritative.
// Write the start synchronously so a closed window or failed admission leaves an open attempt.
// Independent keys prevent one tab from replacing another tab's attempt.
import { sha256 } from '../../sej/js/declaration.js';

const prefix = 'sfx.verification.index.1.';
const kinds = new Set(['conversion','repair','publication','parity','verification','reading']);
const outcomes = new Set(['admitted','returned','failed','refused','unconfirmed','partial','written','compared','cancelled','checked','different']);
const digest = (/** @type {any} */ v) => typeof v === 'string' && /^sha256:[a-f0-9]{64}$/.test(v) ? v : null;
const ref = (/** @type {any} */ v) => typeof v === 'string' && v ? sha256(v) : null;
const keyOf = (/** @type {any} */ s) => s?.state === 'verified' && s.workspace && s.who
  ? prefix + sha256(JSON.stringify([s.workspace,s.who])) + '.' : null;

/** @type {null | (() => any)} */
let session = null;
let missed = false;
/** @param {{session:()=>any}} shell */
export function bindAttempts(shell) { session = () => shell.session(); }

/** @param {string} kind @param {string} subject @param {any} [options] */
export function beginAttempt(kind, subject, options = {}) {
  const none = (/** @type {string} */ _state, /** @type {any} */ _details = {}) => {};
  if (!kinds.has(kind)) return none;
  const key = keyOf(options.session ?? session?.());
  if (!key) { if (session) missed = true; return none; }
  try {
    const store = options.store ?? globalThis.localStorage;
    const id = globalThis.crypto.randomUUID(), start = Date.now();
    const entry = { id, kind, subject:ref(subject), revision:digest(options.revision),
      previous:ref(options.previous), start, client: globalThis.sidefx?.shell ? 'desktop' : 'web' };
    let sequence = 0, finished = false;
    const record = (/** @type {string} */ state, /** @type {any} */ details = {}) => {
      if (finished || (state !== 'started' && !outcomes.has(state))) return;
      const step = sequence++;
      try {
        store.setItem(key + id + '.' + step, JSON.stringify({ ...entry, step, state, at:Date.now(),
          run:ref(details.run), digest:digest(details.digest), related:ref(details.related),
          ...(Number.isSafeInteger(details.checked) && details.checked >= 0 ? {checked:details.checked} : {}) }));
      } catch { missed = true; }
      finished = state !== 'started' && state !== 'admitted';
    };
    record('started');
    return record;
  } catch { missed = true; return none; }
}

/** A report of references and gaps, never a source for a disposition. @param {any} [options] */
export function attemptIndex(options = {}) {
  const key = keyOf(options.session ?? session?.());
  const rows = [];
  let incomplete = missed;
  if (!key) return { rows, incomplete:true };
  try {
    const store = options.store ?? globalThis.localStorage;
    for (let i = 0; i < store.length; i++) {
      const name = store.key(i);
      if (!name?.startsWith(key)) continue;
      try {
        const {id, kind, subject, revision, previous, start, client, step, state, at, run, digest:pin, related, checked} = JSON.parse(store.getItem(name));
        if (!/^[a-f0-9-]{36}$/.test(id) || name !== key + id + '.' + step || !kinds.has(kind) ||
            ![start,step,at].every(Number.isSafeInteger) || (state !== 'started' && !outcomes.has(state)) ||
            !['desktop','web'].includes(client) || !digest(subject) ||
            ![revision,previous,run,pin,related].every(p => p === null || digest(p))) { incomplete=true; continue; }
        rows.push({id,kind,subject,revision,previous,start,client,step,state,at,run,digest:pin,related,
          ...(Number.isSafeInteger(checked) ? {checked} : {})});
      } catch { incomplete=true; }
    }
  } catch { incomplete=true; }
  rows.sort((a,b) => a.start - b.start || a.id.localeCompare(b.id) || a.step - b.step);
  for (const [i,r] of rows.entries()) if (r.step !== (rows[i-1]?.id === r.id ? rows[i-1].step + 1 : 0)) incomplete = true;
  return { rows, incomplete };
}

/** @param {any} admission */
export function trackAdmission(admission) {
  const command = admission?.subject, request = admission?.input;
  const kind = command === 'author-capability' ? 'repair' : command === 'publish-host-capabilities' ? 'publication' :
    ['read-code-into-circuit','parse-frontend-syntax','read-repository-into-circuits'].includes(command) ? 'reading' : '';
  return beginAttempt(kind, request?.declaration?.id ?? request?.file?.path ?? request?.file?.name ?? command,
    {revision:request?.file?.digest ?? request?.expectedDigest});
}
