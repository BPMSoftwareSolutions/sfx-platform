# Finishing capability composition: where we are and what is left

Status as of 2026-11-09 23:45Z. Owner runbook for the [capability composition package](README.md). The
reasoning and evidence are in the [fulfillment invariant record](../../docs/analysis/fulfillment-invariant-2026-11-09.md).

## Where we are

| Objective | State | Evidence |
| --- | --- | --- |
| Invariant pattern of fulfillment | **Done**: recorded with the roadmap | [record](../../docs/analysis/fulfillment-invariant-2026-11-09.md) |
| Foundational authoring invariants | **Done**: identified and enforced by the procedures | [README](README.md#invariants-the-procedures-enforce) |
| Per-altitude composition procedures with canonical contracts | **Installed live by you**, 23:36–23:39Z. Their stored lengths match the committed sources. | live `sidefx` read, 23:44Z |
| Reader permission on those procedures | **Missing**: `sidefx_reader` has no EXECUTE, object or schema | same read |
| Engineering ledger lineage for them | **Missing**: 0 `model.engineering_change` rows | same read |
| The nine composition capabilities | **Not declared** | same read |
| Clone of `csharp-widest-vertical-path` | Composed and equivalent at every altitude **in an estate copy**; not built live | [clone candidate](qualification/clone-candidate-sandbox.json), [22 of 22](qualification/sandbox-run-2026-11-09.json) |
| Executable scaffold | Proven in the copy; usable live once `compose-capability-scaffold` is declared | same |
| Roadmap 4–6: authoring-chain outcome variants, OV3 reference-sized drafting, bounded inference | Not started | [record, roadmap](../../docs/analysis/fulfillment-invariant-2026-11-09.md#roadmap) |
| Run completion in the identity database | **Not retained** for any run admitted since 22:29:42Z; step 1 waits on it | [before you start](#before-you-start), probe rechecked 2026-11-10 00:15Z |

Step 1 below installs the procedures again through the engineering-change writer. That replaces your install
with the same code and, through `grantExecuteOn`, grants the reader EXECUTE. It also writes the ledger rows the
build closure checks. Doing it this way means you don't grant anything by hand.

## Before you start

```powershell
$pkg = 'C:\lab\repos\sfx-platform\tools\capability-composition'
$d   = "$pkg\delivery"                          # generated inputs, committed
$out = 'C:\temp\capability-composition-delivery' # outputs; keep them outside the repo
New-Item -ItemType Directory -Force $out | Out-Null
function Call([string] $capability, [string] $inputJson, [string] $saveAs) {
  $inputJson | sfx-api capability observe $capability --input - --input-type json --json | Out-File -Encoding utf8 "$out\$saveAs"
  Get-Content -Raw "$out\$saveAs"
}
sfx-api whoami --json            # AUTHENTICATED as 565de6d4-ebcd-408b-9359-04d21dc62183
Call read-flight-closure '{"promiseId":"cap-verify-hosted-execution-receipt-build-e711e93f"}' 00-probe.json
```

**The probe should return a `flight-closure.v1` with `PROMISE_CLOSED` within seconds.**

If it prints `Run <id>` and then waits, the run's completion is not being retained. This held for every run
admitted from 2026-11-09 22:29:42Z, and was rechecked from 2026-11-10 00:15Z to 00:46Z:
- The runtime kernel executes the run to `run.exited`, and its trace is retained. The published read
  `GET /sfx/v1/runs/<id>/events` returns it.
- `GET /sfx/v1/runs/<id>` returns `run: null`. The identity database holds no completion for the run, so it has
  no run document, graphs or output.
- The CLI keeps waiting past `--timeout`. That is a separate platform defect, described below.

Recording a run's completion is the estate-declared `complete-run-evidence` capability. The runtime kernel runs
it, and it writes `evidence.complete_run` in the identity database. The API host only projects what is
retained. The last completion was at 19:19:12Z, and no run was admitted between then and 22:29:42Z, so
completion stopped somewhere in that window. `evidence.complete_run` has not changed since 2026-10-12. At 00:40Z no
request in the identity database was blocked and no transaction had been open for more than two minutes. The
estate recorded no engineering change in the window. The cause is not yet established. Treat its repair as estate work until
evidence shows otherwise.

Don't start step 1 until the probe completes. A run admitted meanwhile retains no output or graphs, so its
result can't be read back under its run ID. The trace carries small outcomes inline, but a 4.3 KB result was
retained only as a `payloadRef`.

**CLI wait defect (platform).** The installed CLI sends every request with `redirect: 'error'` so that a redirect
cannot carry the bearer. On the live HTTPS stream, under Node 20.19, aborting such a request does not end the
response body. `followDeclaredRun` in `clients/api/run-response.mjs` therefore never sees the `--timeout` abort,
and the CLI waits indefinitely without a named code. The same reader ends at the abort with `redirect: 'follow'`,
and a local HTTP stub does not reproduce the hang. This breaks PLT-EXPLICIT-FAILURE for the installed CLI. The
repair belongs in that reader, which must end the read on the abort signal itself. Until then, stop the wait
yourself.

## Step 1: build the nine composition capabilities

One flight installs and proves each procedure and declares and proves each capability: 36 steps, 9 obligations.
The inputs are in `delivery/`, generated by `node plan.mjs build qualification/predicted-after-digests.json delivery`.

1. **Retain the nine sources.** Expect `disposition` = `COMMITTED` in each output.
   ```powershell
   Get-ChildItem $d -Filter '01-retain-*.json' | ForEach-Object { Call apply-declared-change (Get-Content -Raw $_.FullName) ($_.Name -replace '\.json$','.out.json') }
   ```
2. **Preflight them** (applies and rolls back).
   ```powershell
   Get-ChildItem $d -Filter '02-preflight-*.json' | ForEach-Object { Call apply-declared-change (Get-Content -Raw $_.FullName) ($_.Name -replace '\.json$','.out.json') | Out-Null }
   Get-ChildItem $out -Filter '02-preflight-*.out.json' | ForEach-Object { node -e "const r=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8').replace(/^\uFEFF/,''));const i=JSON.parse(r.result[0][0].value);console.log(i.disposition,i.ledger.objects[0].objectName,i.ledger.objects[0].afterDigest)" $_.FullName }
   ```
   Each line must read `APPLIED_AND_ROLLED_BACK`. Its after digest should equal the `predictedAfterDigest` for
   that procedure in `qualification/predicted-after-digests.json`. If any differ, write
   `[{"capabilityId":…,"afterDigest":…}]` for all nine to a file and regenerate before recording:
   `node $pkg\plan.mjs $pkg\build <that file> $d`.
3. **Retain the promise.** Expect `COMMITTED`.
   ```powershell
   Call apply-declared-change (Get-Content -Raw "$d\03-promise.json") 03-promise.out.json
   ```
4. **Record the plan.** Note `planRevision` and `planDigest` from the output.
   ```powershell
   Call record-flight-plan (Get-Content -Raw "$d\04-record.json") 04-record.out.json
   ```
5. **Review.** Expect `verdict` = `CONFORMANT` and `findingCount` = 0.
   ```powershell
   Call review-flight-plan (Get-Content -Raw "$d\05-review.json") 05-review.out.json
   ```
6. **Read the plan report** before you approve.
   ```powershell
   Call generate-flight-plan-report-md (Get-Content -Raw "$d\06-report.json") 06-report.out.json
   ```
7. **Approve with your own words.** Expect `clearanceStatus` = `CLEARED`.
   ```powershell
   $a = Get-Content -Raw "$d\07-approve.template.json" | ConvertFrom-Json
   $a.planDigest = '<planDigest from 4>'; $a.ownerStatement = '<your statement>'
   Call approve-flight-plan ($a | ConvertTo-Json -Compress) 07-approve.out.json
   ```
8. **Fly.** Expect `status` = `COMPLETE` with 36 steps `PASSED`; this can take several minutes.
   ```powershell
   $f = Get-Content -Raw "$d\08-fly.json" | ConvertFrom-Json; $f.planRevision = <planRevision from 4>
   Call fly-flight-plan ($f | ConvertTo-Json -Compress) 08-fly.out.json
   ```
9. **Read the closure.** Expect `verdict` = `PROMISE_CLOSED` with 9 of 9 obligations closed.
   ```powershell
   Call read-flight-closure (Get-Content -Raw "$d\09-closure.json") 09-closure.out.json
   ```

## Step 2: first call of each capability

These capabilities only read. Call each once with its sample and check the expectation.

```powershell
Get-Content -Raw "$d\10-firstcall-expectations.json" | ConvertFrom-Json | ForEach-Object {
  Call $_.capabilityId (Get-Content -Raw "$d\$($_.input)") ($_.input -replace '\.json$','.out.json') | Out-Null }
node $pkg\check.mjs --firstcalls $out     # nine PASS lines
```

Then confirm that today's outcome contract recognizes them: each declares `COMPOSED`, `DECOMPOSED` or
`RECORDABLE` as success, with a required `status` discriminator. Run the read-only
[bind check](qualification/bind-check.sql) in `sidefx`. Expect `BINDS` for every row, and two variants plus a
`status` discriminator for each of the nine.

## Step 3: clone `csharp-widest-vertical-path` live

The clone is `csharp-widest-vertical-path-composed`. It is not MCP tooling, so OV3 is not offered a duplicate.
The helper `clone-inputs.mjs` turns each saved output into the next input.

```powershell
$c = "node $pkg\clone-inputs.mjs"
```

| # | Command | Expect |
| --- | --- | --- |
| a | `Call compose-capability-clone (Get-Content -Raw "$d\20-clone-request.json") clone-candidate.json` | `status` COMPOSED; all five `clone.fidelity` verdicts EQUIVALENT; `procedure.name` `analysis.compute_csharp_widest_vertical_path_composed` |
| b | `Call apply-declared-change (iex "$c retain $out\clone-candidate.json") clone-retain.json` | `COMMITTED` |
| c | `Call apply-declared-change (iex "$c preflight $out\clone-candidate.json") clone-preflight.json` | the writer receipt at `result[0][0].value` reads `APPLIED_AND_ROLLED_BACK` |
| d | `Call compose-capability-draft (iex "$c draft $out\clone-candidate.json $out\clone-preflight.json") clone-draft.json` | `status` RECORDABLE, `ready` true |
| e | `Call apply-declared-change (iex "$c retain-draft $out\clone-draft.json") clone-draft-receipt.json` | `COMMITTED`; the artifact id is inside `result[0][0].value` |
| f | `Call plan-capability-flight (iex "$c plan $out\clone-draft-receipt.json") clone-plan-build.json` | `phase` build, `reviewVerdict` CONFORMANT, `stepCount` 4 |
| g | `Call generate-flight-plan-report-md (iex "$c report $out\clone-plan-build.json") clone-report-build.json` | the 4-step report; read it |
| h | `Call approve-flight-plan (iex "$c approve $out\clone-plan-build.json '<your statement>'") clone-approve-build.json` | `CLEARED` |
| i | `Call fly-flight-plan (iex "$c fly $out\clone-plan-build.json") clone-fly-build.json` | `COMPLETE`, 4 of 4 `PASSED` |
| j | `Call read-flight-closure (iex "$c closure $out\clone-plan-build.json") clone-closure-build.json` | `PROMISE_CLOSED` |
| k | Repeat f to j with the same draft receipt, saving under `*-call.json` names | `phase` first-call, then `PROMISE_CLOSED`: `$.result` = 1 for `s2-f1` |

**Parity.** Call the source and the clone with each of the five fixtures:

```powershell
Get-ChildItem $d -Filter '30-parity-*.json' | ForEach-Object {
  $in = Get-Content -Raw $_.FullName; $n = $_.Name -replace '\.json$',''
  Call csharp-widest-vertical-path $in "$n.source.out.json" | Out-Null
  Call csharp-widest-vertical-path-composed $in "$n.clone.out.json" | Out-Null }
node $pkg\check.mjs --parity $out         # ten PASS lines: 1, 3, 9, 0, 0 from each
```

That closes the first composition objective: an existing capability cloned through per-altitude composition
procedures, built through the proven route, and behaviorally identical.

## Step 4: record the result

- Add the run IDs, plan digests and both closures from steps 1 to 3 to a "Live delivery" section in the
  [record](../../docs/analysis/fulfillment-invariant-2026-11-09.md).
- Change the status lines in [README](README.md) and this runbook to installed.
- Documentation goes straight to `main` with `[skip ci]`.

## After this

1. **Authoring-chain outcome variants** (roadmap 4). Declare real success and failure variants and a required
   discriminator for `draft-capability-from-spec`, `plan-capability-flight`, `fly-flight-plan`,
   `read-flight-closure`, `apply-declared-change` and the two report generators. Use `decompose-capability` and
   `compose-capability-contracts` on each, then a forward-revision build flight.
2. **Reference-sized drafting for OV3** (roadmap 5). A zero-inference drafting workflow, built in the same
   pattern as `draft-capability-from-spec`, that composes, retains, preflights and records, and returns only
   `draftArtifactId`. OV3 can then do step 3 with identities alone.
3. **Bounded inference** (roadmap 6). A model may fill a mechanic body or a schema inside one altitude. It
   never writes the DSL.
4. **Cleanup.**
   - The estate copy `sidefx-v75-working` holds test objects: the nine composition procedures,
     `analysis.compute_csharp_widest_vertical_path_composed` and `analysis.count_integer_items`.
   - The forensic copies `sidefx-v75-working` and `sidefx-v76-broken` can be deleted when no longer needed.

## If a step fails

Completed steps stay completed; repair forward.

| Symptom | Meaning and next action |
| --- | --- |
| CLI prints `Run <id>` and waits | The run's completion is not retained, and the CLI does not stop at `--timeout`; see "Before you start". The runtime kernel still executes the run. |
| Preflight is not `APPLIED_AND_ROLLED_BACK` | The receipt names the SQL error. Fix the procedure in `procedures/`, then rebuild: `build.mjs`, assemble the candidates, `plan.mjs`. |
| Review `NOT_CONFORMANT` | Read `findings`. `PROMISE_NOT_FOUND` means retain the promise first. `STEP_INPUT_CONTRACT_MISMATCH` names the member. `STEP_CAPABILITY_UNKNOWN` means a step calls something not yet declared. |
| Fly `DEVIATED` | `read-flight-closure` lists the failed step and the open obligations. Record a repair plan for those only. |
| A prove-procedure step fails on its digest | The installed definition is not the one the preflight measured, for example a manual re-run of a file. Read it with `read-declared-object-source`, then preflight and plan again. |
| `compose-capability-clone` is `REFUSED` | Each diagnostic names its altitude. `CLONE_NOT_EQUIVALENT` names the section that differs. |
| `compose-capability-draft` is `REFUSED` | `DRAFT_PROCEDURE_SOURCE_NOT_RETAINED`: run 3b first. `DRAFT_PREFLIGHT_NOT_PROVEN`: run 3c and pass its output. |
