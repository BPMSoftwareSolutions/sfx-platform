import test from 'node:test';
import assert from 'node:assert/strict';
import { batch } from './normalize-shares.mjs';

test('price to book uses the existing reference only for a missing statement share count', () => {
  const source = batch('publish').replaceAll("''", "'");
  assert.match(source, /WHERE name=N'sharesOutstanding' AND v>0/);
  assert.match(source, /WHEN @bsSh IS NULL THEN TRY_CONVERT\(decimal\(38,6\),CONVERT\(float,@price\)\*@pbShares\/NULLIF\(@bsEq,0\)\)/);
  assert.match(source, /ELSE @price\/NULLIF\(@bsEq\/NULLIF\(@bsSh,0\),0\) END/);
  assert.match(source, /WHEN @bsSh IS NULL THEN N'reference:marketPrice \* '\+@pbSource\+N' \/ yahoo:balance-sheet\.'\+@equityRow/);
  assert.match(source, /@bsSh IS NULL AND EXISTS\(SELECT 1 FROM @in WHERE name=N'pbRatio' AND v IS NOT NULL\) THEN 1/);
});

test('select and restore pin the complete journal and the corresponding installed module', () => {
  const publish = batch('publish'), activate = batch('activate'), rollback = batch('rollback');
  const before = /sha256:([a-f0-9]{64})' AS digest/.exec(publish)[1];
  const after = /sha256:([a-f0-9]{64})' AS digest/.exec(activate)[1];
  const journal = /@digest='sha256:([a-f0-9]{64})'/.exec(publish)[1];
  assert.equal(new Set([before, after, journal]).size, 3);
  assert.doesNotMatch(publish, /sp_executesql/);
  assert.ok(activate.includes("digest='sha256:" + journal + "'"));
  assert.ok(activate.includes("<>'" + before + "' THROW 51000,N'NORMALIZER_CHANGED'"));
  assert.ok(rollback.includes("<>'" + after + "' THROW 51000,N'NORMALIZER_CHANGED'"));
  assert.ok(rollback.includes("<>'" + before + "' THROW 51000,N'SELECTION_FAILED'"));
  for (const sql of [activate, rollback]) {
    assert.match(sql, /@@TRANCOUNT=0 OR DB_NAME\(\)<>'sidefx'/);
    assert.match(sql, /@LockOwner='Transaction'[\s\S]+NORMALIZER_CHANGED[\s\S]+CANDIDATE_CHANGED[\s\S]+sp_executesql @doc[\s\S]+SELECTION_FAILED/);
  }
  assert.doesNotMatch(batch('readback'), /\b(EXEC|UPDATE|INSERT|DELETE)\b/i);
  assert.throws(() => batch('other'));
});
