// Emit one batch for API catalogue > SQL > estate. Nothing connects here.
// Default to upgrading the installed receipt. The original publication
// remains reproducible as "baseline" for the ledger and rollback checks.
// The complete starting modules and the selected modules are pinned by
// UTF-16LE SHA-256. Publish saves both versions. Activate and rollback
// accept only the exact pair and never edit a different selected version.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const observer = 'analysis.fixture_evidence_v1';
const pin = '9888f5c2ae780a0029fe36b61c9c37c9bbb6db1142350064c4ab676520c3d855';
const helper = readFileSync(new URL('capture-answer.sql', import.meta.url), 'utf8');
if (createHash('sha256').update(helper, 'utf16le').digest('hex') !== pin) throw Error('Capture procedure changed');

const quote = text => "N'" + text.replaceAll("'", "''") + "'";
const hash = sql => `LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',${sql}),2))`;
const requirePin = (sql, digest) => `IF ISNULL(${hash(sql)},'')<>'${digest}' THROW 51000,'DIGEST_MISMATCH',1;`;
const source = name => `OBJECT_DEFINITION(OBJECT_ID(N'${name}',N'P'))`;
const key = digest => 'fixture-evidence-v1:' + digest;
const saved = digest => `(SELECT TOP(1) document FROM model.declaration_document WHERE capability_id=N'${key(digest)}' AND digest='sha256:${digest}' ORDER BY ordinal DESC)`;
const store = (variable, digest) => `EXEC model.store_declaration @capability_id=N'${key(digest)}',@digest='sha256:${digest}',@expected=NULL,@document=${variable};
${requirePin(saved(digest), digest)}`;

function capture(operation, value, scope = '@conv') {
  return `EXEC ${observer} @event='answer',@scope=${scope},@operation=N'${operation}',@value=${value};`;
}
const parent = (operation, value = '@fixtureValue', scope) =>
  capture('request-capability-from-objective-v3.' + operation, value, scope);
const report = (operation, value) => capture('generate-executive-financial-report.' + operation, value, '@fixtureScope');
const stack = variable => `(SELECT TOP(1) value FROM OPENJSON(${variable}) ORDER BY TRY_CONVERT(int,[key]) DESC)`;
const append = sql => 'value+CHAR(10)+' + quote(sql);
const insert = sql => quote(sql) + '+CHAR(10)+value';
const replace = (from, to) => `REPLACE(value,${quote(from)},${quote(to)})`;
const set = replace('SELECT (SELECT', 'SET @fixtureValue=(SELECT');
const close = (name, scope) => replace(') value;', `); ${parent(name, '@fixtureValue', scope)} SELECT @fixtureValue value;`);

const reportScope = ` DECLARE @fixtureStack nvarchar(max)=analysis.objective_loop_state_get_v1(N'oag_stack'); DECLARE @fixtureScope nvarchar(64)=${stack('@fixtureStack')}; DECLARE @fixtureReport nvarchar(max);`;
const clear = (...fields) => fields.map(key => ` EXEC analysis.put_session_text @key=N'efr_${key}',@value=NULL;`).join('');
const incoming = (op, release = '') => append(reportScope.replace('DECLARE @fixtureStack',release+'DECLARE @fixtureStack') +
  ' IF @fixtureScope IS NOT NULL ' + report(op, '@input'));
const outgoing = op => replace(') AS [value];',`); IF @fixtureScope IS NOT NULL ${report(op,'@fixtureReport')} SELECT @fixtureReport AS [value];`);
const collect = replace('SELECT (SELECT','SET @fixtureReport=(SELECT');

