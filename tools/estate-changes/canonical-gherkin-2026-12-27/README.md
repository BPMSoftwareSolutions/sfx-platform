# Real canonical Gherkin for the run's blocked capabilities

Status: dated record, 2026-12-27, subordinate to `docs/sla/`.

The project made from run `47acf817` (MSFT executive financial report, project `079a31d6`) opened saying
**Compile blocked · 8 of 15 capabilities need canonical Gherkin of their own**. Seven carried only the greeting
scaffold that declaring a source without its feature writes — even their `@input-contract` named a contract their
SEJ does not hold. The eighth, `request-capability-from-objective-v3`, already had a real hand-authored feature;
its only Gherkin defect was layout: several tags on one line, which the converter's line rule misreads, and three
scenarios the estate added after the text was written (`prepare-objective-result-summary`,
`finalize-objective-result-summary`, `finalize-objective-result-deterministic`) were missing from it.

The eight `.feature` files here are the texts declared in the staging estate. Each tag value — scenario, input,
input contract, event, event authority, outcome, outcome contract, terminal — is the identity the estate declares,
read from the capability's own SEJ through `convert-estate-capabilities`, never guessed. OV3's six existing
scenario blocks keep their authored content verbatim, retagged one per line, and the three missing scenarios are
written from their declared contracts.

From a developer experience perspective the operating surface for these capabilities is **Project code**: the
project converts them, draws each owned scenario as its own circuit, and runs the roots on the kernel. Declaring
a canonical feature is the one leg that still leaves Project code — no project control declares one, so each text
went through Maintenance's Run it on `apply-declared-change` (`model-declare-capability-feature`,
payload `model-declare-capability-feature-change.v1`: `capability_id` + `feature_text`), the same route the
converter's own Gherkin took. That gap stays named, not filled.

## What is here

| File | What it is |
| --- | --- |
| [ask-model.feature](ask-model.feature) | The canonical Gherkin declared for `ask-model` |
| [ask-system-one.feature](ask-system-one.feature) | The canonical Gherkin declared for `ask-system-one` |
| [deliver-estate-artifact.feature](deliver-estate-artifact.feature) | The canonical Gherkin declared for `deliver-estate-artifact` |
| [download-artifact.feature](download-artifact.feature) | The canonical Gherkin declared for `download-artifact` |
| [http-exchange.feature](http-exchange.feature) | The canonical Gherkin declared for `http-exchange` |
| [read-dsl-authoring-fingerprint.feature](read-dsl-authoring-fingerprint.feature) | The canonical Gherkin declared for `read-dsl-authoring-fingerprint` |
| [request-capability-from-objective-v3.feature](request-capability-from-objective-v3.feature) | OV3's authored feature, retagged one tag per line, all nine scenarios bound |
| [scrape-web-page.feature](scrape-web-page.feature) | The canonical Gherkin declared for `scrape-web-page` |

## Declared

Each run from Maintenance's Run it on `apply-declared-change`, read back through `convert-estate-capabilities`:

| Capability | Run | Ended |
| --- | --- | --- |
| `read-dsl-authoring-fingerprint` | `4be956c2` | `COMMITTED`, readback `CONVERTED` with no gap |
| `ask-model` | `7be57795` | `COMMITTED` |
| `ask-system-one` | `795199ee` | `COMMITTED` |
| `deliver-estate-artifact` | `343b626c` | `COMMITTED` |
| `download-artifact` | `4aa96326` | `COMMITTED` |
| `http-exchange` | `d233d302` | `COMMITTED` |
| `request-capability-from-objective-v3` | `ee57bd46` | `COMMITTED` |
| `scrape-web-page` | `31208231` | `COMMITTED` |

After the eight: one converter read of all eight pins answers with **no `GHERKIN_*` gap** — only the two declared
`CALL_OPEN` rows (`download-artifact` at 1 step, `request-capability-from-objective-v3` at 6) — and every feature
text reads back verbatim (8/8, `C:\temp\evidence\2026-12-27-gherkin-8\readback-8.json`).

## What the validation walk found first

