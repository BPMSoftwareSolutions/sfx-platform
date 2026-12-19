# Foundry catalogue needs, 2026-12-16

Dated request. The [product contract](sla/product-contract.md) governs. Use declarations through the catalogue
and the existing runtime profiles. Changes to the API host or the SDA runtime kernel are outside this request.
Only the installation token’s vault reference may be visible. Listing and reading source require the person’s
request through list-source-repositories and read-source-repository. A file's text comes from read-source-file,
a published read at the commit the listing was read at. Verify publication, selection and a successful
result separately. The [record](foundry/README.md) tracks qualification.

## Readback on December 17

The [catalogue consumer](../live-circuit/circuit/api-catalogue/data/consumers/foundry.json) maps all 28 needs to
11 scenes. The signed-in web app at `7524433d` showed the Foundry shell entry, six views and GitHub setup
form. The local browser check opened the consumer and verified all 28 needs. The local inspection uses
retained observations. The rows requiring catalogue operations remain requests.
The active catalogue shown in the web app had 77 commands at generation 83. Neither source command was listed.
The design's GitHub reference format also needs to be reconciled with Security's reference contract before a live grant.
Keep the value in Security.

Later on December 17 the reference became `vault:github-<organization>`, which Security's Seal accepts. The person
seals a read-only GitHub token under it and grants it. The consumer now proposes `read-source-file` on a
`read-github-file` capability, with a fixture at the read fixture's commit. A read without a commit takes the
repository's current head. None of the three source commands is published yet.

