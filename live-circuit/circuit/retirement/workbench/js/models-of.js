// @ts-check
/**
 * The model roles and their providers the workbench draws (contracts/models.schema.json), from the outputs of
 * analysis-read-capability-model-invocation-declaration's retained runs: each is one capability's model invocations as the estate resolved
 * them when the run read them (its invocations, response policies, instruction segments and model configuration). The newest read of each
 * capability is drawn. Each invocation is a role: its declared request ID, the operation that invokes the model, the port capability that
 * invokes it (via), the provider it selects, its response format and schema, and its instructions, each static text as written and each
 * input by its name. Each provider a role selects is a provider: its declared ID, its configured model and its adapter. Nothing is made up:
 * a capability with no kept read has no role here. Pure.
 *
 *   modelsOf(reads, about) → the models document; reads are [{ run, at, output }], newest first; about says what was read: {n} the runs read,
 *                            {caps} the capabilities drawn, {day} the day of the newest read
 */

export const MODELS_CAPABILITY = 'analysis-read-capability-model-invocation-declaration';

const slug = (/** @type {string} */ s) => String(s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^[^a-z]+/, '').replace(/-+$/, '').slice(0, 80) || 'x';
const cut = (/** @type {string} */ s, /** @type {number} */ n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const rowsOf = (/** @type {any} */ v) => (Array.isArray(v) ? v.filter((x) => x?.row_state === 'ROW') : []);

/** A declared response schema by its name, else as declared inline, by its digest. @param {any} p */
function schemaOf(p) {
  if (!p?.response_schema) return null;
  let named = null;
  try { const s = JSON.parse(p.response_schema); named = typeof s.$id === 'string' ? s.$id : typeof s.title === 'string' ? s.title : null; } catch { /* the digest names it */ }
  return cut(named ?? `declared inline · sha256 ${String(p.response_schema_sha256_utf16le ?? '').slice(0, 12)}`, 160);
}

/** @param {{ run: string, at?: string | null, output: any }[]} reads @param {string} about */
export function modelsOf(reads, about) {
  /** @type {Map<string, any>} */
  const newest = new Map();
  for (const r of reads) {
    const row = r.output?.contractId === `${MODELS_CAPABILITY}-result.v1` && r.output.status === 'READ' ? r.output.rows?.[0] : null;
    if (!row?.capability_id || newest.has(row.capability_id)) continue;
    try { newest.set(row.capability_id, JSON.parse(row.resolution_json)); } catch { /* an unreadable resolution is no read */ }
  }
  /** @type {any[]} */
  const roles = [];
  /** @type {Map<string, any>} */
  const providers = new Map();
  for (const [cap, d] of newest) {
    if (rowsOf(d.model_invocation_summary)[0]?.declaration_state !== 'DECLARED') continue;
    for (const m of rowsOf(d.model_invocations)) {
      const conf = (/** @type {string} */ name) => rowsOf(d.model_configuration).find((c) => c.invocation_id === m.invocation_id && c.value_name === name)?.value ?? null;
      const policy = rowsOf(d.response_policies).find((p) => p.invocation_id === m.invocation_id);
      const segs = rowsOf(d.instruction_segments).filter((s) => s.invocation_id === m.invocation_id)
        .sort((a, b) => (a.message_role === b.message_role ? a.segment_ordinal - b.segment_ordinal : a.message_role === 'system' ? -1 : 1));
      const say = (/** @type {string} */ role) => segs.filter((s) => s.message_role === role).map((s) => (s.segment_kind === 'static' ? s.static_text ?? '' : `{${s.input_name}}`)).join('');
      const via = slug(m.platform_capability_id ?? m.binding_id ?? 'model');
      const selection = slug(m.provider_id);
      if (!providers.has(selection)) providers.set(selection, { id: selection, name: cut(String(m.provider_id), 60), model: conf('configuredModel') ? cut(String(conf('configuredModel')), 60) : null, via, dialect: cut(String(conf('adapterIdentity') ?? m.binding_id ?? m.provider_kind ?? '—'), 120), glyph: 'sparkle', tone: 'plain' });
      const local = String(m.operation_id).startsWith(`${cap}.`) ? String(m.operation_id).slice(cap.length + 1) : String(m.operation_id);
      roles.push({
        id: slug(m.request_id ?? `${cap}-${m.invocation_id}`), capability: cap, ops: [local], via, selection,
        format: policy?.response_format === 'json' ? 'json' : policy?.response_format === 'text' ? 'text' : 'typed',
        schema: schemaOf(policy), instructions: cut([say('system'), say('user')].filter(Boolean).join('\n\n'), 4000),
      });
    }
  }
  const said = String(about).replace('{n}', String(reads.length)).replace('{caps}', [...newest.keys()].join(', ') || '—').replace('{day}', String(reads[0]?.at ?? '—').slice(0, 10));
  return { $schema: 'contracts/models.schema.json', about: cut(said, 1200), providers: [...providers.values()], roles };
}