Before any declaration, every scenario circuit of project `079a31d6` was walked in the web app
(evidence in `C:\temp\evidence\2026-12-27-gherkin-8\`): all 23 circuit documents open; 17 drew their circuit;
the six whose steps carry the `invoke-scenario` form drew an empty canvas, the page throwing
`no glyph is named invoke-scenario` on every redraw. The fix is one data entry,
`"invoke-scenario": "stages"` in the console's glyph map
([views.json](../../../live-circuit/circuit/console/data/views.json)), delivered with this record.
Two roots ran live on the staging kernel from Project code before any repair:
`read-dsl-authoring-fingerprint` ended `READ` (run `07f25d70`) and `score-financial-performance` for MSFT ended
`SCORED` 6.3667, grade A+ (run `9f6fef65`), each behind the converter's current-SEJ check.

## The developer experience closed in Project code

With the eight declared, New project › A run on run `47acf817` made project `856cf51a` by the page's own
controls (this checkout's web image against api-staging): it opened with **no compile banner**, every scenario
circuit drawing — OV3's `…-turn` included, 105 drawn texts where the missing glyph had left an empty canvas —
each feature showing as the capability's canonical text, and `read-dsl-authoring-fingerprint` run live from the
project ending `READ`, run `4b64cc89`, behind the converter's current-SEJ check
(`C:\temp\evidence\2026-12-27-gherkin-8\project-v2b\`). The earlier project `079a31d6` keeps its
conversion-time files, as a converted project records what the estate held when it was made.

**The engineer runs a circuit at three depths**, verified on project `856cf51a`
(`C:\temp\evidence\2026-12-27-gherkin-8\run-circuit\`, `run-outcome\`):

- The header **Run** opens the request beside the open circuit, as `run-page.v1` declares for every project
  (`ask-input`, `run-request`): Live preview shows the circuit's own declared input fields, the estate capability
  it binds and the request they compose, and nothing runs before Send request. On this project,
  `score-financial-performance` prompts for its declared `ticker`; `MSFT` sent ran `c42177b2` on the kernel,
  watched live on the Integrated circuit to **SCORED**, its `fpa-score.v1` answer read in place
  (`C:\temp\evidence\2026-12-27-run-ui\ask-msft\`). With no circuit open, Run says *Open an SEJ circuit in
  Explorer to choose what to run*.
- **Run input** executes the circuit on the page's kernel with answers that stay in the session. An unanswered
  provider step stops the run and is named — on OV3's turn circuit, `request-capability-from-objective-v3.compose
  · Missing provider answer`; answering it carries the run to `select`, which refuses an empty answer with its
  own declared rule, `REQUEST_NAMED_INVOCATION_CAPABILITY_ID_MISSING: value.executionTarget is missing`. Answers
  are keyed by the step's name as the run names it. With its one `read` step answered, the fingerprint circuit
  reaches its declared **READ** outcome locally.
- **Run on the kernel**, on a root circuit, runs live on staging behind the converter's current-SEJ check
  (`READ` run `4b64cc89` from this project; `READ` `07f25d70` and `SCORED` `9f6fef65` from `079a31d6`).

## Build beside the estate workspace

The remaining gap that walk named — a converted project could not hold a Stock-Price-style page of its own —
is closed in `4a76e7dd` (run-page.v1 `build-beside-estate`, `reopen-beside-estate`): **Build** in the project
toolbar opens Build's own new-project editor beside the converted circuits, **Estate capabilities** returns to
them, each face keeps its open files, a kept Build manifest reopens the project in Build with the estate
workspace one press away, and Build reopens only from its own files, never the estate pins'. Claim levels:
rule and test (converted-project 19/19, Build/estate/scene suites green) and served (deploy `52149852453`
success, staging healthz release `4a76e7dd`). The walk of the two faces in the live app, and authoring the
MSFT page itself (a `ticker` form over `score-financial-performance`), are not yet walked: the saved staging
session expired mid-session (`sfx login` answers `INTERACTIVE_LOGIN_REQUIRED`; with the stale cookie the
projects list reads back empty and `/workspace/agent-projects/856cf51a…` answers `conversationId: null,
changes: []`, so opening the project silently returns to the chooser). The walk resumes at the next login.

## What is not done

- **The live walk of Build beside the estate** on project `856cf51a`, and the authored MSFT page (Build: name,
  `ui`, feature over `score-financial-performance`, bind, fixtures, assemble, Run). Blocked on `sfx login`.
- **No fixtures.** The estate holds no fixture for any of the eight; the converter answers `fixtures: null`.
  The live runs stand in their place until fixtures are declared.
- **Declaring from Project code.** The feature declaration still has no Project code control.
- **OV3's `CALL_OPEN` steps** (6 of its steps choose their callee at run time) are declared behavior, named by
  the converter, not a Gherkin gap.
