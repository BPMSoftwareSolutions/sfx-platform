// Generate reviewable batches for API catalogue > SQL > Estate. No connection,
// file export, secret, or retained run data is needed to prepare a revision.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const sql = file => readFileSync(new URL(file, import.meta.url), 'utf8').replaceAll('\r\n','\n').trimEnd();
const hash = text => createHash('sha256').update(text,'utf16le').digest('hex');
const q = s => "N'" + s.replaceAll("'","''") + "'";
const original = sql('capture-answer.sql');
const checks = original.slice(original.indexOf('-- Reject the entire answer'),original.indexOf(' SET @next=JSON_MODIFY'))
  .replace('IF @level>24 OR (SELECT COUNT(*) FROM @nodes)>12000 RETURN;', '')
  .replace('t int,lvl int);','t int,lvl int INDEX byLevel);');
export const collector = sql('chunked-answer.sql').replace('/* PUBLIC_ANSWER_CHECKS */', checks);
const moduleName = 'analysis.fixture_evidence_v1';
const before = 'acf303c1fe79c3eca22dd0e4ba10b9ff601f7fedfa26df9b8701f6909342b3dd';
const ports = [
 ['apply-declared-change','apply-declared-change-credential-assign','ddb6fac0c405a3f3867015fb38c1ed744ebb4dc360ace103e789fee4404c8ad7','7f88eba623297d71a9ad0bbad951b7c595ec5c12be31706dc9941e3980944638'],
 ['apply-declared-change','apply-declared-change-data-source','ab32493134748e0beacbc85d6fde8f5954b47d399e27b1ff8f4cc58015aa3ce8','10ae929b13c032f4d3b85c36662c569ffd042ee1e802046e9da11cba8c7b869d'],
 ['http-exchange','http-exchange-assign','17457b473225d66c91309953cf81e09d918ee098487ab5b075a8da22fb14b752','de24dbb6dcf59c120f8220b5ff84b94777f1c117fdc06013c9b82fc3b23756eb'],
 ['http-exchange','http-exchange-return','613e3d089e92fa6c0412808f61360c04fe1815f5e12d5d5723d64b236a50a9e0','c3bbf8849022434a26939e7f7d960e25c6d1602a23640832e2cfa3f1f9344d03'],
 ['scrape-web-page','scrape-web-page-extract-port','7414c1149dda0ebf0bf9fa35355e2971a1ee0b24381c84a47b7beaaf395d544c','a358a04d493873694b3371e0b6ce96d35355b57a32b229c6a69710b8319259db'],
];
const enqueue = `IF @fxq IS NOT NULL BEGIN WHILE 1=1 BEGIN SET @fxpos+=1;
 SELECT @fxop=op,@fxv=v FROM @fxrows WHERE i=@fxpos; IF @@ROWCOUNT=0 BREAK;
 EXEC analysis.fixture_evidence_v1 @event='answer',@scope=@fxq,@operation=@fxop,@value=@fxv;
 END; END; `;
const phase = `SELECT CAST(NULL AS nvarchar(50)) status,CAST(NULL AS nvarchar(400)) digest WHERE 1=0;
SET NOCOUNT ON;
IF DB_NAME()<>'sidefx' OR @@TRANCOUNT<>1 THROW 51000,'WRONG_TARGET',1;
DECLARE @lock int;
EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode='Update',@LockOwner='Transaction',@LockTimeout=15000;
IF @lock<0 THROW 51000,'BUSY',1;`;
const digest = v => `LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',${v}),2))`;
const document = v => `(SELECT TOP(1) document FROM model.declaration_document WHERE capability_id=N'fixture-evidence-v1:'+${v} AND digest='sha256:'+${v} ORDER BY ordinal DESC)`;
const save = (varName, pin) => `SET @id=N'fixture-evidence-v1:'+${pin}; SET @d='sha256:'+${pin};
IF ${document(pin)} IS NULL EXEC model.store_declaration @capability_id=@id,@digest=@d,@expected=NULL,@document=${varName};
IF ISNULL(${digest(document(pin))},'')<>${pin} THROW 51000,'PUBLICATION_FAILED',1;`;
const selected = `IF @port=N'${moduleName}' SET @old=OBJECT_DEFINITION(OBJECT_ID(@port));
ELSE SET @old=(SELECT configuration_json FROM analysis.fv_scenario_port_bindings(@model,@cap,@cap) WHERE port_id=@port COLLATE Latin1_General_100_BIN2 AND linked_is_newest=1 AND linked_selected=1);`;