const changes = [{
  name: 'analysis.objective_agent_step_typed_v1',
  before: 'be54af1b400355976b719416b5504eaebe44bf48b4e14e47985595bb87db4e74',
  after: 'e8f5844344f197f24a256a7e7e6f8966a432bb434cfd84c413efd493a2e0bc95',
  lines: {
    56: append(`  IF EXISTS(SELECT 1 FROM OPENJSON(@input) WHERE [key]=N'captureFixtureEvidence' AND type=3 AND value=N'true') AND JSON_VALUE(@input,'$.conversationId') IS NULL AND ISNULL((SELECT COUNT(*) FROM OPENJSON(@stack)),0)=0
   EXEC analysis.fixture_evidence_v1 @event='open',@scope=@conv;`),
    420: replace('SELECT (SELECT', 'DECLARE @fixtureValue nvarchar(max)=(SELECT'),
    422: close('compose'),
    562: quote('  ' + parent('prepare-variation', '@variationRequest') + ' ') + '+value',
    571: quote(`  DECLARE @fxScope nvarchar(64)=${stack('@stack')}; `) + '+' + set,
    572: close('compose-model', '@fxScope'),
    908: append('  -- This answer is already retained as invocationResult.'),
    997: set, 1002: close('observe'),
    1063: set, 1068: close('record-prepare'),
    1135: append(`  DECLARE @fixtureReceipt nvarchar(max);
  ${parent('return:result', '@xout')}
  EXEC analysis.fixture_evidence_v1 @event='close',@scope=@conv,@result=@fixtureReceipt OUTPUT;
  IF @fixtureReceipt IS NOT NULL SET @xout=JSON_MODIFY(@xout,'$.fixtureEvidence',JSON_QUERY(@fixtureReceipt));`),
  },
}, {
  name: 'analysis.finance_executive_report_step',
  before: '1df57f378b1df934901cc9496f64a438a8165c49259f2cce52bbabdc602acfdc',
  after: '52f0ad06ff551c747e83632772313039b5ec76bd54e2b884e71614d74560a91a',
  lines: {
    6: append(reportScope),
    42: insert(` IF @step=N'identify' IF @fixtureScope IS NOT NULL ${report('analyze','@input')}`),
    88: collect, 96: outgoing('compose'),
  },
}, {
  name: 'analysis.finance_executive_report_review',
  before: 'a215f2980f58e989f8b0cd4246c353922e4f48f7f818623ff4fac89ba3e6314e',
  after: '4f9d6cb240d72fdb3a8916f5a5822208277275706c9ac4632b936e9ffea5a1e3',
  lines: { 6: incoming('model'), 32: collect, 40: outgoing('review') },
}, {
  name: 'analysis.finance_executive_report_render',
  before: '216cc4fe86f6c0df5ae301d65589358ae51eb2741e6903b63654c0a6bab3c484',
  after: 'c8d25191f3b9ecb8e8b4abf2c6d932487da59780fafa435f80bda99156e49496',
  lines: {
    6: incoming('review-model', clear('system', 'rules', 'evidence') + ' '),
    27: replace("EXEC analysis.put_session_text @key=N'efr_model',@value=@mt;",
      clear('model_author', 'narrative_author') + " EXEC analysis.put_session_text @key=N'efr_model',@value=@mt;"),
  },
}, {
  name: 'analysis.finance_executive_report_finish',
  before: 'bc7d23eac5045ec099d8bc4b2579e429fcb446e081c6fcd479996180d62a6d9b',
  after: '2458ae0b6733b34a80a0e0ae0889a52c83b0288c22eae346ef2921800593ad4d',
  lines: { 6: append(reportScope), 123: collect, 132: outgoing('finish') },
}];

