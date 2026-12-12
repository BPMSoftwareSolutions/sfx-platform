// @ts-check
/**
 * What the engineering areas draw, from the published reads alone: data/commands.json names each read, its route and the contract it answers
 * (contracts/engineering.schema.json); kinds.json `areas` names the reads each area draws from. This projects their answers into what the
 * adopted design's model draws (js/engineering.js): each database's objects as rows, the record of SQL changes, the infrastructure's files,
 * the credential references, sfx-api's revisions and the commits since; and what Google Cloud runs for sfx-api (read-gcp-platform), as its
 * answer says it, for js/gcp.js. A read that answers no 200 is drawn as its absence: its command,
 * the code it answered and why it is drawn so (the command's `why`), never as an empty list that looks read. Pure.
 *
 *   routeOf(A, id, params)            the workspace path a read is sent to (/workspace + its route, each {param} filled)
 *   readsOf(A)                        every area read the page sends, once: [{ id, path, area }]
 *   engineeringRead(A, answers)       { engineering, infra, platform } from the answers by path ({ status, body, code } each)
 *   objectLoaded(key, answer)         an object read whole, as the model keeps it (S.X.src), or null where it is not one
 *   runByOf(answer)                   the capability steps an object's answer says run it
 *   engineeringParts(A, answers, opened)  the page's D's engineering parts: engineeringRead's, and the objects opened
 *   areaIdsOf(A)                      every area, in order, each followed by the areas within it (OpenTofu, within Google Cloud)
 *   commandOf(A, id)                  a command of the table, or null
 *   absentCode(A, code)               whether a code says the command is not published
 *   pricesRequestOf(A, platform)      read-gcp-sku-prices' parameters: the platform's region, the bill's currency, each service its prices name
 *   pricesPathOf(A, platform)         the workspace path the price read is sent to, each parameter in its query
 *   pricesOf(A, r)                    the price read as the estimate takes it: { answer } at 200, else { absent } (its command, code and why)
 */

/** A command of the table, or null. @param {any} A @param {string} id */
export const commandOf = (A, id) => A.commands.commands.find((/** @type {any} */ c) => c.id === id) ?? null;
/** Whether a code is one an unpublished command is answered with. @param {any} A @param {string | null | undefined} code */
export const absentCode = (A, code) => !!code && A.commands.absent.includes(code);

/** Every area, in order, each followed by the areas within it: an area within another opens from it, and is read after it. @param {any} A */
export const areaIdsOf = (A) => A.kinds.areas.order.flatMap((/** @type {string} */ id) => [id, ...Object.keys(A.kinds.areas).filter((k) => A.kinds.areas[k]?.within === id)]);

/** The workspace path a read is sent to: /workspace and its route, each {param} filled and escaped. @param {any} A @param {string} id @param {Record<string, string>} [params] */
export function routeOf(A, id, params = {}) {
  const c = commandOf(A, id);
  if (!c?.route) throw new Error(`${id} is not a read with a route`);
  return `/workspace${c.route.replace(/\{(\w+)\}/g, (/** @type {string} */ m, /** @type {string} */ k) => { if (params[k] == null) throw new Error(`${id} needs ${k}`); return encodeURIComponent(params[k]); })}`;
}

/** Every area read, once, with the path it is sent to and the area it is read for first. @param {any} A */
export function readsOf(A) {
  /** @type {{ id: string, path: string, area: string }[]} */
  const out = [];
  for (const area of areaIdsOf(A)) {
    const a = A.kinds.areas[area];
    for (const id of a.reads ?? []) {
      const path = routeOf(A, id, a.database ? { database: a.database } : {});
      if (!out.some((r) => r.path === path)) out.push({ id, path, area });
    }
  }
  return out;
}

/** What a read's absence says: its command, the code it answered and why it is drawn so; or that it is being read, where it has not answered yet. @param {any} A @param {string} id @param {any} r */
const absenceOf = (A, id, r) => ({ command: id, reading: !r, status: r?.status ?? 0, code: r?.code ?? (r ? `HTTP_${r.status}` : null), published: !!r && !absentCode(A, r.code), why: commandOf(A, id)?.why ?? '' });

