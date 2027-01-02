# The coding agent: integration, evidence and verification

Dated record, 2026-12-08. The [implementation guide](../implementation-skills/coding-agent/README.md) describes the
page as built. The [product contract](../sla/product-contract.md) governs, through its rows *The coding agent* and
*One shell*. The [original request](../request-coding-agent-backends-2026-12-08.md) records the
command contracts. Changes go through the capability catalogue and its declared operations.

**Vocabulary, 2026-12-18.** This record says *command* for a capability the API catalogue serves, as everyone did when
it was written. The [product contract](../sla/product-contract.md#capability-invocation-and-execution-characteristics)
now calls that a capability and keeps *command* for an operation's intent: a query requests information, a command
requests an authorized action. The dated sections below are kept as written.

## Staging evidence, 2026-12-10

The active pointer advanced from 48 to 49 at
`sha256:b922bc15b8ad07c06467b46093a4b510beccd62475988c2ab79d2b7cebfd2149`.
Publication `2e73cffe-b864-5fc0-61d4-72f15164cfb1` and activation
`5e0c3c1b-04d2-d89b-b00c-8293a0fc0d5a` identify this revision. Several publications share
the generation number. The earlier candidate at `4fa58ab9` failed the SQL check with a collation
conflict and was left inactive. The corrected expression applies the database collation before
lowercasing the combined text. F5 run `248bfa11-3120-ea86-4f8e-83961305e764` returned an empty
array for “lease” in model 34. Word prefixes no longer match inside “release”.

The activation receipt matched all 66 observations. The verifier checked the active digest again
after its reads. It exited nonzero. The lease objective remained unfulfilled, neither design search
found a suitable candidate, and 12 of 18 commands were present. The missing commands were
`author-capability`, `verify`, `run-code-on-examples`, `read-repository-into-circuits`,
`run-application-on-examples` and `propose-repository-change`. A catalogue fixture match cannot
stand in for the [scene checks](#live-acceptance-by-design-scene).

In the shared client, file selection holds Send until hashing finishes. Submission checks the
digest again and uses the same bytes for both commands. The screen walk changes the selected
file on disk before Send and checks that no request is admitted, the warning appears and the draft
survives. This passed in desktop and in light and dark browser windows at 390 and 1360 pixels.
Frontend preparation and 332 local tests passed. These checks use the checkout.

The revised desktop submitted the unchanged design file `triage-ticket.mjs`. Attachment
`eb298af6-d2fb-8cee-adf4-3fee6f7982d7` retained bytes whose SHA-256 matched the original file.
Reading `1d40ebdd-22ad-944c-ffc4-88c5602e4f05` returned that digest on both the attachment
and the program, 14 constructs and no example observation. Hosted release `1e92cd3` opened
[the resulting conversation](https://sidefx-web-staging.azurewebsites.net/circuit/agent?conversation=ab47f39b-dcb4-4bbc-94a9-bce5d7bf986f).
That read verifies cross-client access. The new upload guard was exercised from the checkout.

Generation 48 is the follow-up to 47 at `41af74ee`. Publication
`0e1c8893-00b9-42e9-0a8e-016a651e4a5b` and activation `d3ea30db-2f58-3640-e6da-9da70ad8ef83`
selected `sha256:1376b6332cf333f4875d094b7b52943ee7bb7566aedccc1d21b6e0132fc360c6`.
All 66 observations matched the active manifest's fixtures.
This carries forward the intervening circuit reads and revises search, claim detail and the Claims
listing. The separately published 47 at `d6a38d73` was left inactive.

* Search opened the exact selected C# parser digest, rejected empty text, returned an empty array
  for a miss and kept overlapping pages in order. Neither the dividend nor the support ticket query
  found a candidate. Both still need a suitable declared operation.
* The Claims listing agreed with the detail history in both scopes. The hosted browser and desktop
  each opened the retained claim from its row and expanded the second finding.
* The design's [lease question](https://sidefx-web-staging.azurewebsites.net/circuit/agent?conversation=382b156a-0612-48c5-b9b0-40b27db45811)
  reproduced the incomplete answer in run `a142578f-13e1-9a8c-f6ae-5ec0b0b0786c`. The objective reached
  iteration 31, ended on `list-capabilities` and reported `CONTINUATION_REQUIRED` and
  `NOT_FULFILLED`. The message occurrence keeps the disposition but supplies no continuation
  state to the next message. The next invocation starts from its text. Repeating the same request
  cannot demonstrate resume. Check selection, retained progress and the final cited answer together.
* The estate objective itself does retain a checkpoint. Run `bb42964f-e22e-6e00-d258-99938b5e8c87`
  returned `continuation.resumeInput`. Using that input in `7e027bd6-062f-134d-796b-f75ed496077d`
  advanced the same objective from 32 to 64 turns. Both records committed. The second segment
  paged the catalogue 25 times, requested argument evidence six times and retained another
  continuation. It made no further capability call and still reported `NOT_FULFILLED`.
  The resumed history preserves actions and call inputs but omits earlier control explanations.
  Keep the original run for inspection. Bind the continuation to the authenticated conversation
  owner and turn in identity evidence before letting the conversation command resume it.
  The direct check does not exercise the conversation's Stop or Resume controls.

To repeat the read checks as the recording principal, run the following from the checkout. The
command exits nonzero for open checks. When another generation is active, use its activation run.

```powershell
node docs/coding-agent/verify-catalogue.mjs `
  --activation 5e0c3c1b-04d2-d89b-b00c-8293a0fc0d5a `
  --project 1d7b39e8-2d1d-07ff-6089-b8947369382a `
  --conversation 382b156a-0612-48c5-b9b0-40b27db45811 `
  --objective bb42964f-e22e-6e00-d258-99938b5e8c87 `
  --resumed 7e027bd6-062f-134d-796b-f75ed496077d `
  --pin 0cfeffdc-60c1-4eab-8d2d-1162870bfe53 `
  --program bc558b69-7ec9-47f7-8047-cf4745951c05 `
  --program 62773b51-9062-4835-b803-543a03009b78 `
  --program 1d40ebdd-22ad-944c-ffc4-88c5602e4f05 `
  --claim a93ece49-3aa0-2f05-260a-5c99e0577923
```

The desktop API catalogue published generation 46 in `a9f8afcf-f68e-5d02-048b-44443549f996`.
Activation `b57e50fe-8a46-9e2c-f38c-2eef8a1b794f` selected
`sha256:4faaff892a58a4ff414bbe3437008d47d3abecc954bb78416fa72c92c35905b9`.
All 66 declared fixtures matched. Another candidate has the same generation number. Compare digests.

* Both design searches opened the returned digest, but neither result answered the question.
  The dividend query matched engineering change history on “history”. The ticket query matched
  a corpus classifier on “classify”. Invalid text was refused and overlapping pages agreed.
  A no-match search returned null. The revised SQL returns an empty array on a miss, includes
  capability intent, outcome and experience, and requires a majority of search terms unless the
  identifier matches exactly. Ranking produces candidates. Suitability requires inspection.
* The browser created [a project](projects/README.md) in run `1d7b39e8-2d1d-07ff-6089-b8947369382a`.
  A new conversation started in it, moved out in the browser and moved back on desktop.
  Each change was visible in a fresh list.
* Desktop attached the design's `triage-ticket.mjs` in run `4fa60559-fc9d-383c-3af3-237e3dba2cd0`.
  Run `bc558b69-7ec9-47f7-8047-cf4745951c05` identified `triageTicket`. The hosted browser opened
  [the reading](https://sidefx-web-staging.azurewebsites.net/circuit/agent?conversation=667c1b6c-1ce1-48cb-b1f6-d3b293194b73)
  under the same project. It reported an unresolved dependency and no execution on examples.
* The browser attached `earnings_quality.py` in `b4b8d80d-33fe-ad68-7d7b-23531461ac9d`.
  Run `62773b51-9062-4835-b803-543a03009b78` kept [the Python reading](https://sidefx-web-staging.azurewebsites.net/circuit/agent?conversation=7e2b75e7-d761-47b3-a9b4-83dfd55ba0e8)
  with entry `earnings_quality`. Both readings returned 14 constructs and a null example observation.
  The clients still send file bytes to the reader after attachment. Digest-only retrieval must bind
  the authenticated owner before resolving the retained attachment.
* Project membership succeeded independently of the answer. Asked which capability reads a declaration
  by digest, turn `5ea7a228-8320-7c33-174a-a6d792b779a9` ended `NOT_FULFILLED`. The objective searched
  estate capabilities. The matching command, `read-declaration`, lives in the API catalogue.
  Turn selection needs that catalogue's published operations and evidence of which operation answered.
* [Claim](../run-analysis/claims/README.md) `a93ece49-3aa0-2f05-260a-5c99e0577923` records the publication.
  Its read returned both findings in order after the second write.
* The pin in conversation `3caa0f85-f6c5-4a0d-97a9-e381086a7440` opened its exact revision.
* The estate selected the same C# parser graph as successful run `ddaaf30d-109e-4b6c-ac5b-b1b5b0cfb192`.
  With the invoice design source, run `cf8a1a13-9e77-ecc8-0454-31f2275ba47f` failed in the parse
  step with `CELL_EXECUTION_FAILED` and no JSON tokens. The API already wraps the input by contract.
  Estate inventory run `e4023f31-f497-9f66-09f0-3f4ccfaf0622` located the parser dependency.
  Its declaration `sha256:32cc78ad3de033e5803660831e5bc09e9f3ab0d3daef78c4a16983b17bafa830`
  starts a Node child process and reads packages from disk. That conflicts with the current
  [dependency rule](../sla/product-contract.md#architecture-components-and-vocabulary).
  The repair belongs in the declared realization. Admit the parser and grammar by digest, load them
  in memory and prove the invoice reading against the revised mapping. Do not install anything in a run.

Run [the read checks](verify-catalogue.mjs) with the [CLI signed in](../sla/product-contract.md#calling-a-capability-needs-no-endpoint). Pass the current
activation run with `--activation`, a pinned conversation with `--pin`, a project and its conversation
with `--project` and `--conversation`, a source reading run with `--program` and a claim with `--claim`. Missing commands keep the exit
status nonzero. Generation 46 serves 12 of the 18 named coding commands. Authoring, verification,
file and application examples, repository reading and change proposals remain open. Checkpoint,
queue and repository holding behavior also need operational evidence. Earlier counts below are historical.

## Live acceptance by design scene

All thirteen scenes replay locally. The following checks distinguish those screen replays from
observations on staging. A kept request, a matching identifier or a rendered screen alone cannot
close a scene.

| Scene | Staging evidence and remaining check |
| --- | --- |
| Question | The lease question ended unfulfilled. Verify a finished answer, its source, interpretation and cited evidence. |
| Pickup | The exact pinned revision opened. Verify pointer changes, binding values and observations on the requested languages. |
| Correction | Verify a steer changes the active turn and both selections remain inspectable. |
| Blocked | Both clients opened a retained claim with two findings. Verify the agent produces the blocked line and links the correct claim. |
| Dividend | Verify relevant declarations, authoring, the repair run and its selected Maintenance part. |
| Node | The ticket reading crossed from desktop to browser. Resolve its dependency and compare real example outcomes. |
| Python | The earnings reading identified its entry. Verify decimal behavior and example outcomes. |
| C# | The selected parser failed on the invoice file. Restore parsing through the declared dependency, then verify derivation and examples. |
| Java | Verify the parser, mappings, dependencies and example outcomes for the stock file. |
| Repository | Verify archive reading, shared members, pinned group revisions and isolated application examples. |
| Project | Creation, opening membership, removal and restoration were observed. Verify reuse of the attached repository and group in a new conversation. |
| Reuse | Verify import and member selection, replacement parity and the proposal on an authorized repository. No external changes were made. |
| Resilience | Direct estate continuation advanced the retained turn sequence. Verify interruption and continuation through the conversation, queue delivery, withdrawal and reconnection without duplicate work. |

## After the repairs, 2026-12-10

**All 13 design replays pass with details open and closed. Live acceptance remains open.**
The original 238 steps, actions and expected facts are unchanged. The earlier review below records the
failures before these repairs. Its command count predates the addition of the declaration read.

| Previously failing case | What the clients now do |
| --- | --- |
| Question | Open the answer's cited source, interpretation and recorded evidence. |
| Correction | Open revision history and compare the earlier selection with the corrected one. |
| Pickup | Inspect the changed pointer, open a customer value and follow its binding to the recorded source. |
| Dividend | Inspect the repair and open Maintenance at the named run and capability. A supplied part selects it. |
| Blocked | Inspect each finding, open the claim in Run Analysis at the run that made it, and return with the draft and disclosures intact. |

The clients check each observation against the line's identity, revision and digest. They render typed
facts and relations, including comparisons, code, preview values and the decision circuit. Only the two
known destination routes can be constructed. Their shell trails accept a canonical conversation return
address. A refused Maintenance run read leaves the reason and the return link usable. Run Analysis reads
the kept claim by ID, displays findings and cited rows, and reports a missing command or mismatched run.

**Evidence boundary.** The retained design now supplies 118 observations across 19 run outputs and the
separate claim read. These are test data. The conversion (`design/inspections.mjs`, retired on 2026-12-11) extracted the design's
observations into typed values. No design markup or simulation ships. [The replay](../../live-circuit/circuit/agent/scenes.test.mjs)
checks the original facts. While away it counts the suspended thread without its composer, as the design
does. [The screen walk](design/screens.mjs) clicks the real links and checks the return in the mounted pages.
The dividend design has no retained Maintenance timeline for that run. The walk exercises an explicit
refusal and return there. Selection of an actual authoring part still needs a producer-supplied part and run.

**Live handoff.** The [producer request](../request-coding-agent-backends-2026-12-08.md#inspection-and-claim-reads)
specifies the proposed projections. A staging list and one conversation both answered 200 during the review.
That conversation carried no inspection reference. A catalogue entry alone cannot prove that a turn, checkpoint, source
conversion, project move or repository proposal works. Verify those paths against published outputs and
the person's authorized actions before accepting them. The inspection walks admitted no runs.

**Catalogue evidence, generation 44.** The active digest was
`sha256:96f3e7892f8ac756485af18277d0d848e44e1bedc203e2624c3d9c827e5de040`.
Activation run `25ee9e76-5fb2-c3fa-0a05-f63d863d8602` matched all 61 declared fixtures. None matched
the 14 examples for the 12 shared behaviors under the current mappings. These are outstanding checks.
The command gaps below were unchanged. Consumers shows each result, links the receipt run in Explorer
and opens the related declarations. When a scene uses shorthand, bind its exact command input and
expected answer in the consumer fixture before relying on the match.

**Catalogue search maintenance.** In API catalogue → Consumers → Coding agent → search-catalogue, Make opens
the [declaration](search-catalogue/form.mjs). The [read](search-catalogue/search-catalogue.sql) ranks
selected declarations by exact identifier and matched words, returning up to 50 digests per page.
The GET accepts text, comma-separated kinds and a zero-based offset. Direct fixtures also accept
a kinds array. The mechanic family includes execution authorities. After editing the statement, refresh Consumers with
`node docs/coding-agent/search-catalogue/form.mjs --sync`. The command editor requires the actual expected answers.

**Earlier staging recheck.** Generation 42, `sha256:1104dae37688c338c1f5e1562711ceca6fa5093d34ce45055d17a3d5779ebc42`,
now lists `read-declaration`. The [publication record](../request-coding-agent-backends-2026-12-08.md)
includes successful current and earlier revision reads. Eleven of the eighteen consumer commands are listed.
The seven still missing are `author-capability`, `search-catalogue`, `verify`, `run-code-on-examples`,
`read-repository-into-circuits`, `run-application-on-examples` and `propose-repository-change`.
Run Analysis also needs `read-run-claim`. Every case relies on `agent-turns`. Check checkpoint behavior
through the declared turn commands, the identity database's retained state and witnessed stop, resume,
steer and queue results. The lack of a separate manifest entry cannot decide readiness. Consumers opens the
commands behind each behavior and checks the required examples against the active generation’s activation receipt.
An unmatched example stays open. Operational acceptance still requires the retained turn and state evidence.
Both the API host and SDA kernel remain stable. Complete the work through catalogue and estate declarations.

**Local verification.** All 314 tests across the agent, shell and parity, Maintenance, API catalogue and
Run Analysis passed. Removing only the added inspection references, inspection outputs and claim read from
the retained evidence reproduces the original document at platform `aa4a122`. The frontend image preparation
included the new modules and contracts and excluded the retained scenes.

The screen walk passed in Chromium at 1360 × 820 and 390 × 820 in both light and dark themes, and in
the checkout's Electron app. Each walk mounted a final conversation from every scene and the project
group, exercised the five repaired detail paths, opened the claim's cited rows, followed both return
links and checked draft restoration. The desktop rerun passed after allowing more time for page loads.
These walks intercept reads. They do not establish visual identity for every intermediate frame or
prove live command behavior.

## Initial scene and use case review, 2026-12-10

**Acceptance remains open.** The design at `b7a9d7ba` and the API catalogue's Consumers entry agree on
13 cases and 238 ordered steps. [The replay](../../live-circuit/circuit/agent/scenes.test.mjs) now checks
that correspondence. It uses retained design answers. It cannot establish that staging produces those answers.
All 13 stories reach their expected end with details closed. Eight also pass every step with details open.

| Case | Open replay | What still needs proof or repair |
| --- | --- | --- |
| Question | Stops at lease evidence | Open the evidence behind the answer without assigning work. |
| Dividend | Stops at the repaired step | Show the change and its earlier value, then open Maintenance at the authoring step and return. |
| Pickup | Stops at the edit pointer | Keep the earlier edit pinned during the rerun. Follow a preview value through its binding to the recorded source and retain the draft. |
| Correction | Stops at revision history | Distinguish acknowledged steering from earlier work and open that earlier revision. |
| Blocked | Stops at the first finding | Show each proposition and its evidence. Open the actual claim in Run Analysis and return. |
| Resilience | Pass | Verify stop, checkpoint, resume, withdrawal, reconnect and background progress against a working turn. |
| Node, Python, C#, Java | All four pass | Verify each declared language profile, the example results beside the circuit and the live steps. Colouring and rendering alone cannot establish those results. |
| Repository | Pass | Verify zip intake, shared repair, learned rule, nested run and application checks. |
| Project | Pass | Verify that creation, moves, source and group revision survive a fresh read on another device. |
| Reuse | Pass | Verify consent, declarations, replacement tests and the proposed pull request in the original repository. |

**Screen checks.** With conversation and output reads intercepted inside the inspection browser, Chromium
opened one final conversation per scene and the project group at 1360 × 820 dark and 390 × 820 light.
Neither width overflowed the document. The checkout's Electron desktop app also opened all 13 conversations
and the project group with the same retained reads. In both clients the pickup edit remained open and visible
and the draft survived an immediate reload. These checks cover mounting and restoration. They do not compare every pixel or
exercise real admissions. The design player, scripted examples and review controls stay outside the product.

The agent, shell, shell parity and catalogue consumer suites passed 141 of 146 tests. The five failures
were the open replays above, also present before the repairs. The additional case and step correspondence
test passed separately. No run was admitted for this review.

**Repairs in the shared page.** Navigation flushes the pending screen save. When a saved line first arrives
after a reload, the page brings it back into view. A missing repository revision no longer falls through
to the newest group. A failed program read on a project exposes its error and retry. A mismatched program
or missing group pin cannot stand in for the requested one. [The project regression test](../../live-circuit/circuit/agent/repository.test.mjs)
checks recovery without reading successful siblings again.

**Published commands.** The active staging manifest read on 2026-12-10 was generation 41,
`sha256:e6a820d10f31fed167a91ec61f16f843ae76951c946032b0704c513b3108b0be`.
It listed ten of the eleven page commands and ten of the eighteen commands across the 38 consumer needs.
The missing page command was `read-repository-into-circuits`. The other seven absent names were
`read-declaration`, `author-capability`, `search-catalogue`, `verify`, `run-code-on-examples`,
`run-application-on-examples` and `propose-repository-change`. This is a publication check only.
The [backend request](../request-coding-agent-backends-2026-12-08.md) separates commands, stores and foundations.

**Finding before the repairs.** The generic line in [app.js](../../live-circuit/circuit/agent/js/app.js)
always draws the absence of `read-declaration`. Publication alone will leave that branch unchanged.
Connect the published digest read on expansion, check the returned identity and revision, and expose
the requested relations. A declaration alone cannot supply a recorded observation, a claim's findings
or the source of a preview value. Those need the corresponding run evidence and stable references.
The retained lines carry an object ID, digest and run but lack the design's separate destination claim ID
or selected authoring part. Carry those references through the published projection, test the actual
destination and return address in both clients, and replay the five cases unchanged. Never infer a
destination from the line's prose or substitute the latest declaration.

## Where it comes from

It is built from sfx-website's coding agent design, from that repository's working tree on 2026-12-08. The design
was committed later, and adopted whole at `b7a9d7ba` on 2026-12-10 ([below](#adopted-at-b7a9d7ba-2026-12-10)), then
at `5bc7d284` on 2026-12-11 ([below](#adopted-at-5bc7d284-2026-12-11)).

*Code into a circuit* and *Code in colour* (items 5 and 6 below) were adopted on 2026-12-09 at sfx-website
`d78f9548213fc7f168d048f9ca8413d62b0fe583`, the design's working tree clean.

The design's README section "Where conversations live, and what manages them" is the owner's decision, and the page
follows it:

- Conversations live in the identity database.
- The API catalogue's capabilities manage them.
- The app keeps nothing of a conversation beyond its own screen.
- A line references its run's evidence and never copies it.

## Adopted at b7a9d7ba, 2026-12-10

The owner asked for the coding agent design at `b7a9d7ba3e3a7406e3feb33b7422f61879068d4d` to be brought into the
page. It adds projects, a repository read into a circuit group, and a codebase's functions made reusable
capabilities. The work follows the integration plan's order. This section is kept as each step lands.

**Step 1, the governing documents** (in `e3afe9d`):

- the product contract's row *The coding agent*;
- the authoring SLA's *Source into declarations*;
- `AGENTS.md`;
- [the request](../request-coding-agent-backends-2026-12-08.md#what-the-coding-agent-needs-since-2026-12-10).

**Step 2, the page's data and contracts.** Done on 2026-12-10, with every agent test passing (51).

- **The vocabulary:** `data/transform.json`, the design's, held by `contracts/transform.schema.json`.
- **The program, revision 2** (`agent-program.v2`). It holds every v1 output, and gains every member the design's
  program gained. Three members the design's engine computes are carried too:
  - each built revision's circuit digest, which a group's pins name;
  - each call's request as sent;
  - a shared circuit's run nested in the step that invokes it.

  A parity row may be one of the code's effects.
- **The new outputs:** `agent-repository.v1`, `agent-code-run.v1` and `agent-proposal.v1`. A code run's `sent` is the
  design's: method, path, the header a credential went in, and the body.
- **The conversation:**
  - the line kinds for a repository and for reuse;
  - `object.repo`, `rule`, `ran`, `proposal` and `live`;
  - a blueprint names its program only where it was read from code (the dividend's is drafted from a description).
- **The list and the stream:** the list answers the person's projects. The stream carries a `project` event, and a
  `conversation` event its project.
- **The words, colours and languages:**
  - `surface.json` gains projects, repo and reuse;
  - `look.json` gains the projects' colours;
  - `languages.json` adopts the app's YAML, XML and SQL. The JSON and specification profiles are found by what they
    say (`values`, `specification`), never by name.
- **The composer:** it takes `.zip` and, as the command that reads it always did, `.cjs`.
- **The commands:** `read-repository-into-circuits` is the eleventh.
- **The evidence:** `design/scenes.json.gz`, made from the design at `b7a9d7ba` with its own modules, and mapped to
  these contracts.
  - It holds 20 programs, 2 repository readings, 7 code runs, 1 proposal, and the 13 scenes.
  - It measures 2,605 KB as JSON and 345 KB gzipped.
  - Each run and conversation ID is minted from the revision and what it names.
  - Each scene holds:
    - its opening reads;
    - its beats, each as the person's actions on the page and the stream's events;
    - the facts the design pins after each beat;
    - its end, played with every detail closed.
  - Every document in it holds its contract, and no line's words leave a slot unfilled.
- **The guard:** `agent/guard.test.mjs` fails on any module that names a value of the evidence or the vocabulary. The
  same file holds the evidence to the vocabulary and every glyph to the console's sprite.

The needs the request had not read were read on 2026-12-10, from generation 38 and the estate database. None of them
is built.

**Step 3, the new screens.** Built on 2026-12-10, in `6c55371`, `9e625db` and `770a30c`.

- **Projects in the shell's list.** The list read answers the person's projects. The page hands them to the shell as
  the list's groups (`shell.list({ items, groups, current, said })`). The `pp-list` block draws them above the
  conversations that are in no project, the same in both apps:
  - each project folds open on its conversations, links to its page at `?project=<id>` and shows its count;
  - *New project* opens the naming form. *Create* sends `arrange-agent-conversation` with the name and the next
    colour, and the project the run made opens its page;
  - each conversation's menu moves it into a project, out of its own, or into a new one, each through
    `arrange-agent-conversation`.

  What a menu, the add or the form asks goes back to the page whole, as the list's command (`pp-list-do`). The shell
  decides nothing about it. The navigation names only the groups' glyph and address key (`list.groups`). These
  projects are not the shell's Projects place, and share no data with it.
- **A project's page** (`/circuit/agent?project=<id>`):
  - its folder and name;
  - the source it read: the zip, its files and size, the circuits read from it, and the stack;
  - the circuit group at the revision it holds;
  - its conversations, each a link.

  A message sent from the page starts a conversation kept in the project. A conversation kept in a project shows the
  project as a crumb before its title.
- **The repository's lines** (`agent/js/repo.js`):
  - the files and the entry points;
  - what each profile read by rule, and the coverage;
  - the group;
  - the checks of every circuit beside the code;
  - the rule learned.

  Each line is drawn from the reading it names (`object.repo`), read once through `/workspace/runs/{id}/output` when
  the line is opened or shown. The group's programs are read from the runs the reading names.
- **The group** (`agent/js/group.js`): every circuit the revision pins is one of Maintenance's estate chips, and each
  call between them is an arrow. It is drawn at rest, and lit as the live run reaches each chip. Nothing is faded. A
  chip opens its circuit below.
- **Reuse's lines** (`agent/js/reuse.js`):
  - the module graph;
  - each member's verdict and effects;
  - the functions replaced, as they were and as they are, with the pins file the agent added;
  - the tests run again;
  - the pull request proposed.

  A file's text is drawn as written: a JSON file of pins is its own text, never a quoted string.
- **The look:** `agent.css` restates the design's rules for each of these, value for value. The shell draws the
  groups and menus in its own tokens (`shell.css`).
- **A resumed stream** counts a status it brought as a recovered update, as it counts a line. A steer or a queued
  message keeps the count, and only a new turn starts it again.
- **Tests 2, 5 and 6:**
  - `repository.test.mjs` and `reuse.test.mjs` pass, 4 tests each.
  - `shell.test.mjs` (36) and `shell-parity.test.mjs` pass. The list's groups move no recorded cell.
  - `scenes.test.mjs` replays the 13 scenes with their details open and closed: 21 of 26 pass. Every closed play
    passes, and the project, repository, reuse, resilience and four code scenes pass at every beat.
  - Five open plays stay red until aligned, each at a relation of an object the page draws only by its declaration:
    - blocked: a claim's first fact;
    - correction: an edit's revisions;
    - dividend: a mended step's change;
    - pickup: an edit's pointer;
    - question: a lease's evidence.

    Each waits on `read-declaration` (step 5) and on the destinations (step 6).

**Step 3, walked.** The walk in an inspection browser is [recorded below](#step-3-in-an-inspection-browser-2026-12-10).
It found four defects, each fixed in `72f0da1`, `6980f4a` and `b8faae1` and walked again. Both apps' shells were
recorded again (`docs/app-parity/`).

**Next:** step 4, the Consumers view (decision 14).

1. **A place of the one shell**, *Coding agent*, at `/circuit/agent` and `/circuit/agent?conversation=<id>`, in
   both apps. Explorer stays the home.
   - The shell draws the person's conversations as the place's **list** beside the rail: its name, *New
     conversation*, each conversation (the open one lit, one whose work goes on marked) and what the page said of its
     read. A place has sections, views or a list, never two of them (`shell/contracts/navigation.schema.json`). The
     list is the `pp-list` block, drawn for the page through `shell.list()`.
   - The parity check now observes five pages: the four it did before and the coding agent. That is 161 cells an
     app, 322 in all ([the recordings](../app-parity/README.md)).
2. **The page** (`live-circuit/circuit/agent.html`, `agent.css`, `agent/`), in the design's look.
   - The design's stylesheets were copied value for value under `@scope (.ca-surface)`, with a light token set of the
     platform's own. The theme is the shell's.
   - The design's words, keys and look timings are the page's data (`agent/data/`), each held to its contract at load.
   - The design's prototype controller became the page's controller (`agent/js/page.js`). Its drawing became a pure
     projection (`agent/js/app.js`).
   - The thread, each line opening onto what it names at its pinned revision, the live line, the steers, the queue,
     the composer and Export are drawn as the design draws them.
   - The design's rail, sidebar and top bar are the shell's. The page's own toolbar keeps only the conversation's
     title and Export.
   - The design's simulation is not shipped. There are no scripted replies, scenes or example conversations, and no
     *Try an example*.
3. **The workspace adapter** (`clients/api/workspace.mjs`) passes the three reads to their routes on the API host,
   in both apps:

   | Page path | API host route |
   | --- | --- |
   | `/workspace/conversations` | `/sfx/v1/conversations` |
   | `/workspace/conversations/{id}` | `/sfx/v1/conversations/{id}` |
   | `/workspace/conversations/events?conversation&after` | `/sfx/v1/conversation-events` |

   Only a conversation's ID and the stream's cursor leave. Any other query member is dropped, and a malformed one is
   refused. The stream has a route of its own: sfx-api's catalogue refuses a route that a conversation's address
   (`/conversations/{conversationId}`) would also match. The stream reader (`observe-panel.js` `readEventStream`) now passes each event's ID, so the page can
   resume after the last one.
4. **A turn's run, in the conversation** (2026-12-09). The owner: "I should be able to view the circuit right there in
   the conversation without leaving the conversation if I want to." Under each turn's live line:
   - *The run's circuit*, a disclosure. Opened, it draws the run the turn was worked in on its circuits, in place, as
     Maintenance's In the estate draws a run (`workbench/js/run-circuits.js`, over Maintenance's own `runRead`,
     `circuitRead`, `circuitOf`, `runOf`, `resultOf` and `drawEstate`):
     - every capability the run reached is a chip holding its scenario circuit, with an arrow for each invocation,
       each lit by what the run did;
     - in Maintenance's own styles (`workbench.css`, scoped to the drawing's `.wb-surface`) and the shell's theme.
   - The run is read only when the person opens it, and once. It is a read, so it admits nothing. Once the run is
     read, every chip is drawn and says its circuit is not read yet. Each circuit then fills in as it is read, two at
     a time, as Maintenance's page reads them.
   - A turn still working is drawn from the events its run's live stream has sent: the run's kept events cannot be
     read until it ends (they answered 502 while it worked). The page keeps the events of each run it admitted while
     the run works, and draws the opened circuit from them every 2 s, and only if more arrived or another circuit was
     read (`look.circuit.live`). Each capability appears as the run reaches it. One that has returned nothing yet is
     drawn *Working: no outcome returned yet*, in blue with a dashed arrow, and never as an outcome it did not match.
     Every drawing of a run shares one cache, so each circuit is read once. Once the run answered, it is drawn again
     from every event the stream sent when the stream was followed to `run.exited`. The kept events are read only
     when the stream dropped before the exit. The drawing on screen stays until the new one comes, so the conversation
     never goes blank.
   - A read that does not finish is read once more. A run that could not be drawn says why, with *Read again*.
   - On 2026-12-09 its circuits filled too late: run `1ff23d6a`'s turn was answered at 98 s with three of its eight
     circuits filled. [Run-circuit performance](../run-circuit-performance/README.md) records why, and the plan to
     draw every chip before the turn ends.
   - Fitted to the conversation, or *Full size*, scrolling in place. That choice is kept with the screen.
   - A chip opens that circuit in Maintenance at the run (its *Maintain ↗*). *Open in Maintenance* and *Open run …
     in Explorer* leave the conversation only on the person's word.

   A read turn's run is the one its lines name.
5. **Code into a circuit** (2026-12-09). The design's README section of that name: each code file the person
   attaches (Node, Python, C#, Java) is read into constructs, its calls bound to catalogue capabilities, its working
   written as SEJ, laid out as a circuit, checked against what the code returns, and run live on the person's word.
   - The composer takes `.mjs`, `.js`, `.py`, `.cs` and `.java` beside the files it took before
     (`surface.json` `composer.accept`).
   - A message that starts a turn with a code file is sent as `read-code-into-circuit`, with the file's bytes, after
     the file is kept (platform `53b6040`). The command is active in catalogue generation 29, which asks the model
     once more when its first answer holds no reading. A code file was read into a circuit and drawn in both apps on
     2026-12-09. Long model answers still fail in ask-model's normalize step, even when asked again
     ([where it stands](../request-coding-agent-backends-2026-12-08.md#where-the-code-commands-stand-2026-12-09)).
   - The reading is held to the authoring SLA's
     [Source into declarations](../sla/authoring-sla.md#source-into-declarations) invariants. The file's language
     derives its structure:
     - imports become `DEPENDENCY` declarations;
     - calls become program instructions;
     - parameters and the return become contracts;
     - guards become rules.

     The model answers only what the source leaves open. Today the model writes the whole reading, which is open
     debt `AUT-DEBT-CODE-READING-001`. Its repair is estate and catalogue work: parse, observe and resolve in the
     file's language, then a narrowed model question. The page's part is SRC-06. It draws each element as derived
     or inferred once the program carries that, through a revision of `agent-program.v1`.
   - A line about the program names, in `object.program`, the run whose output is the program. The page reads that
     output once, through `/workspace/runs/{id}/output`, when such a line is opened or shown. It holds the output to
     `agent/contracts/program.schema.json` (`agent-program.v1`). One that departs, or cannot be read, says why, with
     *Read again*.
   - Each line opens as the design opens it:
     - **the file**, numbered in its own language, the lines read marked, with a warning when the file changed
       since the code last ran;
     - **each construct** with the part of the circuit it becomes, drawn selected;
     - **each call** with the capability bound and the candidates weighed;
     - **each SEJ step** beside the lines it came from, an edit as its before and after;
     - **the blueprint**: the feature in Gherkin, the scenarios, providers and experience;
     - **the circuit**, laid out and drawn by Maintenance's engine (`workbench/js/layout.js`, `draw.js`,
       `lights.js`), each provider's emblem the console's art for its ID, as Maintenance resolves it;
     - **the code and the circuit on every example**, a difference said with its rows;
     - **the live run**, each step lit as the turn says it lands: the step at work white, the steps done green,
       then the outcome and the capability's own message. The strip says *Running now: … · 2 of 4 steps done*, then
       *Last run: …*.
   - A program's circuit is never faded. It is drawn with `lit: false`, and `agent.css` keeps a selection's other
     parts at full strength. The owner: "the circuits should not be dimmed out".
   - Maintenance's engine loads only when a program is first read (`agent/js/program.js`, `page.js` `readProgram`).
6. **Code in colour** (2026-12-09). Every block of code or JSON the page shows is drawn with the app's editor lexer and
   palette. No language is named in words.
   - `agent/js/source-syntax.js` is the app's editor lexer, adopted value for value.
   - `agent/data/languages.json` holds the profiles under the app's profile contract: Java and Gherkin from the app's
     learning-source policy; JSON, JavaScript, Python, C# and sej-decisions as the design drafted them.
   - `agent/js/syntax.js` draws:
     - a file numbered, with indentation guides and hanging wraps;
     - a value as a block or inline;
     - a reply's fenced blocks in the language whose fences name them. An unnamed fence that parses as JSON is JSON;
       an unknown fence stays words.
   - The palette is the app's `wb-ls-syn-*`, copied from `workbench-learning.css` into `agent.css`, in both themes.

## Adopted at 5bc7d284, 2026-12-11

The owner asked for the coding agent plan of 2026-12-11 to be brought into the page. The plan names the design at
`9ddfbb27`; the page takes it at `5bc7d2841eaa3d2026a621f1d37f04477c186165`, which only finishes removing the pull
request from it. What remains after [the adoption at b7a9d7ba](#adopted-at-b7a9d7ba-2026-12-10) is the design's change
`b7a9d7ba..5bc7d284` and the plan's decisions 15 to 24: the page draws every circuit, strip, spec, reveal, fixture run,
finding and repair with the one SEJ engine (`live-circuit/circuit/sej/`), the repair agent's dock is on the page, and
no panel is frozen. This section is kept as each step lands.

**Step 1, the governing documents** (2026-12-11):

- the product contract's row *The coding agent*: the change is written into the repository the code came from; every
  capability begins from its feature spec; the engine draws every level; the dock and the panels; secrets and
  fixtures; and the acceptance of `spec.test.mjs` and `repairs.test.mjs`;
- `AGENTS.md`'s coding agent bullet, in the plan's words;
- the authoring SLA's *Source into declarations* already said what the plan asks, from the adoption at `b7a9d7ba`;
- the [coding agent skill](../implementation-skills/coding-agent/README.md) and
  [the request](../request-coding-agent-backends-2026-12-08.md#what-the-coding-agent-needs-since-2026-12-11).

**Step 2, the page's data and contracts.**

- `transform.json` gains `builds`: the object kinds whose landing builds or updates a circuit.
- `surface.json` gains the words of the engine's levels the page names: `program.reveal`, `program.sej.preview` and
  `input`, `repo.group.sej`, `spec`, `split`, `repair.mend` and `fixture`. The strip, fixture and reveal words are
  Maintenance's (`surface.panels`), and the dock's are its `agent.repair`. `reuse.proposal.branch` is gone with the
  pull request.
- `look.json` gains `spec.indent`, `agent.chips` and `panels` (the conversation, `.wb-thread`, sized by `--thread-w`).
  `look.schema.json` holds `panels` through a copy of `sej/contracts/panels.schema.json` in its `$defs`.
- `inspection.schema.json` admits a fact that is a spec, a source's fixtures, or a strip of two sources.
- `js/operators.js` is the design's operators, registered with the engine's evaluator on import. `js/repairs.js` is
  the page's side of the dock. Both are in the agent's entry in `web-assets.mjs`.
- **The evidence:** `design/scenes.json.gz`, moved from the copy made at `b7a9d7ba` to the design at `5bc7d284`:
  - each value the earlier mapping took from the design taken again, each revision of a program with its SEJ
    source, and the digests the design now computes in place of the old;
  - the proposal: the change written into the repository, with no branch;
  - the design's 14 scenes (281 beats), each with its SEJ world, each beat's SEJ edits (36 beats carry them), the
    facts it pins, and its end played closed; the `repair` scene starts from the Node conversation's history;
  - the design's 20 feature files, one per program;
  - the inspections rebuilt, a spec, fixtures or strip the design's engine draws kept as the sources it draws from.
  It holds 20 programs, 2 repository readings, 7 code runs, 1 proposal and 19 inspection outputs, and measures
  3,930 KB as JSON and 193 KB gzipped. It was made with scripts kept outside the repository, from the b7a9d7ba copy
  and the design's own data. `design/inspections.mjs` did not reproduce the SEJ facts: they were read from a copy of
  the design that marks what its engine draws. It was retired on 2026-12-11, because it read an sfx-website checkout
  and nothing in sfx-platform reads sfx-website.

**Step 3, the new screens** (2026-12-11, in the working tree):

- **The engine comes in** with the first program read (`page.js` `loadEngine`): the engine's data (`J`) beside
  Maintenance's drawing and words (`program.js` `engineOf`). Until it has, a level says it is reading.
- **SEJ by revision:** a `sej` line with a base revision draws the engine's strip of the source at the base against
  the line's. A repository's group draws each circuit's SEJ run on its example.
- **The spec:** the code, the built circuit and a group's opened chip draw the spec level: its outline, the feature
  file in colour, and its findings.
- **The reveal:** every part of a drawn circuit is a button. It opens the engine's linked reveal of the part's piece
  of the spec beside the SEJ it holds, each expression run on the program's example.
- **The fixtures:** a parity's fixtures run through the engine in a world of every program read, each run through
  the kernel the source's profile selects, drawn with its kernel and each call's resolution, under the words that its
  values are synthetic.
- **The findings:** the engine's, over the source's own fixture runs. While a program an approval line would declare
  has a block-level finding, the approval is drawn with it and not offered.
- **The dock:** the shell's panel `agent`, opened by *Agent* in the shell's bar. The page draws the engine's dock into
  it. Each repair the agent opened and the person has not approved draws the engine's strip beneath it. An approval
  on a program not yet declared is sent once, as the person's own message, to its conversation.
- **The panels:** the conversation resizes by its edge (`resizable`, key `ca-panels`). The page's keys do nothing
  while a handle has focus.
- **Inspections:** a spec, fixtures or strip fact is drawn by the engine, as a line's level is.

**Tests**, run on 2026-12-11. The agent suite has 147 tests: 143 pass and 4 stay red for one cause (below).

- `spec.test.mjs` (12, new) holds every spec, reveal, fixture run, kernel resolution, finding and strip the scenes
  open to the engine's. Every program at every revision gives 172 fixture runs and 125 calls. At each last revision
  every run holds. Two runs at revision 1 end elsewhere than their scenario says: `run-executed`'s *A row with no
  list of capabilities* is caught refused, and `stock-reorder`'s *Decaf beans, 1 kg* ends at `REORDER`. Each is
  raised as `scenario-ends-elsewhere`, and revision 2 clears it, as the design says.
- `repairs.test.mjs` (8, new; 2 red) holds every repair, proof, strip, rule and pattern the dock draws to the engine's,
  every approval to `proveRepair`, and an approval's message to the person's own.
- `scenes.test.mjs` (43; 2 red) also holds each beat's SEJ edits: every beat that carries edits lands a line whose
  kind builds, the engine applies them, every source holds the SEJ source contract, and each program ends at its
  last revision's SEJ.
- `agent.test.mjs` (29) holds the look's panels to the engine's contract, each drawn on the page and sized by its
  variable. `inspection.test.mjs` (6) draws every SEJ fact with the engine in.
- `program.test.mjs` 12, `guard.test.mjs` 18, `syntax.test.mjs` 10, `repository.test.mjs` 5, `reuse.test.mjs` 4.
- `shell.test.mjs` and `shell-parity.test.mjs` pass (42). The shell did not change. `deploy/frontend/*.test.mjs`
  passes (20).

**The red tests.** The `repair` scene's `rp-auto:scenario-unproved` beat finds no pattern card: the scene's open and
closed plays in `scenes.test.mjs`, and in `repairs.test.mjs` the pattern approved across the estate and the dock
closed at the end. The design's dock reads its own 22 sources, every program and both checks. The page's dock reads
what the page has read, which in this conversation is the ticket router alone. Once the person approves its two
repairs, nothing of `scenario-unproved` is left. They stay red until a published read gives the dock the estate's
sources with their specs (see the needs below).

**Departures from the design at 5bc7d284, and from the plan:**

- **The design's revision.** Taken at `5bc7d284`, not the plan's `9ddfbb27`: it only finishes removing the pull
  request.
- **Decision 8's sandbox and decision 13's manifest.** `AGENTS.md` governs: the API host, the kernel and their images
  are never changed, and a foundation is verified through the declarations that provide it, never a manifest entry.
  Where code runs is the catalogue capability `run-in-sandbox` (`api-catalogue/data/sej/run-in-sandbox.json`), and no
  host or image work is asked for.
- **What builds a circuit.** The plan asks that every beat in which a `builds` line lands carries edits. In the
  evidence 11 beats land one without edits, because the design's generator writes edits only where a landing changes
  the source. The test holds the converse, with every edit applied and every source held to its contract.
- **The dock's world.** The design's world is its own bundle and circuit maintenance's kept provider specs. The
  page's is every program it has read. So the estate holds what this page read, and `provider-spec-missing` stands
  on a provider no published read gives a spec for.
- **A declared capability in the dock.** No program the page reads is a declared capability, and decision 16's
  source of a declared capability through `read-declaration` is not built. So the dock admits no
  `author-capability`.
- **The reveal's result.** The engine's `declaration.js` has `configurationOf` and `selectsOf` but no `returnOf`,
  so the result's reveal says its expression is not available yet.
- **Kernels.** `sej/data/kernels.json` keeps no profiles, so every fixture run resolves through the first kernel it
  keeps, every call through the generic capability invocation. The design profiles its four code programs.
- **The scene player** (`player`, `expressions` panels) ships nowhere, and is not adopted.
- **An approval's message** is drawn when the stream or the read holds it, as the dock's word; the composer stays as
  it was.

**What is left to make it live.** From the API catalogue's Consumers view (decision 13, recorded in
[the request](../request-coding-agent-backends-2026-12-08.md#what-the-coding-agent-needs-since-2026-12-11)):

- a read that gives the dock the person's sources, or the estate's, each with its feature spec: the dock across the
  estate, and the two red tests;
- the kept provider specs, as a published read.

In the engine, `live-circuit/circuit/sej/`, asked of its owner: the kernels' provider profiles in `data/kernels.json`,
and `returnOf` in `js/declaration.js`. On the page: a declared capability opened read through `read-declaration`
(served) into the dock's world, so an approval on it admits `author-capability`.

## What the page reads, and what it admits

- **Opening, switching, reloading** read only:
  - `list-agent-conversations`;
  - `read-agent-conversation` for the addressed conversation;
  - `follow-agent-conversations`.

  Every answer is held to the page's contract for it. One that departs is drawn as a refusal, never drawn in part.
- **Only the person's word admits a run.** Each run goes through `POST /sfx/v1/runs`, with its request whole and
  `namespaceId: sidefx:capabilities`:
  - Send and Queue admit `send-agent-message`, preceded by `keep-agent-attachment` when a file is attached;
  - an approval admits `send-agent-message` too;
  - Stop admits `stop-agent-turn` and Resume admits `resume-agent-turn`;
  - taking back a queued message admits `withdraw-agent-message`.

  The page mints each message's ID. A run whose occurrence the catalogue refused (`status: REFUSED`) is drawn as
  that command's refusal, with the rule it broke (`detail`, else `code`), and a message comes back to the composer
  (`app.js` `sentOf`).
- **A message that starts a turn is drawn at once** as the person's turn, as the design's Send starts one. SideFX
  works on it with the clock counting from Send:
  - *Sending…* until the run is admitted;
  - then *Working*, with the run it is worked in, which opens in Explorer;
  - once the run answered, *Reading the conversation…*, the clock stopped at the answer.

  The turn is the person's own words and the run's ID, nothing more. It is drawn until the conversation's read holds
  a turn for that message, and then once, as the read answered it. A message not sent leaves no turn and comes back
  to the composer. A steer or a queued follow-up has no turn of its own, so it waits under the composer while it is
  sent (`app.js` `step`, `askedOf`, `clockOf`).
- **Followed live.** `follow-agent-conversations` answers server-sent events through
  `/workspace/conversations/events`. Each answer carries everything the person's commands kept after the stream's
  cursor, then `live` with the ID to resume after. It names its reconnection time and closes. The page follows it
  again after that time, from the last ID, and the chip stays *Live* (`page.js` `follow`; `observe-panel.js`
  `readEventStream`, its `retry`). Only a stream that fails, or closes without naming its time, has dropped: the chip
  then reads *Reconnecting*. While the stream is live, nothing is read again after a command, because the stream says
  what changed (`app.js` `rereadOf`). Without it, the list and the open conversation are read again once a command is
  done. A file kept changes no conversation, so nothing is read again for it.
- **The screen, per device.** Which lines are open, the anchor, whether it follows the latest and the draft are
  kept in `localStorage` under `sfx.agent.screen.<id>`, so leaving for Explorer and coming back lands where it was.
  Nothing else of a conversation is kept.

## The nine commands, and what is drawn as absent

Generation 24 on staging supplied eight of the nine commands (sfx-api
`features/coding-agent-conversations.feature`):

- `list-agent-conversations`, `read-agent-conversation`;
- `send-agent-message`, `keep-agent-attachment`;
- `arrange-agent-conversation`, `stop-agent-turn`, `resume-agent-turn`, `withdraw-agent-message`.

The API catalogue page published the ninth command, `follow-agent-conversations`, and activated
**27@05480c78** on staging on 2026-12-09. Publication run `f367e953-16e2-b121-c9d1-1a28a859dc5e`
preserved generation 26 and added one document and one route. Activation run
`1c1f1b3f-aaed-19d0-3345-19f1ce668a5c` moved the pointer. The catalogue now has 43 documents and 32 routes.

[The statement and catalogue form](follow-agent-conversations/) are the source. Running
`node docs/coding-agent/follow-agent-conversations/form.mjs` prints the form fields.
The form compresses the fixed SQL as UTF-16LE gzip. SQL Server decompresses it and binds
`@input` separately through `sys.sp_executesql`. The route takes the principal from the authenticated
caller. No caller value becomes statement text. The API host serves the returned event stream
through its existing text response support.

The activation receipt contained ten fixture results and no failures. The active read matched the
form, all previous manifest entries and all previous routes. A replay of an existing conversation
returned 18 events that passed the stream contract. Resuming from the last ID returned only
`live`. An invalid cursor returned HTTP 400. The staging browser and the shared page through the
desktop transport both showed *Live* and resumed after the last ID with an eight-second retry.
These checks sent no messages.

Earlier attempts with the longer statement timed out, including three from the installed desktop
app. Staging returned `502 KERNEL_DELIVERY_FAILED` after the 198 s bound. Its log recorded
`KERNEL_TIMEOUT` for `serve-http-request`. The probes below describe those earlier attempts.

- **What a publication carries.** Every command's whole document. The publisher computes each digest from the
  document it is given, so a publication cannot name an unchanged document by its digest. Generation 26's 42 documents
  make a request of 390,237 bytes. With the uncompressed command it was 403,007 bytes, even with the statement declared without its
  comments and spare white space (`form.mjs`, checked on staging to answer the same).
- **Where the host stops.** These requests were sent under a subject no capability has, so each was refused before any
  run was registered:

  | Request | Bytes | Answer |
  | --- | ---: | --- |
  | generation 26's 42 documents | 390,237 | 422 in 4.8 s |
  | the same, padded with one flat string | 400,100 | 422 in 3.9 s |
  | the 43 documents with this command | 403,007 | 502 after 199 s |
  | generation 26's 42 documents, padded | 406,100 | 502 after 199 s |
  | this command's document alone, padded | 406,100 | 422 in 4.6 s |
  | one flat string, or 200 KB of escaped quotes | 100,140 and 400,140 | 422 in 2 to 4 s |

- **What the host does meanwhile.** The request kernel is asleep and uses no CPU while it hangs. So it waits rather
  than works, and on nothing the host relays: the log names no crossing. The host is unchanged since 2026-12-06
  (pod `sfx-api-65fcd5b7d4-sndgf`, image `sha256:072aceb0…`). The publisher itself answers: its `read` operation was
  admitted in 2 s and answered in 28 s.

Compressing just this declaration brought the complete publication to 399,094 bytes. Larger
catalogues can still encounter the admission timeout. The [backend request](../request-coding-agent-backends-2026-12-08.md)
remains open for that issue. The observed sizes depend on the request contents.

- **What it reads.** The person's own kept occurrences in the identity database, through the declared
  `sql-database-reader`, as the conversation's read does. It is a read and admits nothing.
- **What it answers.** `text/event-stream`. For the open conversation (`?conversation=<id>`), each turn kept since the
  cursor arrives as `turn`, as the read draws it, and each of its lines as `line`. Each conversation an occurrence
  changed arrives as `conversation`, titled as the list titles it. Then comes `live`.
- **Its IDs.** An event's ID is `<microseconds since 2026-01-01 UTC at which its occurrence was kept>.<run>.<n>`.
  `live`'s ID trails the present by 5 s, so an occurrence written after the instant it names is still sent. One sent
  twice changes nothing.
- **Its reconnection time.** 2 s while one of the person's turns works, else 8 s. An unreadable request answers
  `400 AGENT_CONVERSATION_STREAM_INVALID`.
- **What it cannot carry.** A turn from another device appears when its run answers, not while it works. The
  identity database keeps no run's request until the run is kept. A turn sent from this page is drawn at once and
  followed on its own run.

A page opened while the route was absent needs one reload after activation. Once connected,
the page follows the server's retry interval and resumes from the last event ID.
On 2026-12-09 the owner had read the earlier words, *Not followed* with a red dot, and said the status did not make
sense. The chip has four states:

- *Live* (green);
- *Reconnecting* (red, the only failure);
- *Connecting…* while the page first asks;
- *Live updates not available yet*.

Stop, Resume, a steer and a queued message are kept as the person's word but have nothing yet to act on.

A pursuit that fails is kept with its message. Its turn ends on a finish that says why, for example *Not done: the
objective pursuit failed: Lock request time out period exceeded.* The run that showed it, `a432d65c` ("Hello"), was
kept on generation 22, before that finish, and still reads *No capability answered nothing*.

Before it was published, each command's absence was said in the page's words, with the command's name and what
follows. A command that is withdrawn from the catalogue is drawn the same way again:

- The list: *Not available yet: list-agent-conversations is not published in the API capability catalogue. Your
  conversations are listed once it is.*
- An addressed conversation: the same for `read-agent-conversation`.
- The stream: the composer's chip reads *Live updates not available yet*, and the page does not ask again.
- Send: the same for `send-agent-message` (or `keep-agent-attachment` first, with a file). The message comes back
  to the composer.
- A line's declaration at its revision: the same for `read-declaration`.

Rename, pin, archive and move to a project (`arrange-agent-conversation`) are not drawn. The design's sidebar does
not draw them yet.

## Tests

- `workbench/run-circuits.test.mjs`, over the retained run 321bffd5: a run that ended drawn whole; a run that still works
  drawn from its events cut where a stream could stop, nothing until it reached a capability, then each it reached in
  order; an execution that returned nothing yet drawn working; one cache across drawings, each circuit read once.
- `agent/agent.test.mjs`, 26 tests. They cover:
  - the list's projects, each holding its conversations, a conversation's menu moving it into one or out of its own,
    and a project named and made by its run, then opened;
  - a project's page drawn from the list's answer: its name, its source read once from the reading it holds, its
    conversations each a link, and the crumb a conversation kept in it wears;
  - a zip sent from a project's page: kept first, then read into circuits by its name and digest, never its bytes,
    the conversation kept in the project;
  - the stream reader handing on each event with its ID and the reconnection time a stream names before it closes,
    each event holding the stream's contract, the page resuming after `live`;
  - a turn's run opening onto its circuits: read only when opened and once, drawn as each circuit is read, a chip
    sending the conversation no command, fitted or full size, a run not drawn said with its code and read again on
    the person's word, and an asked turn's run read again once it answered;
  - every document holding its contract;
  - the nine commands;
  - the files both apps serve;
  - the adapter's routes and refusals;
  - an occurrence the catalogue refused, drawn as that command's refusal (`sentOf`), and what is read again after a
    command (`rereadOf`);
  - a message sent drawn at once as the person's turn: *Sending…*, *Working* with its run, *Reading the
    conversation…* with the clock stopped, then once as the read holds it; a new conversation's, a message not sent,
    and a steer that has no turn of its own; the chip saying why the stream is absent;
  - every projection held to the view contract: a new conversation, each absence, the list, the stream (once, in
    order, a turn keeping its lines, the queue, the list following), a dropped and resumed stream, Send with a file,
    steer and queue, stop and resume, a line opening onto its object and run, the keys, and Export.

  The conversations in these tests are built from the conversation contract inside the test. The page ships none.
- `shell.test.mjs`: the agent page draws the shell and its list, with no bar, side panel or theme of its own. Every
  place is served at its address in the web app. The list block holds its contract with its groups, menus and naming
  form.
- `shell-parity.test.mjs`: both recordings, 198 cells each.
- `agent/repository.test.mjs`, 4 tests, over the repository and reuse scenes:
  - each reading holding its contract, every repository line naming a kept reading;
  - each output read once, only when a line about it is opened or shown;
  - every repository line opened three levels down, with nothing undefined and every block in a declared language;
  - each group drawing one chip per program its revision pins and one arrow per call between them, nothing faded.
- `agent/reuse.test.mjs`, 4 tests, over the reuse scene:
  - each proposal holding its contract, a line of every reuse kind, each naming a kept reading and proposal;
  - nothing read with every line closed, each output read once as a line about it is opened;
  - every reuse line opened three levels down, with nothing undefined and every block in a declared language;
  - a change drawn per function replaced, and the pins file drawn as written.
- `agent/scenes.test.mjs`, 26 tests: each of the design's 13 scenes replayed on the page's own `step` and `apply`,
  with its details open and with them closed, its outputs answered from the kept evidence and each read once. After
  every beat it holds the facts the design pins: turns, entries, open lines, the live line, latest, queued, the draft,
  the link, away, working and the revisions. A screen that says *undefined* or *NaN* outside a code block fails.
- `agent/syntax.test.mjs`, 7 tests:
  - the seven profiles, adopted at one revision, no two sharing an extension or a fence, every grammar compiling;
  - each language's tokens giving back its text exactly;
  - a file numbered with its read lines marked, and a span on its own;
  - every role coloured by the palette in both themes;
  - JSON as a block and inline;
  - a reply's fences, and a fenced block in a say line.
- `agent/program.test.mjs`, 10 tests, over the design's four code scenes:
  - each program and conversation holding its contract, every program line naming its program's run;
  - a program read once, only when a line about it is opened or shown, and a read that failed said with its code;
  - every program line opened three levels down, with nothing undefined and every block in a declared language;
  - the file numbered in its own language, the lines read marked;
  - the built circuit as Maintenance's engine draws it, and each emblem the console's art, or the kind's glyph;
  - the live circuit lit step by step, never faded, the strip saying how far, then the outcome and its message;
  - a selected part marked and every other part at full strength;
  - the composer's files, and the modules both apps serve.

The evidence the tests read is `design/scenes.json.gz`, at `5bc7d284` since 2026-12-11 (see
[Adopted at 5bc7d284](#adopted-at-5bc7d284-2026-12-11)). It replaced `design/code-scenes.json.gz`, the four code
scenes at `d78f9548`, on 2026-12-10. `spec.test.mjs` and `repairs.test.mjs`, and what `scenes.test.mjs` holds of each
beat's SEJ, are recorded there. It is test-only evidence: the tests read it, and an inspection browser may answer from it. The
page ships none of it.

Five of the scenes' open plays stay red until `read-declaration` and the destinations are built (see
[Adopted at b7a9d7ba](#adopted-at-b7a9d7ba-2026-12-10), step 3).

## Verification

### Authoring: the estate's store and author-capability, 2026-12-10

Both were made from the API catalogue's Consumers view (platform `b3e4af1`, `b95b0e5`).

- **`store-declaration`**, the estate's one persistence contract. Make opened
  [store-declaration.sql](store-declaration/store-declaration.sql) in the SQL view, and Execute ran it on staging's estate
  (run `9f920133`). It created `model.declaration_document` and `model.store_declaration`, and its read-back found both,
  executable by the reader's principal. The procedure answers STORED, UNCHANGED or STALE_DIGEST. Each generation keeps
  its place, so a declaration that returns to an earlier document is stored again, and the check and the store are one
  unit. No grant is made to another principal.
- **`author-capability`** ([form.mjs](author-capability/form.mjs)), a run-only command (`POST /runs`) in six steps:
  - compile: the declaration read for its id, intent, what it is given, what it answers, and one platform port or
    steps in the catalogue's step form;
  - compose: a `sidefx-capability-authority.v1` document with its contracts, scenario, operations and bindings;
  - digest: sha256 over the document's canonical JSON, minted in SEJ;
  - complete: a declaration that misses anything answers INCOMPLETE with what it misses, before anything is stored;
  - store: [store.sql](author-capability/store.sql) through `sql-database-reader`, then read back by its digest;
  - answer: AUTHORED, UNCHANGED or STALE_DIGEST, with the digest and the one it follows.

  Nothing in it calls an estate writer. Its two fixtures are the design's, and each declaration names only an id, so
  each is refused by value as INCOMPLETE: activation stores nothing. The design's replay still shows them ending AUTHORED.

Before publishing:
- the chain ran in the SDA Python evaluator, with its store answered by the same SQL in a throwaway LocalDB database;
- the steps were those in the captured publish request, byte for byte;
- it covered INCOMPLETE, AUTHORED, UNCHANGED, STALE_DIGEST and AUTHORED-after-a-change;
- the Node evaluator minted the same digest for the writer (`sha256:9556e15a…`).

Live, from the desktop app built from this checkout:
- `author-capability` was published and activated as 51@c49b43e5 (runs `81926c4b`, `81c71dd9`), with both fixtures
  passing.
- Author it on `sql-database-writer` (run `0c3b0ea7`) stored the declaration, then was refused
  AUTHORED_READBACK_DIFFERS. The kernel's invocation answers `{executionTarget, disposition, result}` only, so the
  answer step compared the stored text against nothing. The local check had built the step's input as everything
  before plus the result; it now builds the kernel's envelope, and refuses a changed text.
- The answer step now holds the stored text to the digest it was stored under. It was revised from the page as
  53@710cc5c8 (runs `fde4a3d2`, `af977138`).
- Author it again (run `5a68e763`) answered UNCHANGED at `sha256:9556e15a…`, the digest the local evaluators mint. The
  page drew the declaration as stored by the estate.

Still open: the writer stays drawn open, since the estate's catalogue does not list a stored declaration and the
runtime kernel cannot load it ([the request](../request-coding-agent-backends-2026-12-08.md)).

### Pinned lines open onto their declarations, 2026-12-10

This ran on catalogue generation 44@96f3e789, which serves `read-declaration` (generation 42) and `send-agent-message`
with its pin steps (generation 44). Each app sent "What's MSFT market price today?" once. Each turn's line `call-0`
named `resolve-equity-market-price-evidence-v2` at revision 3, with digest `sha256:5b1685a8…`. Opening that line, then
opening *The declaration at r3*, sent `GET /workspace/declarations/{digest}` once. The read drew:

- *r3 of 3*;
- *Selected now: Yes*;
- the revision before it, `sha256:19fb27b6…`;
- *1,441 bytes*;
- the declaration in colour.

Opening admitted no run.

| App | Run | The declaration's read | Page errors |
| --- | --- | --- | --- |
| Web, sidefx-web-staging, release `bde841f` | `043b1c26` | 200, 1.9 s after opening | None |
| Desktop, from this checkout | `1f487388` | 200, 3.7 s after opening; drawn at 4.2 s | None |

Before this, each read was checked directly on the API host and held to `agent-declaration.v1`. Revision 2 of the
same capability (`sha256:19fb27b6…`) answers *not selected now* and names the revision it follows. A digest the
estate doesn't hold answers 404 `DECLARATION_NOT_FOUND`, and a malformed digest goes no further than the adapter.

### A first message, deployed, 2026-12-10

The fix for a first message's conversation (`72f0da1`) was verified live, with the saved `sfx login` session against
api-staging. In each app, a new conversation sent *What's MSFT market price today?* once.

| App | The turn | Answered | Then, at once |
| --- | --- | --- | --- |
| Web, sidefx-web-staging release `f68c9ae` | conversation `6d908a17-…`, run `be1b709e`, `observedPrice 457.89`, *FULFILLED*, *Worked for 72s* | 77 s after Send | the conversation read, the stream followed again for it, its address, and the turn drawn; no reload, no page error |
| Desktop 0.2.3 from this checkout at `1c5146d` | conversation `3beda018-…`, run `2006dfa4`, `observedPrice 457.89`, *FULFILLED*, *Worked for 63s* | 71 s after Send | the same |

The status bar said *Live* in both, and the conversation stood first in the list, current.

### Step 3, in an inspection browser, 2026-12-10

No backend command makes a project, reads a repository or replaces code yet: the commands and the project store
are step 5. So step 3's screens were walked with the kept scenes (`design/scenes.json.gz`). Chrome was driven by
Playwright against this checkout's page files at 1440 px in dark and light, and at 390 px. The walk began at `6980f4a`;
`b8faae1` (a project's page scrolled to its top each time it is shown) and `22027dc` (comments) landed while it ran.

An inspection server answered every request on the inspection machine only:
- the session, the list, each conversation and the stream, from the scenes;
- each run's output, from the scenes' programs, readings, code runs and proposals;
- an arrangement and a first message, as the design's simulation answers them.

It refused every other admission. Nothing reached the workspace.

| What | Seen, in dark and light |
| --- | --- |
| Projects in the list | A conversation moved into *Warehouse service* from its menu and out again, the count 1, 2, 1. A move opens nothing, and a project folded shut stays so until it is unfolded. In a project, the menu says *This conversation is here* and offers *Remove from Warehouse service*. *New project* gives the keyboard to its naming field, and *Create* opens the made project's page |
| A first message | Typed and sent from *Warehouse service*'s page: the address became the conversation it started, which was read and drawn with its turn *Working*, once |
| A project's page | Opened at its top: its folder and name, *warehouse-service.zip* (20 files, 13.1 KB, read into 4 circuits) and its stack, the group at r2 (89 of 89 constructs read by rule), its conversations as links, and *New conversation in Warehouse service…* |
| The repository's lines | Each of the ten lines opened three levels down, 236 disclosures and relations in all: the files and entry points, the coverage, both groups, the checks of every circuit, the rule learned and the scheduled run |
| The group | At rest, each circuit one of Maintenance's chips and each call an arrow, r1's three circuits that differ from the code red; a chip opens its circuit below. Lit live by the repository scene's events: admitted; nested, *place-order* at work and *price-order-line* called by *price*, *PRICED*; finished, *Ended · PLACED*. Nothing faded |
| Reuse's lines | Each of the five lines opened three levels down, 92 in all: the module graph, a tick per function; the members' verdicts; 12 functions in 5 files as they were and as they are, with the pins in `capabilities.json`; the tests run again; the pull request |
| 390 px | The list as the strip, a row's menu, a move, a project's page, the group with a circuit opened, and the reuse graph. The page never scrolls sideways; a wide circuit scrolls inside its own frame |
| Every screen | No page error, no *undefined*, *NaN* or *[object* outside code, and every path served. The status bar says *Live* |

The walk found four defects. Each is fixed and was walked again:

- **A first message's conversation was never read.** Since `6c55371`, the page's drawing puts the open conversation
  at its address. The answer to a first message then found the conversation already there and skipped reading and
  following it. The page stayed on *Reading the conversation…* until a reload. The same walk against `1fcd17f`'s
  modules showed it: no read was asked. It is live on sidefx-web-staging release `770a30c`. Since `72f0da1`, the
  page opens the conversation the answer opened, by the screen's state.
- **A row moved from a new conversation's page opened that conversation.** An arrangement's answer names the
  conversation it moved, and the page took it for a conversation a first message started. Since `72f0da1`, a move
  opens nothing, as the design's does. A project folded shut stays so, its count one more.
- **The status bar said *Not followed on this page*.** Since `72f0da1`, the shell's live channel on this page is
  the conversation's stream, in the chip's words: *Live*, *Reconnecting*, *Connecting…* or *Live updates not
  available yet*.
- **A project's page opened at its end**, as a transcript follows its latest, so its folder, name and source were
  above the view. Since `6980f4a` and `b8faae1`, it opens at its top each time it is shown, as the design's page does.

### Followed live from another device, 2026-12-09

On catalogue generation 27, with the saved `sfx login` session against api-staging, conversation `c877a902-…`.
Each time, a desktop app held the conversation open and the web app on sidefx-web-staging sent *What's MSFT market
price today?* into it. The desktop drew the new turn from the stream, without a reload.

| Desktop holding the conversation | The turn | Web answered | Desktop drew it | Its stream |
| --- | --- | --- | --- | --- |
| From this checkout (`ebbd2c2`) | run `13565d26`, `observedPrice 465.07`, *FULFILLED*, *Worked for 75s* | 79 s after Send | 0.3 s later, with its four lines | 15 reads, all 200, 3.5 to 15 s apart |
| Installed, built from a clean export of `ebbd2c2` | run `09be6e34`, `observedPrice 465.8`, *FULFILLED*, *Worked for 70s* | 74 s after Send | 4.3 s later, with its four lines | 13 reads, all 200, 4 to 16 s apart |

In both desktops, the chip read *Live* the whole time, and the conversation moved to the top of the list from its
`conversation` event. While the web app's turn worked, the desktop drew nothing new: a turn from another device
arrives when its run answers.

### Code into a circuit, in an inspection browser, 2026-12-09

No backend command produces a program yet, so these screens were inspected with the four code scenes. Chrome was
driven by Playwright against this checkout's page files. Every read was answered inside the inspection browser only:
the conversation, the list, the run's output, and 404 for the stream. Every other request was refused, so nothing
was admitted.

| What | Seen, in each of Node, Python, C# and Java |
| --- | --- |
| The file | numbered and coloured in its own language (`javascript`, `python`, `csharp`, `java`), the lines read marked, hanging wraps at 390 px |
| The circuit | Maintenance's drawing at its revision; emblems from the console's art (`sk-node-platform`, `ask-model`, `http-exchange`); `sql-database-reader`, which has no art, drawn with its glyph |
| Midway | each turn cut after its 1st, 2nd and 3rd live line: the step at work white, the steps done green, the rest at full strength (no `is-dim` anywhere), the strip *Running now: 0b7072c2 · 2 of 4 steps done* (Python) |
| Ended | every step green, the outcome lit (*STRONG*, *FEE_DUE*, *REORDER*, *PAGE_ON_CALL*), *Last run: STRONG · 4 of 4 steps ran*, and the capability's message (*MCD's earnings arrive as cash*) |
| A difference | *Ran both on 10 examples · 1 differs* (C#): the rows that differ, red, then the SEJ edit as its before and after |
| Themes and width | dark and light at 1280 px, dark at 390 px: no sideways scroll, each token's colour from the palette in each theme |
| Page errors | none; the only failed request was the stream's 404 |

The first pass found each provider's emblem drawn as an empty image (`/circuit/console/`): a program names an
emblem by ID and SHA-256, and Maintenance's drawing needs its art. The page now resolves it as Maintenance's
`circuitOf` does.

### Code into a circuit, deployed, 2026-12-09

Platform `d0131d0`, signed in with the saved `sfx login` session against api-staging. The checks were reads only:
every request other than a GET was refused inside the browser, and none was made. The person's list and a real
conversation were read from the API host. One code scene was answered inside the browser only, to see the deployed
modules draw a program.

| What | Web | Desktop |
| --- | --- | --- |
| Where | sidefx-web-staging, `/healthz` release `d0131d00…` | desktop 0.2.3 built from a clean export of `d0131d0`, installed per machine at `C:\Program Files\SideFX` |
| Served | `agent/js/program.js`, `syntax.js`, `source-syntax.js`, `data/languages.json`, both new contracts, Maintenance's `layout.js`, `draw.js`, `lights.js`, the console's registry and emblem art: 200 each | the same files under `resources/platform` |
| The person's conversations | the list and `80dda524-…` read, 200 | the list in 7.7 s, a conversation read, 200 |
| The composer | + offers *Code (Node, Python, C#, Java), text, Markdown, JSON or a feature file*, taking `.mjs,.js,.py,.cs,.java,.json,.md,.txt,.feature` | the same page |
| A code scene | Python: the file coloured (`python`), the built and live circuits drawn, no part faded, *Last run: STRONG · 4 of 4 steps ran* and *MCD's earnings arrive as cash* | C#: the file coloured (`csharp`), both circuits, no part faded, the emblems `sk-node-platform` and `http-exchange` from the console's art, *Last run: FEE_DUE · 4 of 4 steps ran* |
| Page errors | none; the only failed read was the stream's 404 | the same |

No program has been read from a real turn yet: no published command produces one
([the request](../request-coding-agent-backends-2026-12-08.md#code-into-a-circuit-asked-2026-12-09)).

### A turn's run on its circuits, in the conversation, 2026-12-09

Desktop 0.2.3 from this checkout, signed in with the saved `sfx login` session against api-staging.

| What | Seen |
| --- | --- |
| A done turn | conversation `56522543-…`, run `ce8ea59b`. Opened, *Reading run ce8ea59b and the circuits it reached…*; 4 s later the drawing: *Run ce8ea59b · 12 executions of 8 capabilities*, every chip *not read yet*, *Reading 8 more of its circuits…*. All eight circuits were drawn 82 s after opening: `request-capability-from-objective-v3`, `ask-system-one`, `http-exchange`, `ask-model`, `resolve-equity-market-price-evidence-v2`, `skip-provider-exchange`, `apply-declared-change` and `read-dsl-authoring-fingerprint` |
| A turn while it works | *What's MSFT market price today?* sent, run `0e4a5361`, conversation `d38526c3-…`. Opened 2 s after Send, the run's events read answered 502 `HOSTED_SERVICE_UNAVAILABLE`: the app's server could not finish the read. Once the run answered (*Worked for 77s*), it was read again and drawn whole, the eight circuits filling in over 90 s |
| Full size | the drawing at its own size, scrolling in place in the conversation |
| The theme | the drawing takes the shell's (light) |
| Typing | 19 keys in 0.8 to 1.2 s with the drawing open |

The time goes to the API host's reads. A circuit's `details` read answered in 7 to 38 s on 2026-12-09, and
Maintenance reads the same. The 502 above is why a read that does not finish is now read once more.

### A message drawn at once, 2026-12-09

Before this change, a message sent showed only *Sending…* under the composer for the whole turn. In the installed
desktop app that was 75 s on an empty screen (run `a2ce806e`). Made with the saved `sfx login` session against
api-staging, on catalogue generation 26, by sending *What's MSFT market price today?* on a new conversation.

| Seconds after Send | Desktop 0.2.3 from this checkout |
| --- | --- |
| 1 | the person's message, and SideFX *Sending… 1s* |
| 2.3 | `POST /workspace/runs` 202, run `ce8ea59b-3541-808a-5825-977922954af4`; *Working 3s*, *Open run ce8ea59b in Explorer* |
| 54 | the run's event stream ends at its exit |
| 61 | its output read (7.4 s): the page moves to conversation `56522543-b3e1-4e9e-9b34-5676e84abe0f`; *Reading the conversation… 61s* |
| 64 | the conversation read (2.6 s): the turn drawn once, as the read holds it, with its four lines, *Checked: The objective is FULFILLED, by OUTCOME_CONTRACT* and *Worked for 52s* (`observedPrice 476.88`) |

`/conversation-events` answered 404, so the chip read *Not followed*. The only page error was that 404.

### With the catalogue's commands, 2026-12-09

Made with the saved `sfx login` session against api-staging, on catalogue generation 24.

| What | Web | Desktop |
| --- | --- | --- |
| Where | sidefx-web-staging release `e9a591e` | desktop 0.2.3 from this checkout at `e9a591e` |
| Sent | *What's MSFT market price today?* typed in the composer and sent with Enter: `POST /workspace/runs` 202, run `d1fdb5e1-4701-d394-0990-1f5433209fae`, `send-agent-message` | nothing: reads only |
| The turn | kept in 49.6 s as conversation `c877a902-e26c-4107-81d1-f9be393cd771`; the page read the run's output, moved to the conversation's address and read the list and the conversation again | the same conversation at its address |
| Drawn | the list (three conversations, newest first) and the turn's four lines: *Called resolve-equity-market-price-evidence-v2*, its reason, the result as its members (`observedPrice 476.88`, `symbol MSFT`, …) and *Done*, with *Checked: The objective is FULFILLED, by OUTCOME_CONTRACT* and *Worked for 50s* | the same |
| Reads | `GET /workspace/conversations` 200 and `/conversations/c877a902-…` 200, each held to the page's contract with no departure; `/conversations/events` 404, so the chip reads *Live updates not available yet* | the same |
| Window title | *What's MSFT market price today? · Coding agent · SideFX* | the same |
| Page errors | only the stream's 404 | none |

Each read answered in 1.3 to 1.9 s. The earlier conversation, `da5569fd-…` (run `9e212413`, generation 22), reads
back too. Its result line is JSON, because it was kept before the turn said a result as its members, and a kept
occurrence does not change.

Not yet done: the owner's own use of the page in both apps, and the stream (above).

### Before the commands were published, 2026-12-08

Made with the saved `sfx login` session, against api-staging. Reads only: the checks refused every request other
than a GET.

| What | Web | Desktop |
| --- | --- | --- |
| Where | sidefx-web-staging release `8a81d3d`, and before it this checkout's web image at `3e3e79a` on its own gateway | desktop 0.2.3 from this checkout at `3e3e79a` |
| `/circuit/agent` | the shell, the rail's *Coding agent* current, the list saying `list-agent-conversations` is not available yet, *What are you working on?*, the chip *Live updates not available yet* | the same |
| Reads made | `GET /workspace/conversations` and `/events`, each answered 404 | the same |
| Window title | *New conversation · Coding agent · SideFX* | the same |
| Page errors | none | none |
| Parity | 161 of 161 cells hold, on staging and on the local gateway | 161 of 161 cells hold |

The page's look with a conversation was inspected in the web app. The three reads were answered inside the
inspection browser only, from a conversation built to the contract. This covered:

- both themes;
- a line opened onto its object, revision, digest and run, with *Latest* offered;
- the queue, a steer waiting, and the live line of a working turn;
- 390 px wide.

Nothing was admitted.

## Scene coverage and the runtime kernel, 2026-12-12

At sfx-website `5172b181`, the coding agent's decision 25 stands the runtime kernel over every provider in every circuit the page
draws: the program's circuit and each group's chips, under the rule `sej/js/kernels.js` keeps (`943eeb2`).

The replay writes its beats to the plan's coverage ledger under `SFX_COVERAGE=coding-agent`, with each act's control as the page
drew it. A test holds each kept beat's targets to the hooks the [plan's map](../coverage/coding-agent.json) names. The gate at `2ba0162` reads
`coding-agent: 258/281 beats held, 0/69 screens captured`.
- The repair scene stops at `rp-auto:scenario-unproved`.
- 21 beats press an example, an attachment, the way back or the list. The replay answers these without a drawn control.

The rest is in [Maintenance's record](../maintenance/README.md#scene-and-screen-coverage-and-the-runtime-kernel-on-every-page-2026-12-12).