// Capture the producer's result before handing it to a separate caller.
// Act on the selected declaration, including any earlier hooks it carries.
const terminals = [
  ['analysis.finance_position_normalize_step', 238, 245, 'normalize-financial-position.return',
    '27c2f00a651f0cde95ff64c01285a9cb589e938b71b339dcc7e880901e3444d6', '3fb6384fcc446e75608a937aa9a84a07c58112a7beb8fdbab00d45dcec6d6c71'],
  ['analysis.finance_fpa_score_step', 134, 173, 'score-financial-performance.return',
    'ed937464f452eee6085caba4ed056deecffb05a5d6db6d05f7df26a6699db5ae', '69c2b5c4d0f71ae0987c0dea99aa751b9f3facddb61320111a2dd274aafd7b19'],
  ['analysis.finance_position_analysis_step', 75, 100, 'analyze-financial-position.analyze',
    'c932e845e48e11577ed7c7536c9caef87e449118f29345cbdf08431cb447a39c', '175725be3d5f0b2d2ce40777d8bc7abc5b9932df9ea76da4c9710cc6a205f6fd'],
  ['analysis.finance_statements_scrape_step', 112, 116, 'read-yahoo-financial-statements.return',
    '44c64a78e239daf026841501f136f9d915fbc4ae354432570b112c4cb3724384', 'ba3fd4f3fb14046158e5f8cbbd5c8f2d7612cdee89d48cb269bfe9a085c4af5b'],
  ['analysis.finance_executive_report_step', 135, 144, 'generate-executive-financial-report.return',
    '52f0ad06ff551c747e83632772313039b5ec76bd54e2b884e71614d74560a91a', '489a31f3a9f718e6abb93c453f2d646c88a1a78a72ab1c1a20cb7c53f2955ae3'],
  ['analysis.artifact_output_deliver', 39, 47, 'deliver-estate-artifact.deliver',
    'b11fa34b7c041820868758b2a7374f52b0f79301ade030286e70ec83f64e54de', '9f3d6c6f00145f0541ce3ad438da39487634ade9db58fc30094523d87d973962'],
  ['analysis.download_artifact_step', 33, 35, 'download-artifact.return',
    '4285c5791db1a12b46eb34f0c21bbda2bc2ac922bdbcabaa5c8f2015adec0534', '4f003de6f6bffc03b194687178d345d0eea5899af865333b753dc646f575debf'],
];
for (const [name, start, end, op, before, after] of terminals) {
  const existing = changes.find(c => c.name === name);
  if (existing && existing.after !== before) throw Error('Terminal revision mismatch');
  const change = existing ?? { name, before, lines: {} };
  // The first publication inserted a scope line and an incoming capture
  // above this SELECT. The generator starts from the original source.
  const offset = existing ? 2 : 0;
  change.after = after;
  change.lines[start-offset] = replace('SELECT (SELECT','DECLARE @fxClose6 nvarchar(max)=(SELECT');
  change.lines[end-offset] = replace(name.includes('artifact') ? ') AS value;' : ') AS [value];',
    `); DECLARE @fxOwner6 nvarchar(64)=TRY_CONVERT(nvarchar(64),SESSION_CONTEXT(N'fixture.opt#0')); IF @fxOwner6 IS NOT NULL ${capture(op, '@fxClose6', '@fxOwner6')} SELECT @fxClose6 AS [value];`);
  if (!existing) changes.push(change);
}

// Only the outer admission opens a collector. Loop turns and nested
// executions must continue contributing to the same receipt.
const originalOpen = `  IF EXISTS(SELECT 1 FROM OPENJSON(@input) WHERE [key]=N'captureFixtureEvidence' AND type=3 AND value=N'true') AND JSON_VALUE(@input,'$.conversationId') IS NULL AND ISNULL((SELECT COUNT(*) FROM OPENJSON(@stack)),0)=0
   EXEC analysis.fixture_evidence_v1 @event='open',@scope=@conv;`;
const automaticOpen = `  IF ISNULL((SELECT COUNT(*) FROM OPENJSON(@stack)),0)=0
  BEGIN
   EXEC analysis.fixture_evidence_v1 @event='open',@scope=@conv;
   ${parent('prepare-catalogue', '@input')}
   IF DATALENGTH(CONVERT(varchar(max),@input COLLATE Latin1_General_100_BIN2_UTF8))>4096
   BEGIN
    DECLARE @fxRequest nvarchar(max)=JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@input,'$.route',NULL),'$.status',NULL),'$.rankedCapabilities',NULL);
    ${parent('prepare-catalogue:input', '@fxRequest')}
   END;
  END;`;
const upgrade = [{
  name: observer, before: pin, after: 'acf303c1fe79c3eca22dd0e4ba10b9ff601f7fedfa26df9b8701f6909342b3dd',
  edits: [
    ['IF @scope IS NULL OR TRY_CONVERT(uniqueidentifier,@scope) IS NULL OR LEN(@scope)<>36 RETURN;',
      `IF NULLIF(@scope,N'') IS NULL RETURN;
 IF TRY_CONVERT(uniqueidentifier,@scope) IS NULL OR LEN(@scope)<>36 SET @scope=LOWER(CONVERT(nvarchar(36),CONVERT(uniqueidentifier,CONVERT(binary(16),HASHBYTES('SHA2_256',N'fixture-scope:'+@scope)))));`],
    ["IF @event<>'answer' OR @operation IS NULL OR ISNULL(ISJSON(@value),0)<>1 OR DATALENGTH(@value)>524288 RETURN;",
      `IF @event<>'answer' OR @operation IS NULL OR ISNULL(ISJSON(@value),0)<>1 RETURN;
 -- Keep public HTTP data separately from its protected binding. Apply all exclusions below.
 IF @operation=N'http-exchange.return:body' AND JSON_QUERY(@value,'$.opaqueCredentialBinding') IS NOT NULL SET @value=JSON_MODIFY(@value,'$.opaqueCredentialBinding',NULL);
 IF @operation=N'http-exchange.assign:public' AND JSON_QUERY(@value,'$.request.context.opaqueCredentialBinding') IS NOT NULL SET @value=JSON_MODIFY(@value,'$.request.context.opaqueCredentialBinding',NULL);
 IF DATALENGTH(@value)>524288 RETURN;`],
  ],
}, {
  name: changes[0].name, before: changes[0].after, after: 'fff873fe9fcb3cc5a12892578dbf0c5dec5e83c7c6a13b7b23f9327346598f6b',
  edits: [[originalOpen, automaticOpen]],
}];

