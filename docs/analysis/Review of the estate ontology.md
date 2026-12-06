# Review of the estate ontology: 862 declared capabilities (staging, 2026-12-05)

The estate's ontology has a sound structure. The problems are in how consistently it is filled in, and the most serious ones sit in the parts everything else depends on.

**What I read:** the full capability catalogue (`/sfx/v1/circuits`, 862 entries), the estate topology read, and 62 full declarations through `/circuits/{id}/details`. The 62 were a sample spread across the alphabet plus a few chosen ones, read one at a time so the API host stayed usable. No runs were admitted.

## How the estate structures it

- **Two namespaces:**
  - `sidefx:capabilities` (761): what callers invoke.
  - `sidefx:platform-capabilities` (101): the mechanics that operations run on.
- **Nine kinds of semantic object per capability:** capability, scenario, scenario event, scenario input, scenario outcome, contract, execution authority, port and provider. Transformations also exist (they show up in findings) but aren't listed among the nine.
- **Five semantic levels:**
  1. Identity.
  2. Affordance ("establishes X from Y").
  3. Scenario (given/when/then).
  4. Execution: operations on ports, each running a mechanic.
  5. Physical: the providers that implement them.
- **Mechanics come in two kinds:**
  - 38 SDA mechanics with a declared kind and language. 31 are event ports (28 Node, 2 Python, 1 C#). The rest are state projections, contract validators, interface deliveries and one consumer runtime.
  - 52 dependency ports wrapping 20 named dependencies, such as `sfx-identity-database` (8 ports), `opentofu-cli` (7) and `sfx-estate-database` (6).
- **Composition:** one capability calls another through `generic-capability-invocation.v1`.
- **Outcome statuses:** each capability's affordance marks its own statuses as success or failure.

In the sample, two mechanics do most of the work: `sda-authority-transformation-port.v1` (96 operations) and `sda-embodiment-plan-port.v1` (55). Contracts are healthy: all 230 contract references resolve, including their schemas.

## Findings, most significant first

1. **The most-used mechanic is the least declared.**
   - `sda-embodiment-plan-port.v1` runs in 28 of the 62 capabilities I read, but it has no name, mode, story or scenario.
   - The details reader (`read-capability-details`) can't read it: it returns 422 `CELL_EXECUTION_FAILED`. It failed the same way on all 8 of the 63 scenario-less platform capabilities I tried, including `generic-capability-invocation.v1`.
   - Through this mechanic, 13 fixture, simulator and `vrc-*` providers (e.g. `fixture-166-provider`, `sfx-provider-simulator.model-response.v1`) are listed as providers on every capability that uses it. Nothing marks them as non-production: 625 of 699 provider references in the sample have no role at all.

2. **The API front door fails conformance.**
   - `serve-api-request` and `open-api-run-stream` are refused because a provider they name, `generic-capability-invocation`, has no declared provider identity.
   - The likely cause is a naming collision: the mechanic is `generic-capability-invocation.v1`, and the provider entry reuses that name without the version but was never declared as a provider.
   - `read-argv-note` fails the same way on `argv-provider.provideArguments`.

3. **The estate doesn't publish any relationships between capabilities.**
   - The topology read returns 0 relationships, and it stops at 500 of the 862 capabilities.
   - Composition is visible only inside each capability's own declaration. Most calls pick their target from request data at runtime (49 such calls in the sample).
   - The fixed calls use capability IDs where a provider ID should go (`sql-database-reader`, `author-workspace-file`, `request-capability-from-objective-v3`).
   - So answering "what depends on X?" means reading all 862 declarations.

4. **The catalogue's descriptions have drifted from the declared scenarios.**
   - 40 capabilities still carry the hello-world template text as their story and promise ("write a database-defined message to standard output"). They include `read-capability-meaning`, `list-providers`, `read-authority` and `execute-semantic-execution-graph`. Of the 4 of these I read in full, 3 have real scenarios. So the template text is out of date, not the capabilities themselves.
   - 8 promises are literally "the promised outcome" or "the observable result".
   - 16 stories name their actor as "role".
   - 11 product capabilities have an empty intent and no promise.
   - 19 of the 62 sampled capabilities don't say which of their statuses count as success or failure.

5. **Versions are made as new IDs, beside the estate's own versioning.** 46 of the 62 sampled capabilities already have two or more definition generations, yet 31 IDs end in `-vN`:
   - `generate-executive-financial-report` has 16 versions, with v16 missing. Four of their intents are just another capability's ID, and five share a description tied to one past run ("…flow of run 321bffd5…").
   - In `request-capability-from-objective` v1–v5, v4's display name says "-v2", v2 and v4 have the same intent, and v1 carries the hello-world text.
   - Two more pairs are identical: `objective-specialist-lane` / `-v1`, and `resolve-equity-market-price-evidence` / `-v2`.

6. **IDs don't show what area a capability belongs to, and features don't group them.**
   - Every sampled capability has its own feature, so the feature kind groups nothing.
   - The product namespace has 178 distinct first words in its IDs. Several act as informal namespaces (`model-`, `analysis-`, `nerdery-`, `ui-`, `objective-`).
   - Sorting by keywords still leaves 191 of 761 unplaced.
   - 21 capabilities are named `*-provider`, which collides with the provider kind.
   - Provider IDs follow five different naming styles.

7. **The vocabulary is uncontrolled.**
   - Outcomes use 254 distinct status words, 179 of them by only one capability.
   - There are near-synonym sets: COMPLETE / COMPLETED / SUCCESS, PASS / PASSED / VERIFIED, FAIL / FAILED, and REFUSED / REJECTED / NOT_ADMITTED.
   - The success/failure marking is what ties them together, and it has slips: `projected` is lower-case, and `NO_ROUTE` is marked as success.
   - Stories name 117 distinct actors, with variants like "caller" / "a caller" and "market" / "Market".

8. **Demo and exercise capabilities sit beside product ones with no marker.** There are about 21: `hello-world-*`, `greet-by-name`, `*-demo`, `lane3-*`, the `csharp-*` puzzles, `procedural-dungeon-*` and a `-fixture` variant. AGENTS.md keeps demo capabilities out of release acceptance, but nothing in the declarations tells them apart.

9. **Smaller items:**
   - `circuitAvailable` is false on all 862 entries, so it tells a reader nothing.
   - 50 display names differ from their IDs, and 11 main scenarios have a different name from their capability.
   - 16 entries have no mode.
   - One story contains garbled characters (v14: "runâ€™s").
   - Every warning in the sample is about an orphaned transformation.

## Where this lands

All of these are estate declarations, which the estate database owns; nothing here is a platform defect. Figures in findings 1, 2, 5 and 6 come from the 62-declaration sample (about 7%), so treat them as indicative. The catalogue-wide figures cover all 862.

If you want to act on it, this is the order I'd suggest:
1. **Fix the two shared declarations.** Fully declare `sda-embodiment-plan-port.v1` and the `generic-capability-invocation` provider. Give fixture and simulator providers a role that separates them from real ones. This clears the front-door refusal and the details-read failures.
2. **Refresh the descriptions.** Regenerate the story and promise from the declared scenario for the 40 + 8 + 11 capabilities listed in finding 4.
3. **Fold the `-vN` forks into definition generations,** or retire them.
4. **Publish capability-to-capability relationships** in the topology read.
5. **Agree a controlled list of status words and actors.**

I can also:
- read all 862 declarations, which would occupy the API host for 45–90 minutes;
- record this as a dated analysis under `docs/analysis/`;
- or publish it as a shareable page.

The scripts and raw reads are in `C:\Users\SIDNEY~1\AppData\Local\Temp\claude\s\929917346455\scratchpad\ontology\`.

---

I’d make Ontology Maintenance a dedicated discipline within the SideFX Workbench.

The six screen concepts above are grounded in your review of the 862-capability estate.

| Screen | Maintenance responsibility |
|---|---|
| **Ontology Review** | Discover defects and prioritize repairs by downstream impact. |
| **Repair Declaration** | Maintain identity, affordance, scenario, execution and physical declarations. |
| **Provider Identity** | Resolve missing identities and incorrect relationships visually. |
| **Outcome Vocabulary** | Govern terminology, classification and semantic consistency. |
| **Capability Generations** | Reconcile duplicate identities and preserve legitimate evolution. |
| **Change Sets** | Validate repairs, review evidence and prevent recurrence. |

The design principle I would elevate
Every ontology defect should become an opportunity to improve the estate's ability to maintain itself.

When we repair a declaration, the workbench should allow us to establish a reusable validation rule, evaluate it across the entire estate and enforce it during future authoring.

That creates a continuous improvement cycle.

Discover → Diagnose → Repair → Verify → Prevent recurrence

I'd also introduce four additional maintenance surfaces.
- Ontology Explorer — Navigate every semantic object and its relationships.
- Classification Manager — Maintain domains, features, actors and capability purposes.
- Semantic Consistency — Detect contradictions across the five semantic levels.
- Quality Trends — Measure whether the estate's ontology is improving over time.
The ultimate objective is an estate that becomes progressively harder to populate incorrectly and progressively easier to understand, compose and evolve.

These are conceptual mockups. Proposed declarations and repair decisions are illustrative. No estate changes were made.

---

We now have 10 ontology maintenance screen concepts for the SideFX Workbench.

The four additional screens expand our ability to manage the estate systematically.

| Screen | Fundamental question |
|---|---|
| **Ontology Explorer** | How is everything connected? |
| **Classification Manager** | Where does everything belong? |
| **Semantic Consistency** | Does everything agree across architectural levels? |
| **Quality Trends** | Is the estate improving over time? |

I'm particularly interested in the Semantic Consistency screen. It could become the foundation for continuous cross-altitude verification across the entire estate.

Every capability could be evaluated for completeness, consistency, correctness, discoverability and traceability, with each finding directly connected to its maintenance surface and supporting evidence.

The historical trends, proposed classifications and example declaration details are illustrative.
