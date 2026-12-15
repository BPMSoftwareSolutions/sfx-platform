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
 ['apply-declared-change','apply-declared-change-credential-assign','d1c5aebbf2aeb8384514124e3492e0aa03f6f6bd14d77b1bbaea8f27237613ed','93fc6fd4e58611c1481006f792e28d9bcc68debbfd1d5f0b57e9001495a45d36'],
 ['apply-declared-change','apply-declared-change-data-source','dd51a3a1e1ebb6ba6d9046136f97fa7bb1efa3d1f00387a5c49933ea843257ec','935aed8449f2a8fc8203bc123c51be3d025fa1b2e4360c53c802e00d40f9b897'],
 ['http-exchange','http-exchange-assign','d7e8ae97f9331150b6ddbe41a396afdbeaf198a2b9bbce7abb3d94f2c8a3fb3a','f1a2c9ff10eec01b568f3fc585d3d078a04d74193fa2604252235567f5867cf0'],
 ['http-exchange','http-exchange-return','86969cf74955ebd5f0ee80fdb3231027c074a76cec8b2ff825c42726ae0a7fd6','e716b287638fce45afa7fdd4ee4c60af52c7705269ecdd05a2c64048eca8eb1d'],
 ['scrape-web-page','scrape-web-page-extract-port','8071ee77cc012b08743e5ef22bd69ab51ba69c749b7b33a30b3c2f63578417db','67cafab9b7ba99afdf3c09567bce16e9a8f3db6a27172b3d2cdd6cbc8524b50b'],
];
// The port principal may carry a packet on its own SQL connection. Only
// the owning objective can call the collector to inspect and pack it.
const enqueue = `IF @fxq IS NOT NULL BEGIN
 SET @fxn=ISNULL(TRY_CONVERT(int,SESSION_CONTEXT(N'fixture.n#0')),0);
 WHILE 1=1 BEGIN SET @fxpos+=1;
 SELECT @fxop=op,@fxv=v FROM @fxrows WHERE i=@fxpos; IF @@ROWCOUNT=0 BREAK;
 SET @fxn+=1;
 SET @fxslot=N'sfx_fixture_port_'+CONVERT(nvarchar(12),@fxn);
 SET @fxtext=CONVERT(nvarchar(12),@fxn);
 EXEC analysis.put_session_text @key=N'fixture.n',@value=@fxtext;
 SET @fxtext=N'DECLARE '+@fxslot+N' CURSOR GLOBAL FORWARD_ONLY STATIC READ_ONLY FOR SELECT @op,@v; OPEN '+@fxslot+N';';
 EXEC sys.sp_executesql @fxtext,N'@op nvarchar(400),@v nvarchar(max)',@fxop,@fxv;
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
  SET @s=LEFT(@s,CHARINDEX(N'-- Restore original statement after scoped observer withdrawal',@s)-1)+N'-- Transfer public answers to the owning objective on the same connection';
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
