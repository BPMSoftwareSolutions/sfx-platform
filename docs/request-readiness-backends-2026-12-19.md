# Backends the Readiness tab waits on, 2026-12-19

Dated request. The [product contract](sla/product-contract.md) governs. Everything here is declared and published through
the API catalogue. Nothing here asks for a change to the API host or the SDA runtime kernel.

Readiness (`/circuit/api-catalogue?view=ready`) answers one question before anything is published: does every scene of a
consumer's design run on this change set? Today a person can translate the 11 Foundry scenes into acceptance, resolve what they
depend on and compose the change set. **They cannot run a scene or publish the change set from it.** The
[record](maintenance/README.md#readiness-before-publication-2026-12-19) says what the page does.

## First: run the scenes

`run-objective-scenarios` makes the tab useful on its own. Until it is served, every scene reads *Unverified*, *Run* is held and
no report can pass.

| Capability | Takes | Answers | What the person gets |
|---|---|---|---|
| `run-objective-scenarios` | The composition's digest and the acceptance to run | Each scene's result, with both ends of each tie: what was expected, what was observed and where each was read | *Run 11 scenes*, the board and the report |
| `read-consumer-objective` | The consumer's design | Its scenes as acceptance, each tie's record by pointer | Expected values read where the design keeps them. The page says *Not read yet* until then |
| `resolve-dependency-graph` | The acceptance and the basis generation | The changes needed, and anything missing | The graph the page works out today, kept as a run |
| `compose-isolated-catalogue` | The basis and the changes | The composition's digest, its changes and its findings | A composition that can be run apart from the active catalogue |

- The four request and answer schemas are the providers of `verify-feature-readiness` in
  [sources.json](../live-circuit/circuit/api-catalogue/data/readiness/sources.json).
- The board draws each tie expected beside observed. A pass count with no ends cannot be drawn, and an empty answer is never a
  pass ([fixtures prove a success](sla/authoring-sla.md#authoring-invariants)).
- The composition must never move the active pointer or write to the active generation.

## Then: publish the change set as one generation

`publish-host-capabilities` takes one addition or revision at a time (`host-catalog-change.v1`). The tab publishes 20 declarations as
one generation and activates it by its plan. Those are the two steps Publishing already waits on, `change-v2` and `plan` in
[publishing.json](../live-circuit/circuit/api-catalogue/data/publishing.json). Widening the publisher's exception is the owner's
decision.

## What the 11 scenes call that is not served

Read on staging at generation 93 on 2026-12-19.

- **Proposed by the design, 19:** `account-repository-files`, `attach-environment-file`, `classify-personal-data`,
  `commit-replacement`, `compare-circuit-parity`, `compare-original-and-circuit`, `derive-cases-from-tests`, `find-ways-in`,
  `invoke-bound-capability`, `keep-run-identity`, `learn-reading-rule`, `make-working-copy`, `measure-modernization`,
  `parse-java-syntax`, `read-collaborator-signatures`, `read-java-into-sej`, `run-project-task`, `tie-module-proposals` and
  `write-module-boundary`.
- **Missing from the change set until a person adds it, 1:** `lock-dependencies`.
- **Not served, and not in the change set, 2:** `read-source-repository` and `read-source-file`. Their declarations are
  [Foundry's request](request-foundry-backends-2026-12-16.md).
- **Served, 4:** `list-source-repositories`, `name-source-reading`, `parse-frontend-syntax` and `read-code-into-circuit`.
- **Language profiles the scenes name, 5:** `page-find`, `page-read-attribute` and `page-write-attribute` (Node);
  `java-provider-call` and `run-original-program` (Java). Each is a declaration's language step with its dependency declared, never a
  change to the kernel.

## Names to settle

The design's readiness and the platform's Foundry consumer name the same work differently. The platform kept both as written, so a
command published under one name does not meet the other. Choose one name for each before either is published.

| What it does | Readiness (the design) | Foundry consumer (the platform) |
|---|---|---|
| Make the working tree | `make-working-copy` | `open-working-copy` |
| Run a project's task | `run-project-task` | `run-workspace-task` |
| Read TypeScript by rule | `read-code-into-circuit` | `transform-workspace-source` |
| Read Java by rule | `parse-java-syntax` | `read-java-method` |
| Compare the original with the circuit | `compare-original-and-circuit` | `compare-method-behavior` |
| Replace the code | `commit-replacement` | `prepare-repository-replacement` |

The platform's consumer also has four needs the design's does not: `github-public`, `public-file-accounting`, `public-file-text` and
`source-file-text`.

## The shared SEJ engine

Three forms in the design's readiness sources are drawn but cannot be worked out by the engine yet. They are the platform's own work:

- `matches` with a pattern read from data;
- `calls.<step>.request` for a step that `runs`;
- an array index in `lookup`.
