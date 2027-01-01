# Generic tool-selection repair

Status: maintained owner-operated estate SQL, subordinate to the [authoring SLA](../../../docs/sla/authoring-sla.md). This is the next forward amendment after `ov3-entry-recovery-20261108.1`. It changes generic tool selection and result review in the existing objective-turn graph. No domain-specific route profile is installed.

In the **estate database `sidefx`**, execute these files separately, in order:

1. [01-retain-contract.sql](01-retain-contract.sql) — retain exact old/new source, feature addendum and candidate.
2. [02-install-tool-selection.sql](02-install-tool-selection.sql) — install the generic selection/review helper.
3. [03-activate-controller.sql](03-activate-controller.sql) — amend the controller and its compatible control profile together.
4. [04-readback.sql](04-readback.sql) — independently verify exact modules, profile, model roles, schema, workflow and preserved feature conformance.

Expected final status: `EXACT_READBACK_PASSED_OV3_RESUME_PENDING`.
No identity-database SQL is required. Do not rerun earlier packets to restore their historical hashes. If one unit fails, its earlier completed units stay committed; correct or retry that unit. Exact replay adds no installation effects. [00-progress.sql](00-progress.sql) is an optional read. [05-inspect-evidence.sql](05-inspect-evidence.sql) reads the original conversations after OV3 resumes.

The delivered path includes execution:

```text
Original request + admitted catalogue
  -> System One: tool choice + whole-request atomic coverage
  -> deterministic binding: unchanged source, tool identity, revision, schema
  -> bounded argument inference -> admission -> retained intent -> tool call
  -> retained result
  -> System One: whole-request evidence review
  -> bounded reply -> retained verification -> answer
```

One unambiguous atomic request can execute its selected tool in turn one and answer in turn two. The original source becomes one indivisible typed obligation without paraphrasing or dropping constraints. System One must accept coverage of the entire request. Composite, attachment and larger requests retain the existing structured interpretation/review workflow; selecting it starts interpretation in the same turn. Accepted meaning and unfinished interpretations are preserved. An original entry rejected before any interpretation can resume generic selection.

The catalogue retains its existing 64-candidate pages and caller scope. Ranking order is preserved instead of alphabetizing ranked candidates. Selection receives bounded descriptions and actual evidence projections, not copies of old control prompts. Full schemas go to the already-selected argument role. Omitted catalogue entries remain available through continuation; omission is never `NO_MATCH`. The 24,000-character projection guard is an estate envelope safeguard, **not** a measured provider token limit. Native token-budget conformance still requires the provider receipt.

System One judgments are proposals within the declared choice set. The estate still checks context, revision, caller scope, contracts, operator bindings, previous effects and retained intent. DeepSeek has no tool-selection or completion authority. A non-artifact answer requires an independent System One review of the exact retained result against the whole objective. Artifact output keeps the existing independent fulfillment verifier. Failed, unavailable or oversized result evidence cannot close the request.

The [qualification record](qualification.json) distinguishes actual SQL-controller tests from fixture model/provider/writer responses. The retained EV2 input contract is a regression fixture only; a separate procedure-inspection case exercises the same implementation. Local tests do not prove live model accuracy, caller identity enforcement at the API, provider token limits, native input-schema validation, or staging fulfillment. The two prior compose lock timeouts retain their unresolved lock-owner diagnosis; this packet does not claim to repair that unknown cause.

After installation, resume [the same verification](resume-input.json) and [the original MSFT request](msft-resume-input.json). Preserve original objectives, conversation IDs and accumulated turn counts. Record new-segment turns separately; do not reset historical failures to make the two-turn criterion pass. Require ordinary OV3 entry, actual System One selection/review, bounded DeepSeek roles, `3 -> 1 -> 0` unresolved decision fields, native tool evidence and a grounded answer. No selection-only release is substituted for delivery.

Build and maintenance checks (offline text tooling):

```powershell
$env:NODE_OPTIONS = "--import=./tools/frontend-kernel/register.mjs"
node --import ./tools/frontend-kernel/register.mjs tools/estate-engineering/two-turn-route/build.mjs
node --test tools/estate-engineering/two-turn-route/package.test.mjs
node tools/estate-engineering/check-maintenance.mjs
```

The compose library and the qualification tools run as SEJ on the frontend kernel. The resolver is registered
for every process these start, the test's own build among them.

`prepare-tests.mjs` only generates qualification text. Its fixture mode requires the existing isolated `SfxTypedLoopFixture` and refuses any other database. Never execute `regression-tests.sql` against the estate. The four owner scripts above are the installation path.

After a successful isolated SQL run, `node --import ./tools/frontend-kernel/register.mjs tools/estate-engineering/two-turn-route/record-qualification.mjs <fixture-results.txt>` retains its exact transcript and candidate binding. It cannot issue native acceptance. Module readback normalizes only the initial `CREATE`/`ALTER` keyword; every remaining definition byte must match.
