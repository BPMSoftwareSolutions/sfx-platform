// Emit one batch for API catalogue > SQL > estate. Nothing connects here.
// The complete starting modules and the selected modules are pinned by
// UTF-16LE SHA-256. Publish saves both versions. Activate and rollback
// accept only the exact pair and never edit a different selected version.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const observer = 'analysis.fixture_evidence_v1';
const pin = 'a7ee025f465db4482d6a9625de36d160bfc83e2b0b95edc79e02eea54f001daf';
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
const incoming = op => append(reportScope + ' IF @fixtureScope IS NOT NULL ' + report(op, '@input'));
const outgoing = op => replace(') AS [value];',`); IF @fixtureScope IS NOT NULL ${report(op,'@fixtureReport')} SELECT @fixtureReport AS [value];`);
const collect = replace('SELECT (SELECT','SET @fixtureReport=(SELECT');

const changes = [{
  name: 'analysis.objective_agent_step_typed_v1',
  before: 'be54af1b400355976b719416b5504eaebe44bf48b4e14e47985595bb87db4e74',
  after: '8d93c89f06c0fb62e9fe71d24d2b722ee6540bccae01b3937b9174e0b1d5f087',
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
  after: '62984387a6c71fddd0ca5e09837cedf49474eaeaff66f3dd5ab225dcfce986ba',
  lines: { 6: incoming('review-model') },
}, {
  name: 'analysis.finance_executive_report_finish',
  before: 'bc7d23eac5045ec099d8bc4b2579e429fcb446e081c6fcd479996180d62a6d9b',
  after: '2458ae0b6733b34a80a0e0ae0889a52c83b0288c22eae346ef2921800593ad4d',
  lines: { 6: append(reportScope), 123: collect, 132: outgoing('finish') },
}];

function prepare({ name, before, after, lines }) {
  return `SET @old=${source(name)};
${requirePin('@old', before)}
SELECT @doc=STRING_AGG(CONVERT(nvarchar(max),CASE ordinal
${Object.entries(lines).map(([line, sql]) => ' WHEN ' + line + ' THEN ' + sql).join('\n')}
 ELSE value END),CHAR(10)) WITHIN GROUP(ORDER BY ordinal) FROM STRING_SPLIT(@old,CHAR(10),1);
${requirePin('@doc', after)}`;
}

export function batch(action) {
  if (action === 'readback') return [{ name: observer, after: pin }, ...changes]
    .map(({name, after}) => `SELECT N'${name}' moduleName, ${hash(source(name))} selectedDigest,
  ${hash(saved(after))} publishedDigest`).join('\nUNION ALL\n') + ';';
  if (!['publish','activate','rollback'].includes(action)) throw Error('Choose publish, activate, rollback or readback');
  const publish = action === 'publish', rollback = action === 'rollback';
  const body = changes.map(change => {
    const { name, before, after } = change;
    if (publish) return [prepare(change), store('@old', before), store('@doc', after)].join('\n');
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
  const setup = publish ? `SET @doc=${quote(helper)};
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
${publish ? '' : "SELECT N'CHECKED_AND_ACTIVE' status,N'sha256:'+" + hash(source(changes[0].name)) + ' digest;'}`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(batch(process.argv[2]));