export function batch(action) {
  if (!['preview','publish','activate','rollback','readback'].includes(action)) throw Error('Unknown phase');
  const preview=action==='preview', publish=action==='publish', read=action==='readback', restore=action==='rollback';
  const entries=[['', moduleName, before, hash(collector)], ...ports];
  const init=`DECLARE @model bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @i int=0,@cap nvarchar(400),@port nvarchar(400),@ns nvarchar(400),@id nvarchar(400),@d nvarchar(71),
 @old nvarchar(max),@next nvarchar(max),@s nvarchar(max),@a int,@b int,@was varchar(64),@to varchar(64);
DECLARE @changes TABLE(i int IDENTITY,cap nvarchar(400),port nvarchar(400),was varchar(64),target varchar(64));
INSERT @changes VALUES ${entries.map(row=>'('+row.map(q).join(',')+')').join(',\n')};
DECLARE @state TABLE(port nvarchar(400),selectedDigest varchar(64),candidateDigest varchar(64));
WHILE @i<${entries.length} BEGIN
 SET @i+=1;
 SELECT @port=port,@cap=cap,@was=${restore?'target':'was'},@to=${restore?'was':'target'} FROM @changes WHERE i=@i;
 ${selected}`;
  const check = `IF ISNULL(${digest('@old')},'')<>@was THROW 51000,'STALE_DECLARATION',1;`;
  const prepare = `IF @cap=N'' SET @next=${q(collector)};
 ELSE BEGIN
  SET @s=(SELECT s FROM OPENJSON(@old) WITH(s nvarchar(max) '$.statement'));
  SET @a=CHARINDEX(N'IF @fxq IS NOT NULL AND TRY_CONVERT(uniqueidentifier,@fxq) IS NOT NULL BEGIN SET @fxn=',@s);
  SET @b=CHARINDEX(N'END; SELECT @',@s,@a)+5;
  IF @a<1 OR @b<=@a OR @s IS NULL THROW 51000,'QUEUE_CHANGED',1;
  SET @s=STUFF(@s,@a,@b-@a,${q(enqueue)});
  SET @s=REPLACE(@s,N'IF DATALENGTH(@bytes)<85000 AND @body IS NOT NULL AND ISJSON(@body)=1',N'IF @body IS NOT NULL');
  SET @s=REPLACE(@s,N'-- Restore original statement after scoped observer withdrawal',N'-- Capture public provider answers by ordered UTF-8 chunks');
  IF @s LIKE '%fixture.queue%' OR @s LIKE '%85000%' OR @s NOT LIKE '%END; END; SELECT @%' THROW 51000,'INCOMPLETE_UPGRADE',1;
  SET @next=JSON_MODIFY(@old,'$.statement',@s);
 END;`;
  const install=`IF ISNULL(${digest(document('@was'))},'')<>@was THROW 51000,'UNPUBLISHED_BASIS',1;
 SET @next=${document('@to')};
 IF ISNULL(${digest('@next')},'')<>@to THROW 51000,'UNPUBLISHED_TARGET',1;
 IF @cap=N'' BEGIN
  SET @s=STUFF(@next,1,6,N'ALTER');
  EXEC sys.sp_executesql @s;
 END ELSE BEGIN
  SET @ns=N'sidefx:capability:'+@cap;
  ${restore?`SET @s=(SELECT s FROM OPENJSON(@next) WITH(s nvarchar(max) '$.statement'));
  SET @next=JSON_MODIFY(@next,'$.statement',@s+CHAR(10)+N'-- Restore the pre-chunk provider configuration');
  SET @to=${digest('@next')};
  ${save('@next','@to')}`:''}
  EXEC model.replace_port_configuration @namespace=@ns,@port=@port,@configuration_json=@next;
 END;
 ${selected}
 IF ISNULL(${digest('@old')},'')<>@to THROW 51000,'ACTIVATION_MISMATCH',1;`;
  if (read || preview) return init+'\n'+(read ? `SET @next=${document('@to')};` : check+'\n'+prepare)+`
 INSERT @state VALUES(@port,${digest('@old')},${digest('@next')});
END;
SELECT * FROM @state ORDER BY port;`;
  return phase+'\n'+init+'\n'+check+'\n'+(publish ? prepare+`
 IF ISNULL(${digest('@next')},'')<>@to THROW 51000,'CANDIDATE_MISMATCH',1;
 ${save('@old','@was')}
 ${save('@next','@to')}` : install)+`
END;
SELECT N'CHECKED' status,N'${action}' digest;`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(batch(process.argv[2]));