/**
 * The engineering areas' data from the answers read, by path. Each area is unread (and says why) where the first read it draws from has
 * not answered 200; a later read of it (the estate's record) is named in `absent` and drawn as its own absence.
 * @param {any} A the API catalogue's documents @param {Record<string, { status: number, body: any, code?: string | null } | undefined>} answers
 */
export function engineeringRead(A, answers) {
  const K = A.kinds.areas;
  /** @type {Record<string, any>} */
  const absent = {};
  /** @type {Record<string, any>} */
  const unread = {};
  /** @type {string[]} */
  const served = [];
  /** The answer of a read, or null where it did not answer 200 (named in absent). @param {string} id @param {string} path */
  const take = (id, path) => {
    const r = answers[path];
    if (r?.status === 200 && r.body && typeof r.body === 'object') { if (!served.includes(id)) served.push(id); return r.body; }
    absent[path] = absenceOf(A, id, r);
    return null;
  };
  /** @type {Record<string, any>} */
  const got = {};
  for (const area of areaIdsOf(A)) {
    const a = K[area];
    (a.reads ?? []).forEach((/** @type {string} */ id, /** @type {number} */ i) => {
      const path = routeOf(A, id, a.database ? { database: a.database } : {});
      const body = take(id, path);
      got[`${area}:${id}`] = body;
      if (i === 0 && !body) unread[area] = absent[path];
    });
  }

  // Each database's objects, as rows [schema, name, type, length, digest, modified, uses, usedBy, columns, file].
  const databases = K.order.filter((/** @type {string} */ id) => K[id].kind === 'sql').map((/** @type {string} */ id) => {
    const inv = got[`${id}:${K[id].reads?.[0]}`];
    return { id: K[id].database, name: inv?.name ?? K[id].database, readAt: inv?.readAt ?? null, objects: (inv?.objects ?? []).map((/** @type {any} */ o) => [o.schema, o.name, o.type, o.length, o.digest, o.modified, o.uses, o.usedBy, o.columns, null]) };
  });

  // The record of SQL changes (the kinds the SQL area keeps), and what the record holds of the declarations, counted.
  const recRead = K.sql.reads?.find((/** @type {string} */ id) => commandOf(A, id)?.answer === 'engineering-change-record.v1');
  const rec = recRead ? got[`sql:${recRead}`] : null;
  const rows = (rec?.changes ?? []).map((/** @type {any} */ c) => [c.changeId, c.at, c.kind, c.mode, c.disposition, c.evidence, c.note, c.objects.map((/** @type {any} */ o) => [o.object, o.type, o.before, o.after])]);
  const kept = new Set(K.sql.recordKinds ?? []);
  const sqlRows = rows.filter((/** @type {any[]} */ r) => kept.has(r[2]));
  const declRows = rows.filter((/** @type {any[]} */ r) => !kept.has(r[2]));
  const declarations = rec ? { changes: declRows.length, kinds: [...new Set(declRows.map((/** @type {any[]} */ c) => c[2]))], first: declRows[0]?.[1] ?? null, last: declRows.at(-1)?.[1] ?? null, objects: new Set(declRows.flatMap((/** @type {any[]} */ c) => c[7].map((/** @type {any[]} */ o) => o[0]))).size } : null;

  const conf = got[`infrastructure:${K.infrastructure.reads?.[0]}`];
  const creds = got[`credentials:${K.credentials.reads?.[0]}`];
  const rel = got[`releases:${K.releases.reads?.[0]}`];
  const revisions = (rel?.revisions ?? []).map((/** @type {any} */ r) => ({ n: r.revision, image: r.image, built: r.built.commit, at: r.built.at, subject: r.built.subject, files: r.files, accepted: r.acceptance }));
  const serving = rel ? revisions.find((/** @type {any} */ r) => r.n === rel.serving) ?? null : null;
  // What Google Cloud runs for sfx-api, as its read answers it; null until it answers (the Google Cloud area is then drawn as its absence).
  const gcpArea = K.order.find((/** @type {string} */ id) => K[id].kind === 'gcp');
  const platform = gcpArea ? got[`${gcpArea}:${K[gcpArea].reads?.[0]}`] ?? null : null;
  const readAt = databases.map((/** @type {any} */ d) => d.readAt).filter(Boolean).sort()[0] ?? null;

  return {
    engineering: {
      source: { at: readAt },
      databases,
      record: sqlRows,
      declarations,
      credentials: (creds?.references ?? []).map((/** @type {any} */ c) => ({ reference: c.reference, named: c.namedBy, version: c.version, storedAt: c.storedAt, storedBy: c.storedBy, etag: c.etag ?? null, sealed: c.sealed ?? null, rotatedAt: c.rotatedAt ?? null, revokedAt: c.revokedAt ?? null, scope: c.scope ?? null })),
      releases: {
        serving: rel?.serving ?? null, cluster: rel?.cluster ?? null, namespace: rel?.namespace ?? null, revisions,
        built: serving ? [serving.built, serving.at, serving.subject] : null,
        since: (rel?.commits ?? []).map((/** @type {any} */ c) => [c.commit, c.at, c.subject]),
      },
      unread, absent, served,
    },
    platform,
    infra: { root: conf?.root ?? null, files: (conf?.files ?? []).map((/** @type {any} */ f) => ({ path: f.path, text: f.text, digest: f.digest })) },
  };
}

