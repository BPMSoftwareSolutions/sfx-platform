// Generate SQL for the estate database in API catalogue > SQL. A passive
// journal entry pins the candidate before the operator selects it. The
// catalogue owns the transaction and retains the module change.
import { pathToFileURL } from 'node:url';

const original = ` SET @a=@price/NULLIF(@bsEq/NULLIF(@bsSh,0),0);
 INSERT @in(name,v,src,required) VALUES(N'pbRatio',@a,CASE WHEN @a IS NOT NULL THEN (N'reference:marketPrice / ('+@equityRow+N' / Ordinary Shares Number)') END,1);`;
const revised = ` DECLARE @pbShares decimal(38,6),@pbSource nvarchar(200);
 SELECT @pbShares=v,@pbSource=src FROM @in WHERE name=N'sharesOutstanding' AND v>0;
 SET @a=CASE WHEN @bsSh IS NULL THEN TRY_CONVERT(decimal(38,6),CONVERT(float,@price)*@pbShares/NULLIF(@bsEq,0))
             ELSE @price/NULLIF(@bsEq/NULLIF(@bsSh,0),0) END;
 INSERT @in(name,v,src,required) VALUES(N'pbRatio',@a,CASE WHEN @a IS NOT NULL THEN
  CASE WHEN @bsSh IS NULL THEN N'reference:marketPrice * '+@pbSource+N' / yahoo:balance-sheet.'+@equityRow
       ELSE N'reference:marketPrice / ('+@equityRow+N' / Ordinary Shares Number)' END END,1);`;
const flag = 'DECLARE @fallback bit=CASE WHEN EXISTS(';
const marked = "DECLARE @fallback bit=CASE WHEN @bsSh IS NULL AND EXISTS(SELECT 1 FROM @in WHERE name=N'pbRatio' AND v IS NOT NULL) THEN 1 WHEN EXISTS(";

const basis = 'eeb09b49bcc2e613320fb139ef13cd58a63edab535f43b68e332e298f946034b';
const target = '3fea0d1abfa001273a8e7f50a41abf3551316ec10eeb158c4edb2d8c288ebc92';
// SQL Server stores CREATE PROCEDURE after executing ALTER PROCEDURE.
// Pin both representations, including the original for rollback.
const selected = '27c2f00a651f0cde95ff64c01285a9cb589e938b71b339dcc7e880901e3444d6';
const back = '93136ad4942c2c0a87d6b7389ca16545e29f2c9eb2dc2d524b3dbde17f1e8e70';
const key = 'finance-position-normalization:' + target;
const def = "OBJECT_DEFINITION(OBJECT_ID('analysis.finance_position_normalize_step','P'))";
const published = `(SELECT TOP(1) document FROM model.declaration_document WHERE capability_id=N'${key}' AND digest='sha256:${target}' ORDER BY ordinal DESC)`;
const hash = value => `LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',${value}),2))`;
const quoted = value => "N'" + value.replaceAll("'", "''") + "'";

export function batch(action) {
  if (action === 'readback') return `SELECT ${hash(def)} AS selectedDigest,${hash('journal.doc')} AS publishedDigest FROM (SELECT ${published} AS doc) journal;`;
  if (!['publish', 'activate', 'rollback'].includes(action)) throw Error('Expected publish, activate, rollback or readback');
  const publish = action === 'publish', rollback = action === 'rollback';
  const edit = (from, to) => rollback ? quoted(to) + ',' + quoted(from) : quoted(from) + ',' + quoted(to);
  const candidate = action === 'activate' ? published :
    `REPLACE(REPLACE(STUFF(@src,1,6,N'ALTER'),${edit(original,revised)}),${edit(flag,marked)})`;
  const write = publish ? `EXEC model.store_declaration @capability_id=N'${key}',@digest='sha256:${target}',@expected=NULL,@document=@doc;
SET @doc=${published};
IF ISNULL(${hash('@doc')},'')<>'${target}' THROW 51000,N'PUBLICATION_FAILED',1;` :
    'EXEC sys.sp_executesql @doc;';
  return `SELECT CAST(NULL AS nvarchar(32)) AS outcome,CAST(NULL AS nvarchar(71)) AS digest WHERE 1=0;
SET NOCOUNT ON;
IF @@TRANCOUNT=0 OR DB_NAME()<>'sidefx' THROW 51000,N'ESTATE_TRANSACTION_REQUIRED',1;
DECLARE @src nvarchar(max)=${def},@lock int;
EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode='Update',@LockOwner='Transaction',@LockTimeout=15000;
IF @lock<0 THROW 51000,N'WRITER_BUSY',1;
SET @src=${def};
IF ISNULL(${hash('@src')},'')<>'${rollback ? selected : basis}' THROW 51000,N'NORMALIZER_CHANGED',1;
DECLARE @doc nvarchar(max)=${candidate};
IF ISNULL(${hash('@doc')},'')<>'${rollback ? back : target}' THROW 51000,N'CANDIDATE_CHANGED',1;
${write}
IF ISNULL(${hash(def)},'')<>'${publish || rollback ? basis : selected}' THROW 51000,N'SELECTION_FAILED',1;
SELECT N'${action}' AS outcome,N'sha256:${publish || rollback ? basis : selected}' AS digest;`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(batch(process.argv[2]));