The declarations target the estate's existing `http-exchange`, not new GitHub capabilities. `tools/foundry/source-commands.mjs`
writes them with a fixture twin for each. Publishing all six together failed twice at the API host kernels' 195 s limit,
because the page sends the whole catalogue for more than one change. The design that publishes capabilities in any
number was adopted and deployed on staging at `2e601ba2`. It publishes one command at a time
(`host-catalog-change.v1`), each activated before the next. On staging the Publishing tab lists four publisher runs
with no receipt, including those two failed publications, adjacent and newest. With one at the head, Publish would send
the whole catalogue, so the tab names the delivery need and sends nothing. A Read again receipt at the head would allow a
one-command publication. Every Activate stays blocked, because the page's `publisherGuard` closes a run with no receipt
only when a completed activation and publication bracket it. Which rule closes such a run is the owner's decision
([maintenance record](maintenance/README.md#what-waits-and-on-whom)). The six declarations wait on it.

Also on December 17, `read-source-file` was given its own need, `source-file-text`. Until then it shared `github-source` with
`list-source-repositories`, which broke the consumer contract's rule of one make per need. The design names 28 needs. The
consumer and the Foundry's `data/needs.json` hold those 28 and this one, 29 in all.

On December 19 the design named what meets each need (`by`), and those names stand everywhere. `source-file-text` became part of
`github-source` again, which three capabilities now meet. The six command names proposed here gave way to the design's
([the names](request-readiness-backends-2026-12-19.md#the-names)), and so did the estate capabilities they were to call. The consumer now holds the
design's 28 needs and three of the platform's own for public repositories, 31 in all.

The names below are the design's. A capability the Readiness view keeps as SEJ is published from there with the rest of its change set.
A name is no authority to run, publish, activate, write a repository or change the API host.
Every draft needs reviewed inputs, complete expected answers, successful activation evidence and a separate
authorized live check. Record the selected revisions and successful readbacks here as those become available.

| Need | Met by | Requested from | What it is |
|---|---|---|---|
| `foundry-place` | the place's own page | sfx-platform | The SideFX Foundry place in the one shell, with its six views |
| `github-source` | `list-source-repositories`, `read-source-repository`, `read-source-file` | API capability catalogue | GitHub as a provider of source: an organization's listing and a repository's files at a commit, through an installation token kept in the vault |
| `working-copy` | `make-working-copy` | API capability catalogue | A workspace provider that owns the working tree: the resolved commit made into a working tree once, the first time an action needs one, never moved by its branch upstream |
| `dependency-lock` | `lock-dependencies` | API capability catalogue | Dependencies resolved before the first task, install scripts off, against a digest-pinned lock |
| `task-run` | `run-project-task` | API capability catalogue | A process provider that owns a task's lifecycle: its exact command, folder, environment and lock, bounded output, diagnostics by file and line, its exit and what it emitted by digest; scripts kept apart from credentials, the source grant never a grant to execute |
| `environment-file` | `attach-environment-file` | API capability catalogue | A file a project names but doesn't hold, supplied outside the tracked source with its text and digest, part of every later run's identity |
| `run-identity` | `keep-run-identity` | API capability catalogue | A run's identity kept with what it observed, earlier evidence reused only while its inputs still agree |
| `consumer-launch` | the place's own page | sfx-platform | A library launched in its consumer page, a fresh isolated page every launch with Stop and Restart, what the page observes kept with the launch's identity |
| `typescript-reading` | `read-code-into-circuit`, `parse-frontend-syntax` | API capability catalogue | TypeScript read by rule, its types blanked in place, written as SEJ by the TypeScript and page profiles, every form credited |
| `page-providers` | `page-find`, `page-read-attribute`, `page-write-attribute` | API capability catalogue | The page's providers on the frontend kernel: find an element, read an attribute, write one, each with its contract |
| `circuit-parity` | `compare-circuit-parity` | API capability catalogue | A transformed circuit run on the original's own launches and compared with it; an unanswered call unverified, never a pass |
| `bound-capability` | `invoke-bound-capability` | API capability catalogue | A step bound to a capability on another kernel, called over HTTP, each call kept with its request, answer and receipt |
| `file-accounting` | `account-repository-files` | API capability catalogue | Every file of a repository placed in one area by accounting rules kept as data |
| `java-syntax` | `parse-java-syntax` | API capability catalogue | Java read into its syntax tree in the reading |
| `java-rules` | `read-java-into-sej` | API capability catalogue | Java, Spring Boot and Jackson rules with revisions; the SEJ written by rule, every form credited with the lines it read |
| `model-reading` | `name-source-reading` | API capability catalogue | The model's share kept by line |
| `collaborator-signatures` | `read-collaborator-signatures` | API capability catalogue | Each collaborator's declaration read from the repository, so a request is named as the collaborator names what it takes |
| `ways-in` | `find-ways-in` | API capability catalogue | A repository's ways in found by rule, each written as a circuit that binds the capability it reaches by reference |
| `java-kernel-profiles` | `java-provider-call` | API capability catalogue | Resolve each provider of a Java source through declared profiles in a conformant language. Keep the source language and selected profile separate. |
| `pii-classification` | `classify-personal-data` | API capability catalogue | Classified values marked in the spec, the SEJ and the contracts, redacted before any model reads the circuit |
| `module-boundary` | `write-module-boundary` | API capability catalogue | A module boundary with revisions, each module written by the writer, a merge written once and run at each site |
| `proposal-ties` | `tie-module-proposals` | API capability catalogue | A proposal kept with its decision and the ties that decided it |
| `cases-from-tests` | `derive-cases-from-tests` | API capability catalogue | Cases from a repository's own tests, each assertion a case, and a case for every branch no test reaches |
| `run-original` | `run-original-program` | API capability catalogue | The original run as its own application in isolation, every provider answered from the case, observed on where it ends, the effects it sends and the rows it writes |
| `parity` | `compare-original-and-circuit` | API capability catalogue | Original and circuit compared case by case, each difference tied on the part it concerns |
| `rule-ratchet` | `learn-reading-rule` | API capability catalogue | A rule learned from a difference, kept with the case that proved it, every writing written again |
| `measures` | `measure-modernization` | API capability catalogue | The modernization measures, worked out from the estate, the writings and the runs |
| `replacement` | `commit-replacement` | API capability catalogue | The replacement written by the profile's templates, committed to the repository on the person's word, its tests run again |

