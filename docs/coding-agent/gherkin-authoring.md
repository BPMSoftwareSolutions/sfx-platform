# What the Gherkin editor could generate for an engineer

**Research and proposal, 2026-12-26.** [Documentation index](../README.md) · [Build scenarios](../../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature) · [Editor scenarios](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)

**Start with the request a provider actually accepts.** When an engineer types `@provider` and chooses a capability, show its declared inputs, results and effects. Let the engineer name the call once. Generate the provider row, request, slots, mappings, binding candidate, fixture obligations and links to evidence. Ask about the first decision the contracts cannot settle. A simple lookup should require **zero edits to generated SEJ**. That is a proposed acceptance target — and the checked-in Stock Price case already meets it today: both request fields are given names, so the scaffold writes both paths, and all three outcomes compile from their decided-by cells. The target's real content is result projection and the cases the scaffold cannot close: renames, literals and echoes.

The [product contract](../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code) and [authoring SLA](../sla/authoring-sla.md#authoring-invariants) govern. New syntax below is for design review. Today's editor cannot safely execute it. The examples illustrate the existing scenes.

[Keyword list](#proposed-keyword-list) · [Worked examples](#worked-examples) · [Compiler rules](#what-makes-the-result-deterministic) · [First projects](#delivery-in-project-code) · [Research](#what-to-borrow) · [Project evidence](#evidence-for-the-design)

## What the engineer would experience

1. **Write the behavior.** Write the story and Given, When and Then in the words on the screen. Keep provider names in the applicable clauses. Type `@` for the declarations that make sense at the cursor. The editor keeps the detailed tables foldable and the scenario readable.
2. **Select a provider.** Search by intent across the estate. See each candidate's description, revision, required fields, outcome variants, effects and compatibility. Select a provider or accept a unique exact match. A model may suggest candidates. A rule checks the selected contract independently.
3. **Review what Build inferred.** For every field, see its source, the constraint that allows it and the consumer. One click goes to the producing line or the required port. Choose a source only where the compiler cannot prove one. Preview the circuit and changes without starting any run.
4. **Bind and prove.** One **Bind providers** action checks and retains the complete selection. **Run fixtures** shows reached outcomes, refusals and uncovered cases. **Run** takes real input separately. Select **Evidence** beside the scenario to inspect both, including refusals before admission.
5. **Tailor one rule.** Open an unresolved business decision from its line, edit that expression with the SEJ editor's supported completions and rerun affected cases. Recompilation keeps the edit or shows its conflict before changing the circuit.

## Proposed keyword list

Use three distinct parts of the editor. **Tags** identify a feature, rule, scenario or set of examples. **Table directives** give structured instructions for a named step. **Completions** expand to canonical text or navigate to generated work. Typing a completion never starts a provider. Ordinary `#` comments stay inert.

| Priority | What the engineer types | Where it belongs | What the editor or compiler supplies |
| --- | --- | --- | --- |
| First | `@sej:1` | Feature tag | Select the strict SideFX grammar. Check compiler compatibility before accepting any generated edits. |
| First | `@capability:`, `@scenario:` | Existing tags | Stable identities, file links, source ranges and evidence scope. Detect duplicates and preview renames across all consumers. |
| First | `@input`, `@event`, `@outcome` | Completions | Expand the existing Background with typed fields, requiredness, constraints, event and classified decisions. Offer existing contract IDs. Preserve imported identity tags such as `@input-contract:` separately. |
| First | `@provider:`, `@providers:` | Repeated singular or existing plural tags | Normalize scoped provider requirements and validate them against the calls. Preserve the original spelling. If both forms specify different sets at the same scope, identify the conflict. |
| First | `@call` | Completion | Add a named row to **And it calls its providers**. Offer real compatible operations, their purpose, declared kind and contract. The row owns the call identity. Two calls can share a provider. |
| First | `@port` | Table directive, optional constraint | Require a particular declared request or result contract for a step. Otherwise derive both from the single selected operation. Reject a conflicting constraint. |
| First | `@bind`, `@slot` | Completions | Preview the proposed binding or jump to the generated slots, dependencies and consumers. **Bind providers** retains the reviewed selection. Engineers need never type a digest or physical slot ID. |
| First | `@map`, `@const` | Table directives | Supply a renamed or nested request field from a typed source or an explicit JSON literal. Keep the source line. Omit redundant rows for mappings already proved. |
| First | `@when`, `@return` | Table directives | `@when` restructures a form that already compiles: the says cell's **Only when step.path is value** micro-syntax. One executable representation, migrated mechanically; only richer-than-equality guards are new power. `@return` must name its compile target: a generated final step per outcome that assembles the declared result. Keep **decided by** for selecting the outcome. |
| First | `@rule` | Completion | Name a local calculation, its inputs and promised result. Reuse a declared rule when it fits. Otherwise focus the one open expression instead of asking for the whole request. |
| First | `@steps:` | Scenario tag | Identify the step instances a scenario concerns, including repeated calls to the same provider. This scopes navigation and proof obligations. Actual execution decides which steps ran. |
| First | `@example`, `@stop` | Completions | Add typed Examples columns for input, an independently expected outcome or exact stop step and code, plus an optional retained provider response reference. Generate the right fixture file. |
| First | `@match`, `@assert` | Table directives | Identify a declared shape, capture named fields and check relationships such as requested commit equals returned commit. Require a declared failure path. The measured census puts this first: verification and answer assembly are the largest hand-typed category (~34% of ops), and the request-echo and digest comparison it generates was typed seven times across three capabilities. |
| Next | `@each`, `@collect` | Table directives | `@each` writes the existing each/as/limit step data — grammar for semantics the runtime already has. `@collect` must name its expansion inside the kernel-served op set and refuse an unstated overflow, duplicate-key or failed-item policy; kernels never change for a product need. Preserve unfinished work. |
| Next | `@decision` | Completion | Insert a typed decision table. Check overlap and uncovered inputs. Open a discriminating case beside the rule. |
| Next | `@form`, `@show` | Completions | Propose the existing page binding for supported fields, labels, submit event and result displays. Derive constants from constraints. Require a unit and currency source for money. |
| Next | `@checkpoint`, `@resume` | Table directives | Identify the durable document, confirmation operation and continuation cursor. Retain bytes, revisions, evidence and scope. Explicit Resume rechecks them. |
| Later | `@effect`, `@redact` | Table directives | State expected effects and stricter field handling. Verify against the authorized provider and block undeclared effects. An annotation cannot grant a permission or relax classification. |
| Later | `@slo:`, `@evidence` | Existing tag and navigation completion | Link a measurement to the run, step or outcome signal. Open the actual evidence for this revision. No tag can mark a test passed. |
| Any | `# why:`, `# source:` | Optional comments | Explain a business decision or link to a human-readable reference. Removing comments must leave the execution plan unchanged. |

**Keep the everyday vocabulary small.** Begin with `@call`, `@map`, `@match`, `@return` and `@example`; `@when` rides along as the restructuring of a guard that already compiles. The [measured census](#what-engineers-actually-hand-typed) reorders the work: verification, answer assembly and carried-value echo dominate the hand-typed SEJ, while guards are about 1% and compile today. Offer other choices only in a relevant context. A completion leaves no hidden instruction behind. Its expansion is visible, reversible and reviewable in the same feature or in the normal binding review.

For example, at the start of a line `@map` opens **Map request field**. Choose the consumer field first. The editor can then narrow the source choices and explain exclusions. On acceptance it inserts a row under **And it supplies these call details** in the Background. The saved `@map` is a table cell. A bare tag above an individual Given, When or Then is invalid. This keeps ordinary Gherkin tools able to read the structure.

## Worked examples

### A lookup with no hand-written request

Use the checked-in [Stock Price feature](../../tools/live-circuit/test-data/project-pages/stock-price/stock-price.feature), [port and page](../../tools/live-circuit/test-data/project-pages/stock-price/stock-price.binding.json) and [fixtures](../../tools/live-circuit/test-data/project-pages/stock-price/stock-price.fixtures.json) as an independent test case. These files describe a reference contract. Build must recheck the actual selected estate revision.

In that feature, type `@call`, name the step `quote` and choose the price provider. The editor can emit the existing provider table. This excerpt shows the proposed additional result mapping and scenario tags.

```gherkin
    And it calls its providers
      | step  | provider                             | kind       | takes          | spec                                 | what it is asked for          |
      | quote | resolve-equity-market-price-evidence | capability | symbol, region | resolve-equity-market-price-evidence | Find the latest observation. |
    And it supplies these call details
      | directive | step  | target                | value                           |
      | @port     | quote | result                | equity-market-price-evidence.v1 |
      | @return   | quote | PRICE_SHOWN#/price    | quote#/payload/observedPrice    |
      | @return   | quote | PRICE_SHOWN#/currency | quote#/payload/currency         |

  @scenario:read-price @provider:resolve-equity-market-price-evidence @steps:quote
  Scenario: Read a stock price
    Given I entered a US stock symbol
    When I press Get price
    Then I see the observed price and currency from the market price provider
```

The typed input and confirmed port agree on `symbol` and constrain `region` to `US`. The compiler derives both fields. The existing disposition table selects `PRICE_SHOWN`, `NO_QUOTE` or `UNAVAILABLE`. The example proposes two output fields, which must exist in the consumer's result schema. Missing price data on a success branch fails validation. Keep symbol, source and observation time where the complete feature requires them. The editor should offer result fields from the selected branch only.

### Two calls, one provider

The reader's `revision` and `tree` steps both use `http-exchange-public`. Keep the existing address template and express the guard structurally. A migration must first show that the old **Only when** clause and the new guard are equivalent, then retain one executable representation.

```gherkin
    And it supplies these call details
      | directive | step | target          | value     |
      | @when     | tree | checked#/status | "MATCHED" |
```

The editor shows **tree runs only when checked returned MATCHED**. A refused commit must leave the tree call unstarted. A missing receipt must stop at the exact affected call. The tree fixture needs the earlier successful commit response. The commit fixture cannot rely on a later tree response.

**Where an engineer still makes a decision.** Suppose the question is whether a symbolic link is admissible in a verified inventory. The contract shape alone cannot decide that. Start from the reader's **Symbolic link** case and its promised refusal. Right-click the clause, choose **Go to rule**, and open only the inventory check that classifies the entry. Show its SEJ expression, consumers and affected fixtures together. A changed policy starts with a reviewed scenario change. A correction to the expression keeps the original expectation. Neither action should require editing the HTTP requests.

### Bring the extractor's exceptions into the feature

These rows illustrate mappings once the relevant contracts are known. Each row is a separate proposition to check. This fragment alone cannot make extraction executable.

```gherkin
    And it supplies these call details
      | directive | step      | target   | value              |
      | @map      | inventory | /commit  | given#/revision    |
      | @map      | import    | /project | context#/projectId |
      | @map      | import    | /digest  | given#/revision    |
      | @map      | file      | /path    | item#/path         |
      | @map      | confirm   | /digest  | save#/digest       |
```

Build should reject the first and third rows until branch conditions narrow `revision` to a commit or a stored digest. The second requires authenticated project context. The fourth requires iteration over a verified inventory. The last requires a declared save receipt with that field. Each refusal points to the missing upstream fact. A reusable owner/name rule can serve both `inventory` and `file`. Prove it on acceptable and rejected inputs before offering it as a completion.

## What makes the result deterministic

**One source for each decision.** The feature owns intent, operations, conditions and observable results. The selected declaration owns the provider's actual port, permitted effects and execution profile. The project retains the chosen revision and the engineer's narrowly scoped refinements. A fixture describes a case. Only evidence establishes what happened.

| Decision | Rule | Stop and explain |
| --- | --- | --- |
| Parse | Keep exact text, scopes, repeated tags, source ranges and table headers. Require stable IDs for executable features. Normalize imported tags without losing the original. | Unsupported version, duplicate singleton, unknown directive, wrong scope, invalid table or conflicting sources. Preserve the last valid build. |
| Resolve | Use the saved identity, namespace, operation, revision, input and terminal result contracts. On first selection, allow one exact compatible match. Sort review candidates consistently. | Missing, ambiguous, stale or incompatible provider. Show the field and reason. Never pick the closest name, newest suffix or highest model score as a binding. |
| Map | Validate explicit mappings first. For an unmapped field, infer only an unambiguous contract constant or a unique semantically and structurally compatible source available on this branch. Omit unresolved optional fields when omission is allowed. | Two writers, an absent required field, an unsupported schema proof or conflicting constraints. Show a counterexample where possible. Never treat an example, default, empty string or null as consent to supply a value. |
| Order | Validate dependencies and guards against named producers. Preserve declared effect order. Check that every consumed value exists on every path reaching the consumer. | Forward reference, cycle, skipped producer, unbounded repetition or implicit retry of a write. Report the offending edge. |
| Generate | Derive slots from capability and step alone using the shared engine (`{cap}-{step}-request`, `{cap}-{step}`); purpose plays no part in slot identity. Keep a map from scenario and call site to generated operation, slot, SEJ location and receipt. | An operation would disappear, collide, change provider or be duplicated. Show the affected consumers before accepting a change. That accept control does not exist yet: today the edit is refused outright with no accept path — see Delivery. |
| Preserve | Compare the prior generated base, the new base and the engineer's saved expression by stable identity and digest. Carry a refinement only if its dependencies still fit. | Competing edits, removed dependencies or changed types. Show the old and new expressions. Keep the earlier revision recoverable. |
| Bind | Preview proposed changes. On **Bind providers**, retain the full selection and read it back. On **Run**, recheck current contracts and authority. | A partial or failed save leaves the prior selection intact. A newer declaration requires review. Record preflight without fabricating a run ID. |
| Prove | Derive fixture obligations from every example, branch, boundary and terminal outcome. Check results against independent expectations and check which calls actually occurred. | No expected result, incomplete provider response, unexpected extra call, uncovered input, conflicting decisions or stale evidence. A correct refusal remains **Refusal only**. |

**Reference syntax.** In the proposed table, `given` means validated input, `context` means authorized context, `item` exists only inside an iteration, and a step name denotes its verified result. Reserve these names. The part after `#` is a JSON Pointer. Targets beginning with `/` refer to the current request. A return target names the outcome and its result path. `@const` requires a JSON literal. An `@when` compares its target with a typed literal. Keep calls, loops, arbitrary code and secret material out of cells. Two of these names need settling before anything ships. `context` has no producer today — the evaluator's roots are input fields, step names and the iteration binding — so either the platform defines the authorized given that seeds it, or the name is dropped. And the `#`-pointer spelling must not stand beside the live dotted micro-syntaxes (decided by, Only when, `{step.path}` address placeholders) as a second way to write one meaning: pick one reference syntax and migrate the three mechanically.

**How much gets generated.** For the project view, the shared engine's default templates give Stock Price the request slot `stock-price-quote-request` and invocation slot `stock-price-quote`. A local rule gets a value slot and no estate lookup. The estate view can retain one invocation with its composed request. Relate the two by the same call site. Within a repeated call, use the verified item identity to distinguish evidence. A step name and its line number alone cannot distinguish iterations.

**How to extend safely.** First ship readers that can refuse an unsupported authoring version before a writer offers it. Require a minimum reader version in the project format and check it across the browser, Desktop, imports and Transform. An old parser can ignore an unfamiliar tag, so a tag alone cannot enforce this. Every proposed tag, table and cell therefore enters the reader, the feature-spec schema and the Gherkin writer in one change: today an unknown tag is silently dropped and a `#` line is never re-emitted, so a partial landing destroys the annotation on the first round trip. Keep old projects on their existing grammar until a reviewed migration. Prove round trips for repeated tags, `Rule`, outlines, escaped table cells, comments and unsupported content. Never silently translate a statement, model or module into a generic capability.

### What an example should generate

For a transport-unavailable stop case — the checked-in precedent is the unnamed stop fixture `fault: { step: "revision", kind: "no-response" }` expecting `RUN_NOT_CONFIRMED` — `@stop` would offer the following columns. The editor would select a verified input from the project and expand it into the fixture. The label refers to the saved public request, never a live response substituted into a run.

```gherkin
    Examples: unanswered provider
      | fixture               | input case          | fault       | step     | expected stop     |
      | Transport unavailable | Exact public commit | no-response | revision | RUN_NOT_CONFIRMED |
```

Pin the selected input by digest and reject a missing or changed reference. Generate a stop fixture separately from ordinary outcome fixtures. For a positive example require explicit input, any prior provider observations and the expected result from the scenario. Boundary generation can propose additional cases. Running the candidate and copying its answer into the expectation would conceal a defect.

## Delivery in Project code

Begin with the existing **Write the canonical feature first**, **Complete each request from its contracts**, **Bind every provider under its kernel** and **Keep the SEJ in step with its feature** scenarios in [Build](../../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature). Extend their owning features in Project code before implementation. The following are proposed acceptance conditions.

| Given | When | Then |
| --- | --- | --- |
| The price provider accepts the symbol and the fixed US region. | I select the provider and press Bind providers. | I see both field sources and both generated slots without editing SEJ. |
| Two operations offer a compatible price. | I ask the binder to choose. | I see both choices and my saved selection remains intact. |
| Two steps call the same provider. | I select the tree call in Gherkin. | I see its own slot, source and receipt beside the matching circuit component. |
| The commit check refuses the revision. | I run the scenario. | I see the refusal and no tree request. |
| The extractor receives a saved digest. | I review the generated request. | I see the authorized import branch and no public commit request. |
| I refined the inventory rule. | I change an unrelated input description and recompile. | My rule, both provider calls and all fixture identities survive. |
| A provider revision changed. | I press Run. | I see the failed compatibility check in Evidence after reopening the project. |

**Proposed order for deterministic SEJ projects.** Check each provider's availability and contracts first. Reuse an existing project where it owns the behavior. A new reusable tool starts with its own canonical feature in Project code, compiles by rule to `.sej.json`, proves its fixtures and is declared in the estate. No script is part of the authoring path.

1. **Compile Gherkin** (`compile-gherkin`). Extend the typed feature schema, parse scoped annotations, preserve positions and emit a reviewable scaffold. A compiler upgrade must rebuild a known feature with the previous qualified tools and compare the result before replacing the selected version.
2. **Bind Provider Port** (`bind-provider-port`) and **Validate Provider Handoff** (`validate-provider-handoff`). Resolve the selected operation and compare the exact input, result and consumed fields. If no existing tool can explain a source for each request field, add **Resolve Request Fields** (`resolve-request-fields`) as a Project code project. Return the accepted sources, outstanding choices and reasons. Make declaration discovery an optional input to review.
3. **Generate Fixtures** (`generate-fixtures`) and **Verify Circuit Coverage** (`verify-circuit-coverage`). Qualify their request contracts and availability separately. The present editor's saved fixtures and coverage rules do not prove both commands are available. Check success, refusal, absent response, conflicting receipt and the first untested input.
4. **Assemble Software** (`assemble-software`) and Transform. Require the verified feature, compiled artifacts, bindings, overrides, fixtures and proof to agree on one revision. Transform writes features from legacy code first, then consumes exactly the same authoring tools as an engineer.
5. **Deliberate replace** — the missing accept control. A feature edit that would remove or replace a saved operation is refused today with no accept path, which is exactly what blocks the extractor's `-v2` adoption. The control names the affected operation and its consumers, keeps the last compiled circuit until the replacement is accepted, preserves every engineer expression the feature still names, and records the replacement as an ordinary revision. Without it, every rename in this proposal dead-ends.
6. **Declare in the estate.** Delivery does not stop at assemble: the same compiled feature emits the estate declaration (`capability-from-dsl` and the feature declaration beside it), so capabilities are created in Project code and declared in the estate database. The grammar must carry what the estate form needs, and name plainly what it cannot carry yet — carried values across call envelopes, and the estate form's `result`/`root` naming.

The IDE owns completion, navigation, review and display. A project or model cannot authorize a call, install a provider or publish by inserting text. Models may propose responsibilities and distinguishing examples. Retain their proposals, verify them by rule and keep the admitted decision. Regeneration must work without another model call.

**Measure the pilot.** Start with Stock Price, the reader and the extractor. For each revision report required fields, automatically proved fields, explicit mappings, open fields, hand-edited expressions, bind failures and lost edits separately. Try a clean rebuild using the same compiler, feature, contract snapshots, accepted edits and saved bindings. Require the same canonical artifacts and no lost operations. Report run times and receipts separately from reproducible build content. Compare the two reader calls and all 20 existing examples. For the extractor, account for each of the 20 fields, the local rule and all four bindings separately. Do not claim a percentage saved until the projects have completed that comparison.

## What to borrow

| Source | Design consequence |
| --- | --- |
| [Cucumber tag placement](https://cucumber.io/docs/cucumber/api/#tags), [Gherkin grammar](https://github.com/cucumber/gherkin/blob/main/gherkin.berp) and [Gherkin reference](https://cucumber.io/docs/gherkin/reference/) | Use tags at supported scopes. Put structured step arguments into data tables. Keep comments inert. Treat the SideFX meanings of cells and tags as an explicit extension. |
| [Cucumber's editor](https://github.com/cucumber/vscode#autocomplete) | Offer completion, navigation and quick fixes from the same definitions the compiler sees. |
| [OpenAPI links](https://spec.openapis.org/oas/v3.1.1.html#link-object) and [Arazzo step objects](https://spec.openapis.org/arazzo/v1.0.1.html#step-object) | Separate a reusable operation from its use in a workflow. Name outputs and checks. A known link is only a candidate until the caller and operation qualify. |
| [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901.html) and [JSON Schema annotations](https://json-schema.org/understanding-json-schema/reference/annotations) | Use unambiguous paths. Respect escaping. Treat schema defaults and examples as suggestions unless the contract explicitly supplies the value. |
| [Decision table uniqueness](https://docs.camunda.io/docs/components/modeler/dmn/decision-table-hit-policy/#unique) | At most one rule may match. SideFX additionally needs to check for inputs where no rule matches. |
| [Pact provider verification](https://docs.pact.io/getting_started/how_pact_works#provider-verification) | Verify the consumer's expected fields against the provider independently. Keep a separate end-to-end case for ordered and conditional calls. |

## Evidence for the design

### The two projects on staging

Read-only review on web release `cc85a06`. These are observations of saved revisions. Project links open the current project, which can change. No new calls were needed for the review.

| Saved evidence | What it tells us |
| --- | --- |
| [Read Public Source Repository](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=449f5740-77a1-ee64-f387-caee732777c6&view=assembly), revision `31f8111b3d` | `read-public-source-repository-v2` has four steps. The [commit](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=4dbc36cf-c893-af5a-f13f-03e5cd879067&capability=http-exchange-public&namespace=sidefx%3Acapabilities) and [tree](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=7c14d224-1278-6720-388a-97014b9cc5bf&capability=http-exchange-public&namespace=sidefx%3Acapabilities) calls use one provider, `http-exchange-public`, bound at `276d0c4c97`. Both reached `EXCHANGED`. The parent reached `RETURNED`. Two local rules verify the commit and inventory. The tree call requires `checked.status` to equal `MATCHED`. A provider ID alone cannot identify which call to debug. The checked-in replica of this feature differs — three steps and a prose guard, no `checked` step — so re-read revision `31f8111b3d` in the app before building on the four-step shape, and record where they diverge. |
| [Extract Code Mechanics](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=8e12232b-b403-1118-3ad9-a0020aef8a25&view=assembly), revision `1299c2d7fd` | Open **Resolve the exact revision** and **Runs**. The saved preflight at 22:44 UTC on December 26 stopped before admission. **Compiled SEJ** identifies 20 unfinished request fields and one local rule. The saved bind attempt listed four unresolved provider identities. Later the same day all four were estate-declared and COMMITTED under `-v2` names (runs `87473b59`, `82fc6624`, `46c17d17`, `c8408e05`), so one problem remains, not four: the saved feature's rows name the old ids, and the rename keystroke is refused by operationConflict — "Compiling this feature would remove or replace the operation {step}. The previous circuit is still open." — with no accept control. |

The extractor receives `repository` as `owner/name`. The reader takes a bare repository name and a separate organization. The extractor's saved `inventory` expression already captures both parts and forwards the revision as the commit. The `file` expression forwards the entire `repository` input by name. Check the file port before accepting that mapping. Similar names can hide different meanings. The saved expression proves what was written. Its runtime behavior still needs a successful call.

| Extractor step | Open fields in Compiled SEJ | What a compiler can ask for or derive |
| --- | --- | --- |
| `inventory` | None marked open | Check the commit branch, owner and name against the resolved port. The row names `read-public-source-repository`. The working project declares `read-public-source-repository-v2`, now estate-declared and COMMITTED (run `87473b59`): the migration no longer waits on the provider, only on a lawful deliberate-replace path through operationConflict. Compatibility review stands. |
| `import` | `project`, `kind`, `digest` | Use authorized project context, a declared document kind and the digest branch of the revision. Require the appropriate read operation. |
| `file` | `organization`, `commit`, `path` | Reuse the validated owner and commit. Read each path from the verified inventory and check the repository field above. |
| `parse` | `path`, `digest`, `source`, `text`, `links`, `left`, `held`, `most` | Match the file receipt and retained bytes to the parser contract. Require explicit first-pass values, budget and continuation state. Inventing empty lists or a limit can change the result. |
| `save` | `project`, `kind`, `document` | Name the document contract. Retain original and prepared bytes, revisions, receipts, gaps and cursor. A digest alone cannot reconstruct them. |
| `confirm` | `project`, `kind`, `digest` | Read back the same project and kind using the acknowledged digest. Compare the reopened content. |
| `answer` | One local rule | Define when a verified extraction is complete, partial or unusable. Keep the three existing outcome selections. |

The saved lookup returned `CAPABILITY_NOT_FOUND` for the unsuffixed reader, `project-store`, `read-public-source-file` and `extract-file-mechanics`. That is still true of those names, and stale as a conclusion. The API host resolves a name in the API catalogue before the estate, so an estate declaration under a catalogue command's exact name is unreachable — the `-v2` suffix is what makes the estate port invocable, and on 2026-12-26 it was proved by runs read back from the identity database: `project-store-v2` declared (run `46c17d17`, Gherkin `c88758ba`), bound in Project code and run `HELD` there and from Maintenance (`c3588275`); `extract-file-mechanics`, redeclared to run on Node (`c8408e05`, Gherkin `6b97f313`), completed `LEFT` on slash's `index.js` (`5103b4c7`, one open range) and `EXTRACTED` on mp3-editor's `js/state.js` (`f6f6eac0`) after failing `PROVIDER_LANGUAGE_UNAVAILABLE` on a C# placement (`4aec9a9d`). Show which namespace and operation were checked. A spelling repair cannot create a missing provider or confer access — and a declaration is proved by its own live run, never assumed.

### What engineers actually hand-typed

The census behind the priorities: the step SEJ typed into Build on 2026-12-25 and 26 for three real capabilities — Project Store v2 (retained in its project), Extract File Mechanics (retained in estate declaration `c8408e05`) and the corrected twelve-step Extract Code Mechanics draft (prepared for the replacement project, not yet saved). 17 step files, about 1,059 op nodes; the classification is manual, so read each share ±5 points. **91.7% of the ops sit in the 8 local-rule steps; the 9 provider-bound steps hold 8.3%.** The open-request-field count above measures the provider steps, which is the small slice.

| Rank | Category | What it is | Ops | Share | What removes it |
| --- | --- | --- | --- | --- | --- |
| 1 | e | Answer, refusal and verification assembly | ~355 | 34% | `@match`/`@assert`, `@return` with a real compile target, the additions below — the outcome tables and Then clauses already state every status, reason and code the SEJ re-encodes (`TOO_MUCH_LEFT`, `PROJECT_DOCUMENT_ABSENT`, `KEPT`/`REUSED`) |
| 2 | f | Carried-value threading and echo | ~310 | 29% | Cross-step visibility: the extractor's `parse` and `file` steps are 100% verbatim copies of earlier values; one answer echoes all 8 request fields; the same 8 are re-packed again as `next` |
| 3 | d | Data ops | ~280 | 26% | A small declared idiom vocabulary — only ~12 idioms, 5 duplicated across capabilities (owner/name split, project slug, `sha256:{hash}`, try-parse-json envelope, line-slice code recovery) |
| 4 | a | Request composition | ~70 | 7% | `@map`/`@const` — with guards and iteration declared, 7 of the 9 provider steps become zero-SEJ; the 2 SQL steps keep only their statement |
| 5 | c | Iteration | ~35 | 3% | `@each`/`@limit` — 9 each/as/limit directives; one bound duplicated upstream as `slice(…, 0, 100)` twice |
| 6 | b | Guards | ~10 | 1% | Already compile: all 7 conditions are word-for-word prose twins of their says cells ("Only when extraction.status is \"READY\"") |

Measured additions the keyword table needs, each named by the SEJ it eliminates:

| Addition | What it drives | Residue |
| --- | --- | --- |
| `#fn` cell functions (`#owner`, `#name`, `#slug`, `#digest-of`, `#json-of`, `#lines`) | Estate-declared, digest-pinned pure rules invoked inside `@map`/`@rule` cells — the owner/name split and the project-slug replace were each typed twice, `sha256:{hash}` three times | d |
| `@answer` outcome result template | Generates each outcome's answer shell from the declared result contract as the generated final step — this is `@return`'s missing compile target; one capability hand-typed two parallel 11-field `HELD`/`REFUSED` shells | e, f |
| `#codes` status map | A declarative provider-status→result-code map replacing a literal object whose values the feature's Then clauses already state verbatim | e |
| `#why` refusal table | One row per refusal — reason ← deciding condition + sentence — compiling the six-deep if cascades that re-encode the feature's own Then clauses | e |
| `#answers` envelope on the provider row | Automatic string-envelope decode for providers that answer JSON text; the identical try-parse-json decode was typed three times against `sql-database-reader` | d, f |
| `#least-by` / `#widest-by` | Pick the smallest or largest item of a list by a named key, replacing ~74-line find+every comparison chains | d |
| `@next-pass` under `@checkpoint`/`@resume` | Names once which fields form the next pass's request, generating both the answer echo and the orchestrator's re-pack (~75 ops double-encoded today) | f, e |

**The floor.** About 10–15% of the corpus is genuinely business-specific and should stay as minor SEJ edits: the two SQL statement literals, the link-reach heuristic, the script and foreign-extension regexes, the exactly-one-unimported-script entry rule, and constants. State that floor in the acceptance target instead of implying zero.

Three gaps no keyword above covers yet: **statement rows** — 206 of the 315 verified provider-table rows at `cc85a063` are platform, module, statement, agent or model rows, and statements (the two SQL steps here) have no declaration, fixture or body keyword and never scaffold; **call envelopes** — a scenario invoked as a step sees only its composed input, so any cross-step naming promise must stop at that boundary and say so; **the kernel op vocabulary** — generated SEJ must stay inside the kernel-served op set, or fixtures prove only the page side.

### What exists in the source

At [sfx-platform cc85a063](https://github.com/BPMSoftwareSolutions/sfx-platform/tree/cc85a0635303627eda15f5ef4df94874b3a831c4), 60 of 89 tracked `.feature` files have a provider table. The 315 rows comprise 149 platform, 109 capability, 32 module, 21 statement, two agent and two model rows. Of the 109 capability rows, **53 leave `takes` blank, 26 include a version-like `.vN` token and 30 use other text**. Four file/provider pairs repeat a capability. These counts describe source syntax across different kinds of features. They do not measure successful compilation or savings.

To reproduce the count, inspect tracked `.feature` files at that commit. Count contiguous rows after each header beginning `step | provider | kind | takes`, treating escaped pipes as cell content. Group by the trimmed third cell. For capability rows, count an empty fourth cell first, then any matching `\.v[0-9]+`, then the remainder. Group repeated calls by file and provider ID.

| Surface | Working behavior and limit |
| --- | --- |
| [Feature reader and writer](../../live-circuit/circuit/sej/js/feature.js) and [feature schema](../../live-circuit/circuit/sej/contracts/feature-spec.schema.json) | Read `@capability`, `@status`, `@scenario`, `@providers` and `@slo`. Read input schemas, event text, outcomes, provider rows and fixture labels. A subsequent tag line replaces earlier tags. Comments are skipped. The reader takes only the first Examples column and has no Scenario Outline expansion. |
| [Scaffold and circuit projection](../../live-circuit/circuit/sej/js/from-sej.js) | Generate same-name input references, bounded address templates, simple earlier-answer conditions and equality decisions. A local transformation leaves an expression open. Project call slots and the estate's operation view can have different shapes. The feature scaffold filters out statement rows. An unsupported row needs an explicit diagnostic. |
| [Build](../../live-circuit/circuit/agent/js/build.js) and [provider checks](../../live-circuit/circuit/agent/js/page-provider.js) | Validate feature shape, bind declared ports, report open fields and check saved identities. A few tested values can disprove compatibility. Passing those examples does not establish general schema inclusion. |
| [Editor links](../../live-circuit/circuit/agent/js/project-files.js) and [scenario evidence](../../live-circuit/circuit/agent/js/scenario-evidence.js) | Resolve many rows by identity, retain preflight and fixture evidence, and distinguish refusals. A list of provider names needs per-token links and separate call sites. |

There is another important input. At [sfx-api 16a1442](https://github.com/BPMSoftwareSolutions/sfx-api/tree/16a144235e42060c5199583db7e0dc7235b079be/features), 56 of 73 tracked features use singular `@provider:` on tag lines, with 362 occurrences. 61 use `Rule:` and 35 use `Scenario Outline:`. Count files once per keyword on trimmed lines. The [tag guide](https://github.com/BPMSoftwareSolutions/sfx-api/blob/16a144235e42060c5199583db7e0dc7235b079be/features/README.md#tags) and [an admission feature](https://github.com/BPMSoftwareSolutions/sfx-api/blob/16a144235e42060c5199583db7e0dc7235b079be/features/admit-api-run-live.feature) show repeated provider tags, scoped identities and historical `@binding` metadata. Preserve these on import. An imported status, approval or binding label is never proof of a current estate selection.