function prepare({ name, before, after, lines, edits }) {
  if (edits) return `SET @old=${source(name)};
${requirePin('@old', before)}
SET @doc=${edits.reduce((expr, [old, next]) => `REPLACE(${expr},${quote(old)},${quote(next)})`, '@old')};
${requirePin('@doc', after)}`;
  return `SET @old=${source(name)};
${requirePin('@old', before)}
SELECT @doc=STRING_AGG(CONVERT(nvarchar(max),CASE ordinal
${Object.entries(lines).map(([line, sql]) => ' WHEN ' + line + ' THEN ' + sql).join('\n')}
 ELSE value END),CHAR(10)) WITHIN GROUP(ORDER BY ordinal) FROM STRING_SPLIT(@old,CHAR(10),1);
${requirePin('@doc', after)}`;
}

export function batch(action, revision = 'automatic') {
  if (!['baseline','automatic'].includes(revision)) throw Error('Unknown receipt revision');
  const baseline = revision === 'baseline', selected = baseline ? changes : upgrade;
  if (action === 'readback') return (baseline ? [{ name: observer, after: pin }, ...selected] : selected)
    .map(({name, after}) => `SELECT N'${name}' moduleName, ${hash(source(name))} selectedDigest,
  ${hash(saved(after))} publishedDigest`).join('\nUNION ALL\n') + ';';
  if (!['publish','activate','rollback'].includes(action)) throw Error('Choose publish, activate, rollback or readback');
  const publish = action === 'publish', rollback = action === 'rollback';
  const body = selected.map(change => {
    const { name, before, after } = change;
    if (publish) return [prepare(change), baseline ? store('@old', before) : requirePin(saved(before), before), store('@doc', after)].join('\n');
    const from = rollback ? after : before, to = rollback ? before : after;
    return `${requirePin(source(name), from)}
${requirePin(saved(from), from)}
SET @doc=${saved(to)};
${requirePin('@doc', to)}
SET @stmt=STUFF(@doc,1,6,N'ALTER');
EXEC sys.sp_executesql @stmt;
${requirePin(source(name), to)}`;
  });
  // On rollback no caller selects the helper. Keep its pinned body for
  // inspection and reactivation, never drop an object on a shared estate.
  const setup = !baseline ? '' : publish ? `SET @doc=${quote(helper)};
${requirePin('@doc', pin)}
${store('@doc', pin)}` : `SET @doc=${saved(pin)};
${requirePin('@doc', pin)}
IF OBJECT_ID(N'${observer}') IS NULL EXEC sys.sp_executesql @doc;
${requirePin(source(observer), pin)}`;
  return `SELECT CAST(NULL AS nvarchar(40)) status,CAST(NULL AS nvarchar(71)) digest WHERE 1=0;
SET NOCOUNT ON;
IF DB_NAME()<>'sidefx' OR @@TRANCOUNT=0 THROW 51000,'WRONG_TARGET',1;
DECLARE @lock int,@old nvarchar(max),@doc nvarchar(max),@stmt nvarchar(max);
EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode='Update',@LockOwner='Transaction',@LockTimeout=15000;
IF @lock<0 THROW 51000,'BUSY',1;
${setup}
${body.join('\n')}
${publish ? '' : "SELECT N'CHECKED_AND_ACTIVE' status,N'sha256:'+" + hash(source(selected[0].name)) + ' digest;'}`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(batch(process.argv[2], process.argv[3]));