/** An object read whole, as the model keeps it (S.X.src): its source, digest and what it uses and is used by; null where it is not one. @param {string} key @param {any} body */
export function objectLoaded(key, body) {
  if (!body || body.contractId !== 'estate-sql-object.v1') return null;
  return { key, database: body.database, object: body.object, type: body.type, digest: body.digest, source: body.source, uses: body.uses, usedBy: body.usedBy, columns: body.columns };
}

/** The capability steps an object's answer says run it, as the model keeps them ([capability, operation]). @param {any} body @returns {[string, string][]} */
export const runByOf = (body) => (body?.runBy ?? []).map((/** @type {any} */ s) => /** @type {[string, string]} */ ([s.capability, s.operation]));

/** The engineering parts of the page's D: what the answers read so far project to, with the sources and steps read of the objects opened.
 *  @param {any} A @param {Record<string, any>} [answers] @param {{ sources: Record<string, any>, runBy: Record<string, [string, string][]> }} [opened] */
export const engineeringParts = (A, answers = {}, opened = { sources: {}, runBy: {} }) => ({ ...engineeringRead(A, answers), sources: opened.sources, runBy: opened.runBy });

/**
 * read-gcp-sku-prices' parameters (contracts/engineering.schema.json read-gcp-sku-prices-request.v1): the region the platform runs in, as
 * read-gcp-platform answers it; the currency data/scale.json bill.reads names; and each distinct service among the bill's prices with a SKU.
 * @param {any} A @param {any} platform read-gcp-platform's answer
 */
export function pricesRequestOf(A, platform) {
  const B = A.scale.bill;
  return { region: platform.cluster.region, currency: B.reads.currency, services: [...new Set(Object.values(B.prices).filter((/** @type {any} */ p) => p.sku).map((/** @type {any} */ p) => p.sku.service))] };
}

/** The workspace path the price read is sent to: its route, then region, currency and one services parameter for each service. @param {any} A @param {any} platform */
export function pricesPathOf(A, platform) {
  const q = pricesRequestOf(A, platform), p = new URLSearchParams({ region: q.region, currency: q.currency });
  for (const s of q.services) p.append('services', s);
  return `${routeOf(A, A.scale.bill.reads.via)}?${p}`;
}

/**
 * The price read as the estimate takes it: its answer where it answered 200; else its absence, as every read's is drawn (its command, the code
 * it answered and why), and every price stays as the bill declares it. @param {any} A @param {{ status: number, body: any, code?: string | null } | undefined} r
 */
export function pricesOf(A, r) {
  if (r?.status === 200 && r.body && typeof r.body === 'object') return { answer: r.body, absent: null };
  return { answer: null, absent: absenceOf(A, A.scale.bill.reads.via, r) };
}
