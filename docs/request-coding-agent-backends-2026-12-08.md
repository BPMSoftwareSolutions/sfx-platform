# Request: the coding agent's conversations

Dated record, 2026-12-08. The original addressee and references to a backend team below are historical.
The [product contract](sla/product-contract.md#architecture-components-and-vocabulary) governs delivery.
Make these changes through the API catalogue page, including the estate declarations and identity records
they require. The API host and SDA kernel remain stable. Until a command is published, the page draws its
absence and says why.

The coding agent (`/circuit/agent`) is built from the sfx-website design `coding-agent`, from its working tree on
2026-12-08 ([the integration](coding-agent/README.md)). It runs in the browser and the desktop app. The design's
README, "Where conversations live, and what manages them", is the source of what is asked here. The owner decided:

- Conversations live in the identity database, kept with the person who has them.
- The API capability catalogue's commands manage them. A command that only reads answers by its route. A command
  that changes something is admitted through `POST /sfx/v1/runs`.
- The app keeps nothing of a conversation. Each device keeps only its own screen: which lines are open, the scroll
  anchor and the draft.
- A line references its run's evidence and never copies it.

What exists today does not shape this request. The owner, 2026-12-08: "don't make decisions based on what
limitations you see today or based on what you see today. It is up to the back end team. It is up to the back end
to support the front end. So there are no limits on what we can do."

## Staging update, 2026-12-10

See the [activation and operational checks](coding-agent/README.md#staging-evidence-2026-12-10).
Generation 46 added catalogue search and Run Analysis claim recording, findings and detail reads.
Project creation and membership use retained identity records. The earlier table proposals below
are historical. Repository holdings, source conversion and turn control have separate acceptance checks.

## Status, 2026-12-09

The owner chose that the platform session build this in sfx-api. Generation 24 supplied eight of the nine commands on
api-staging, and a message sent from the page on sidefx-web-staging was worked and read back
in both apps: run `d1fdb5e1-4701-d394-0990-1f5433209fae`, conversation `c877a902-e26c-4107-81d1-f9be393cd771`. sfx-api
`features/coding-agent-conversations.feature` cites each scenario's runs; [the integration](coding-agent/README.md)
records what both apps drew.

The catalogue page published and activated `follow-agent-conversations` in generation `27@05480c78`.
All nine commands are now served on staging. The stream uses `GET /sfx/v1/conversation-events`
to avoid overlapping `/conversations/{conversationId}`. It reads the identity database, returns
server-sent events and closes after naming its reconnection time. The existing host supports
this response. See [the publication and verification record](coding-agent/README.md#the-nine-commands-and-what-is-drawn-as-absent).

Still open:

- **Larger catalogue publications can time out during admission.** This is asked of sfx-api. Publishing
  `follow-agent-conversations` from the installed desktop app failed three times on 2026-12-09, around 13:55, 14:03
  and 14:16 UTC. Each `POST /sfx/v1/runs` of `publish-host-capabilities` answered `502 KERNEL_DELIVERY_FAILED` after
  198 s, and the host's log says `serve-http-request {"code": "KERNEL_TIMEOUT"}`. No run was registered.
  - **Size and contents both matter.** A publication carries every command's whole document. The
    same bodies, sent under a subject no capability has, are refused `CAPABILITY_NOT_DECLARED` in 4 to 5 s up to
    400,100 bytes, and hang until the bound at 403,007 bytes and above. Generation 26's documents alone are 390,237
    bytes. Padding them with one flat string to 406,100 bytes hangs; one small document padded the same way does not.
    The integration's table has every probe.
  - **While it hangs, the request kernel is asleep and uses no CPU.** So it waits on something rather than computing,
    and on nothing the host relays: the log names no crossing.
  - **What remains.** Compressing the fixed stream statement brought the publication to 399,094 bytes,
    which succeeded. Future additions can cross the same boundary. Admission still needs to handle
    growing catalogues reliably.

- A turn's checkpoints for a steer, Stop and Resume, and its lines while it works. A turn is worked inside its
  message's run, which answers all its lines at once. Since 2026-12-09 the page draws the person's message at once,
  with SideFX working on it in that run, until the conversation's read holds the turn
  ([the integration](coding-agent/README.md#a-message-drawn-at-once-2026-12-09)).

The sections below are the request as it was made.

## What the page does today

Read on 2026-12-08 against api-staging, every read answers `404 OPERATION_NOT_DECLARED`:

- `GET /sfx/v1/conversations`
- `GET /sfx/v1/conversations/{conversationId}`
- `GET /sfx/v1/conversations/events`

None of the six run commands has been admitted. Each is admitted only on the person's word, and no one has sent a
message yet.

What the page shows until each command is published:

| Command | Until it is published |
| --- | --- |
| `list-agent-conversations` | The shell's list says it is not available yet, and that the person's conversations are listed once it is. |
| `read-agent-conversation` | An addressed conversation (`?conversation=<id>`) says it is not available yet, and is drawn once it is. |
| `follow-agent-conversations` | The composer's chip reads *Live updates not available yet*. The page does not ask again. |
| `send-agent-message` | Send says it is not available yet. Nothing was sent, and the message comes back to the composer. |
| `keep-agent-attachment` | The same, before the message: the file was not kept, and nothing was sent. |
| `withdraw-agent-message`, `stop-agent-turn`, `resume-agent-turn` | Offered only on a conversation the read answered, so not reached today. |
| `arrange-agent-conversation` | Not drawn yet: the design's sidebar does not draw rename, pin, archive or move to a project. |

## What is asked

1. **The nine catalogue commands**, as the design names them, each published with its fixtures and activated when
   they pass:

   | Command | Called | What the screen gets |
   | --- | --- | --- |
   | `list-agent-conversations` | `GET /conversations` | Every one of the person's conversations: title, project, pin, archive, and whether its work goes on |
   | `read-agent-conversation` | `GET /conversations/{conversationId}` | One conversation whole, as the screen draws it |
   | `follow-agent-conversations` | `GET /conversations/events` | One live stream: every occurrence of the open conversation, and each change to the person's others |
   | `send-agent-message` | `POST /runs` | A new turn (and a new conversation, for the first message), a steer, or a queued follow-up |
   | `withdraw-agent-message` | `POST /runs` | A queued message taken back before it starts |
   | `stop-agent-turn` | `POST /runs` | The working turn stopped at its next checkpoint |
   | `resume-agent-turn` | `POST /runs` | The stopped turn carried on from where it stopped |
   | `arrange-agent-conversation` | `POST /runs` | Rename, pin, archive or restore, and move to a project |
   | `keep-agent-attachment` | `POST /runs` | A file kept once as the person's, named by its SHA-256 |

2. **Their contracts, authored from the design's view data.** The catalogue authors what each command sends and
   answers. The page restates the design's view data as the documents it expects, in
   `live-circuit/circuit/agent/contracts/`:
   - `conversation.schema.json`: one conversation, its turns, each line with the object it pins (kind, identity,
     revision, digest) and the run it rests on, each finish, the steers and the queue;
   - `list.schema.json`: the person's conversations;
   - `stream.schema.json`: the stream's events.

   These are the page's reading of the design, not a contract it imposes. Once the catalogue publishes its own, the
   page is aligned to them.

3. **The stream resumes after the last ID the screen had.** Each event carries a stable ID. The page sends
   `?after=<id>`, and `?conversation=<id>` for the open conversation. A resumed
   stream sends nothing twice, and then sends a `live` event once it has caught up. The page counts what came back
   until `live`.

4. **What a run command answers.** The page sends each request whole, at the input's root, with
   `namespaceId: sidefx:capabilities`. It mints each message's ID so that a retried click never sends twice. It
   expects `send-agent-message` to answer the `conversationId` in its output, so the first message's page can move
   to the new conversation's address. Every other change arrives on the stream.

5. **A file's bytes.** `keep-agent-attachment` receives the file's name, size, media type and SHA-256, and its
   content as base64. The message then names the file by its digest. If the catalogue prefers another way to carry
   the bytes, the page follows it.

6. **`read-declaration`**, which is already asked of the circuit maintenance design. A line opens onto the object it
   names at its pinned revision, read by digest. Until it is published, the relation says it is not available yet.

7. **The rest of the turn**, which the design asks of the backend team:
   - OV3 working the way the turn shows: taking a steer or a stop at its next checkpoint, resuming from one, saying
     what it does as it goes, and working when nobody watches;
   - each line pinning the object it names;
   - conversations kept in the identity database for every device.

   Realize these behaviors in the declared commands and the records they use.

## How a refusal is told from an absence

The page counts these codes as "not published": `OPERATION_NOT_DECLARED` (observed on 2026-12-08 for the three
reads), `CAPABILITY_NOT_FOUND`, `LIVE_CIRCUIT_CAPABILITY_NOT_FOUND` and `CAPABILITY_NOT_DECLARED` (observed on
2026-12-09 for `read-code-into-circuit`, a run command) (`live-circuit/circuit/agent/data/commands.json`). Any other code is drawn as the command's refusal, with the code.
If the catalogue answers an unpublished command with another code, the page needs only that code added to the list.

## Code into a circuit, asked 2026-12-09

Since platform `d0131d0` the page draws the design's *Code into a circuit*
([the integration](coding-agent/README.md#what-was-built), item 5). It draws a program only from the catalogue's
answers, and no command produces one yet. A person who attaches a code file today gets the turn the objective pursuit
works, and no program lines. What is asked here are the design's needs of the same names (its README, *The needs*).

1. **`read-code-into-circuit`** (Catalogue, `POST /runs`). Given a file the person kept (`keep-agent-attachment`, by
   digest) in a conversation, the command answers:
   - the file read into constructs: each one's lines, what it says, and the part of the circuit it becomes, with its
     pointer in the SEJ;
   - each call the code makes outside itself, weighed against the catalogue's capabilities, the closest bound as its
     step's provider;
   - each step that works a value out, written as SEJ;
   - the blueprint, as circuit maintenance's specification;
   - the circuit at each revision, with the edits that laid it out.

   The files are Node (`.mjs`, `.js`), Python (`.py`), C# (`.cs`) and Java (`.java`).
2. **`run-code-on-examples`** (Catalogue, `POST /runs`).
   - The code run in its own language, sandboxed, on each example, each outside call answered by the example's given
     answer. It is kept under the file's digest: the runtime, and each example's return or raise.
   - Beside it, the circuit at each revision run on the same examples, member by member against the code.
   - The runtime kernel's conformant languages are Node, Python and C#. The design also names Java; where Java runs is
     the backend's choice.
3. **A run told as it goes** (OV3). On the person's word, the circuit is run live. Each step is said as it lands,
   from the run's own events: one `live` line per step, naming it, then one without a step when the run ends.
4. **What the page reads.**
   - Every line about a program is a line of the turn, with an object whose `kind` is `code`, `construct`, `call`,
     `sej`, `blueprint`, `built`, `parity` or `live`. Its `program` names the run whose output is the program. A line
     may also name the `construct`, `step`, `example`, `revision` and `base` it is about
     (`live-circuit/circuit/agent/contracts/conversation.schema.json`).
   - The page reads that run's output through `GET /sfx/v1/runs/{runId}/output`, once, when such a line is opened or
     shown.
   - The output is `agent-program.v1` (`live-circuit/circuit/agent/contracts/program.schema.json`): the page's
     reading of the design's program contract. Once the catalogue publishes its own, the page is aligned to it.
   - An output that cannot be read, or departs from the contract, is drawn as the reason, with *Read again*.
5. **Worked examples of the shape.** `docs/coding-agent/design/scenes.json.gz` holds the design's 13 scenes at
   `b7a9d7ba`: every program, repository reading, code run and proposal, and each conversation, all held to the
   page's contracts. It replaced the four code scenes at `d78f9548` on 2026-12-10. They are the design's
   simulations: evidence of the shape the page reads, never of a result.

### Where the code commands stand, 2026-12-09

**`read-code-into-circuit` is published and works in both apps.** It is a catalog document in sfx-api `9e17fa6`
(`catalog/agent/read-code-into-circuit`, `features/coding-agent-code.feature`, `tools/agent_code.py`). The host's
code does not change. Platform `53b6040` sends it. It is active in catalogue generation 28 (below).

- **What starts it.** A message that starts a turn with a `.js`, `.mjs`, `.cjs`, `.py`, `.cs` or `.java` file. The
  request is `{conversationId, messageId, text, file: {name, digest, content}}`. The page keeps the file first
  (`keep-agent-attachment`), then sends its bytes in this request. Its run is a turn of the conversation, kept as the
  caller's own run: `agent-occurrence.v1` with the turn's lines and the `program` (`agent-program.v1`).
  `read-agent-conversation` folds it with the other turns, without the program. Each line about the program names
  the run in `object.program`.
- **How the file is read.**
  1. The estate database measures the bytes against the person's digest and numbers the lines.
  2. It weighs up to 27 catalogue capabilities against the code's words. `ask-model`, `http-exchange` and
     `sql-database-reader` are always weighed.
  3. `ask-model` reads the file on `deepseek/deepseek-v4-pro`. Staging's default, `deepseek/deepseek-flash`, read it
     poorly.
  4. A construct or call that breaks the program's contract is left out. A reading left without a call, a construct
     or an example is refused.
- **What the program holds, and how it was checked.** One revision: the one read. Nothing runs the code or the
  circuit. The steps' SEJ was evaluated on staging's own answers for the design's Python scene, `earnings_quality.py`
  (`sql-database-reader` run `d77624ce`, `ask-model` run `bc679e4a`):
  - 19 constructs;
  - the call bound to `read-yahoo-financial-statements` at 100%;
  - ten steps written as SEJ, and five outcomes.

  The program and the conversation held the page's contracts, and the circuit drew as Maintenance draws it.
- **How it was published.** Catalogue generation 28@39f97063 was published and activated from the desktop app's API
  catalogue on 2026-12-09 (publish run `b4226c53`, activate run `ae05f741`):
  - `read-code-into-circuit` was added with *Declare the steps*;
  - `read-agent-conversation` and `list-agent-conversations` were revised with *Revise its steps* (platform
    `a4c58f8`), so that they fold a code reading's turn.

  Each document is byte for byte as sfx-api's builder writes it, and the other 41 documents and 32 routes are as in
  27. The publication was 467,507 characters. Staging answered it once revision 13 read each envelope line to its
  LF: the hang was never a size limit.
- **Seen in both apps, 2026-12-09.** *Read this into a circuit* was sent with `earnings_quality.py` and followed to
  its finish:

  | | Run | Send to finish | What the page drew |
  | --- | --- | --- | --- |
  | Desktop from platform `a4c58f8` | `63b79616`, conversation `ff199c5c` | 90 s | 17 lines: the plan, the file read (68 lines, 20 constructs), the call bound to `read-yahoo-financial-statements` at 100%, ten SEJ steps, the blueprint (5 scenarios), the circuit (3 fields, 12 steps, 5 outcomes) and the finish. Opened, the file in Python's colours and the circuit drawn, no part faded |
  | sidefx-web-staging at `a4c58f8` | `2a764770`, conversation `db9165e2` | 74 s | the same 17 lines, the file and the circuit |
  | sidefx-web-staging, first send | `422ebce1` | 139 s | refused: *read-code-into-circuit answered MODEL_RESPONSE_UNREAD*, the message and the file given back |

  In the refused run, ask-model's provider exchange completed in 82 s, then its `ask-model.normalize` step failed
  and answered no disposition. The run's events keep no reason, and the same request was read in both later sends.
  `ask-model` is the estate's capability: why its normalize step failed is the estate's to find.
- **Asked once more, since generation 29.** At the owner's word, the command now asks the model a second time
  when its first answer holds no reading. The file goes to the estate database again, and the model is asked as
  before under the request id `read-code-<message id>-again`. A first answer that holds a reading is carried on
  through the estate database's echo, and the model isn't asked again. A second answer without a reading is
  refused, saying why, and there is no third ask. The change is in sfx-api `e22c613`, and its record is in
  `fd905aa`. It was published from the installed desktop app (0.2.3, built from platform `6db7010`) with *Revise its
  steps*, byte for byte as built: generation 29@1c555ccb (publish run `755f8651`, activate run `31f57cd9`), 492,402
  characters. The other 43 documents and 32 routes are as in 28. The runs since, with `earnings_quality.py`:

  | | Run | What happened |
  | --- | --- | --- |
  | Installed desktop | `6e48fd54`, conversation `b12599bb` | The model was asked once (exchange 30.8 s) and the reading carried through the echo. Kept: 17 lines, 68 lines read, 24 constructs, the file in Python's colours and the circuit drawn, nothing faded |
  | sidefx-web-staging | `a059cb59` | Normalize failed after a 75.4 s exchange. The file was read again and the model asked again (74.6 s), and normalize failed again. Refused *MODEL_RESPONSE_UNREAD* after 176 s, with the message and the file given back |

  The retry doesn't get past this failure. In every code reading on staging so far, the exchanges that completed in
  28–31 s were normalized (`2a764770`, `63b79616`, `6e48fd54`), and the three that took 75–82 s failed in normalize
  (`422ebce1`, and both of `a059cb59`'s). The successful readings are about 28 KB of program, with SEJ at most 10
  levels deep. The events keep no values, so what in a long answer breaks the statement is the estate's to find.

  Before generation 28, the page said *Not available yet* for this command
  (`CAPABILITY_NOT_DECLARED`, counted as not published since platform `2fb4ec7`).

**`run-code-on-examples` is not built.**

- **The code side** runs the person's uploaded code. Nothing in the catalogue runs a person's code yet. It runs
  through the catalogue capability `run-in-sandbox`, with no network (see [What the coding agent needs since
  2026-12-11](#what-the-coding-agent-needs-since-2026-12-11)).
- **The circuit side** cannot be one catalog document. SEJ has no operation that evaluates an expression it is given
  as data, so the program's circuit must first be published as its own capability. No limit holds that back now:
  the publication hang is fixed.

## What the coding agent needs since 2026-12-10

Dated section, 2026-12-10. The page adopted the coding agent design at sfx-website `b7a9d7ba`
([the record](coding-agent/README.md#adopted-at-b7a9d7ba-2026-12-10)). It now draws projects, a repository read into a
circuit group, and a codebase's functions made into reusable capabilities. It draws them only from what the commands
below answer. Each need is made exactly one way: the coding agent's consumer document,
`live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json`, holds each one's `makes` entry (how it is made,
and its fixtures), and the API catalogue's Consumers view is where each is seen and made. Every fixture is taken from
the coding agent's own examples, and every file a fixture reads is held by its sha256.

How each kind of need is made:

- **A command:** built in sfx-api's catalogue, as `read-code-into-circuit` was, then published and activated from the
  API catalogue page.
- **A foundation:** behavior shared across use cases. It is made by the declarations that realize
  what it adds: the catalogue's commands (a turn's pins are `send-agent-message`'s) or the estate's declarations. It is
  never made by changing the API host, its image or its publisher. The
  [product contract](sla/product-contract.md#architecture-components-and-vocabulary) states that rule (2026-12-10).
- **SQL:** run from the API catalogue's SQL view, batch by batch.
- **An authored capability:** written whole by `author-capability`, and stored by the estate against its digest.
- **A C#, Java or Spring Boot mapping authority:** estate work, under the authoring SLA's provider rules. C# has its
  parser already: `parse-csharp-source`, on `tree-sitter-csharp`. Java's parser is declared the same way, as a
  `DEPENDENCY` and a provider profile over `tree-sitter-java`.

### The needs, and where each stands

The needs every conversation relies on:

| Need | Made as | Stands today |
| --- | --- | --- |
| `list-conversations`, `read-conversation`, `follow-conversations` | Commands `list-agent-conversations`, `read-agent-conversation`, `follow-agent-conversations` | Served (generation 27) |
| `send-message` | Command `send-agent-message` | Served |
| `conversation-store` | SQL, identity database | Served |
| `agent-turns` | Foundation `checkpoints` (OV3's turn) | Not built |

The needs particular use cases rely on:

| Need | Made as | Stands today | Shown in |
| --- | --- | --- | --- |
| `withdraw-message`, `stop-turn`, `resume-turn` | Commands `withdraw-agent-message`, `stop-agent-turn`, `resume-agent-turn` | Served; nothing acts on them until `agent-turns` | Resilience |
| `arrange-conversation` | Command `arrange-agent-conversation` | Served; drawn as projects | Repository, project |
| `keep-attachment` | Command `keep-agent-attachment` | Served | Dividend, and every scene that attaches a file |
| `pinned-lines` | Foundation `pins`, provided by `send-agent-message`'s pin steps and by `read-declaration` | Served (generation 44); seen in both apps | Pickup |
| `destination-at` | The page | Maintenance at a run | Blocked, dividend |
| `kernel-evidence` | Command `verify` | Not built (generation 38) | Pickup |
| `read-code` | Command `read-code-into-circuit` | Served for JavaScript, TypeScript and Python. C# and Java wait on `reading-profiles` | Node, Python, C#, Java |
| `run-code` | Command `run-code-on-examples` | Not built | Node, Python, C#, Java |
| `code-decimals` | Foundation `decimals` | Not built (generation 38) | Python |
| `live-run` | Foundation `told-as-it-lands` | Not built | the four code scenes |
| `code-colour` | The page | Ten profiles | every scene |
| `read-repository` | Command `read-repository-into-circuits` | Not built | Repository, reuse |
| `run-application` | Command `run-application-on-examples` | Not built | Repository, reuse |
| `reading-profiles` | Foundation `profiles`: the mapping authorities, by revision. Node and Python declared; C#, Java and Spring Boot to declare | Partly | Repository, reuse, C#, Java |
| `nested-circuit` | Foundation `pinned-group` | Not built | Repository |
| `sql-database-writer` | Authored by `author-capability` | Stored by the estate (`sha256:9556e15a…`); not yet in the estate's catalogue, so nothing runs it | Repository |
| `conditional-step` | Foundation `when-step` | Not built | Repository |
| `steps-as-one-unit` | Foundation `step-unit` | Not built | Repository |
| `schedule-trigger` | Foundation `schedule` | Not built | Repository, project |
| `project-store` | SQL, identity database | Not built | Repository, project |
| `pure-capability` | Foundation `no-provider` | Not built | Reuse |
| `sej-text-time-order` | Foundation `text-time-order` | Not built | Reuse |
| `in-process-capability` | Foundation `in-process` | Not built | Reuse |
| `source-change` | Command `propose-repository-change` | Not built | Reuse |
| Shared: `read-declaration` | Command `read-declaration`, `GET /declarations/{digest}` | Served (generation 42) | Every line that pins a declaration: pickup, dividend, the code scenes |
| Shared: `author-capability` | Command | Served (generation 53) | Dividend, pickup, the code scenes |
| Shared: `search-catalogue` | Command | Served (in generation 53) | Dividend, pickup, the code scenes |
| Shared: `verify` | Command | Not built (generation 53) | Pickup, the code scenes |
| Shared: `store-declaration` | SQL, estate database | Served (estate database, 2026-12-10) | Dividend, the code scenes |
| Shared: `decimal-arithmetic` | Foundation `decimals` | Not built (generation 38) | Python |

The rows marked *generation 38* were read from the active generation's manifest on 2026-12-10 (catalogue digest
`sha256:4612cda8833c54c73ec5c5f9b75492a3765f79c33af1cc414b8e02d35d223363`). It declares 50 host capabilities and 32
operations:

- none of `author-capability`, `read-declaration`, `search-catalogue` and `verify` is among them;
- shared behavior needs its own observed results. The manifest alone cannot establish it.

The estate database's SQL objects were read the same day. Until `store-declaration` was made later that day, it held no
procedure that stores an authored declaration as `store-declaration` names it. Its own authoring procedures
(`model.declare_*`, `model.install_*_change`) are the estate's, and the catalogue publishes none of them as a command.
Each row is updated as its need is served.

**`read-declaration`, served in generation 42@1104dae3 (2026-12-10).** It was made from the Consumers view and
published and activated from the API catalogue page (runs `4384df94`, `147096d7`). Its statement is
[read-declaration.sql](coding-agent/read-declaration/read-declaration.sql): one estate read, nothing installed. It answers
`agent-declaration.v1` ([the contract](../live-circuit/circuit/agent/contracts/declaration.schema.json)): the
generation the digest names, never the current one in its place, with its revision among its object's revisions, the
digest it follows, whether the current model selects it, and the declaration itself. A digest the estate does not hold
answers 404 `DECLARATION_NOT_FOUND`, and one that is not `sha256:` and 64 lowercase hex answers 400
`DECLARATION_DIGEST_INVALID`. Its fixture is the pickup scene's digest, which the estate does not hold. Read live the
same day, each declaration held to the contract:

| Digest | Answer |
| --- | --- |
| `sha256:5b1685a8…` | `resolve-equity-market-price-evidence-v2`, revision 3 of 3, selected now |
| `sha256:19fb27b6…`, the generation it follows | Revision 2 of 3, not selected now |
| `sha256:4de08491…` | `read-declared-capability-document`, revision 4 of 4, selected now |
| `sha256:d96155d3…`, the fixture | 404 `DECLARATION_NOT_FOUND` |

**Pinned lines, served in generation 44@96f3e789 (2026-12-10).** `send-agent-message`'s steps were revised from the
API catalogue page as sfx-api builds them (sfx-api b5e210d, 8b78044; publish run `ce39172d`, activation run
`25ee9e76`). Once its work is done, the turn reads the estate once for every capability its lines name. That read is
`pin-turn-objects`, a statement sent through `sql-database-reader`, which installs nothing. Each line then carries the
revision and digest that the estate's current model selects. A capability the estate doesn't declare stays unpinned,
and so does every line when the read answers nothing. Neither the API host nor the runtime kernel changed. On the same
day, "What's MSFT market price today?" was sent once in each app:

| App | Run | The line | Its declaration, opened |
| --- | --- | --- | --- |
| Web, sidefx-web-staging, release `bde841f` | `043b1c26` | `call-0`: `resolve-equity-market-price-evidence-v2` at r3, `sha256:5b1685a8…` | One read, 200 in 1.9 s. It drew r3 of 3, selected now, the revision before it (`sha256:19fb27b6…`) and 1,441 bytes. No run admitted |
| Desktop, from this checkout | `1f487388` | The same line, at r3 | One read, 200 in 3.7 s. The same drawing. No run admitted |

**Authoring, served on 2026-12-10.** Both needs were made from the Consumers view (platform `b3e4af1`, `b95b0e5`).

- **`store-declaration`**, the estate's one persistence contract. Make opened
  [store-declaration.sql](coding-agent/store-declaration/store-declaration.sql) in the SQL view, and Execute ran it on
  staging's estate (run `9f920133`), creating `model.declaration_document` and `model.store_declaration`. It stores a
  finished declaration as given against the digest the catalogue expects, and answers STORED, UNCHANGED or
  STALE_DIGEST. It composes nothing and calls no estate writer, as the owner decided on 2026-12-07.
- **`author-capability`** ([form.mjs](coding-agent/author-capability/form.mjs)), a run-only command, generation
  51@c49b43e5 (runs `81926c4b`, `81c71dd9`). It compiles the declaration, composes its
  `sidefx-capability-authority.v1` document, mints its digest over canonical JSON, refuses an incomplete declaration
  by value, stores it through `store-declaration`, and reads it back by its digest. Its two fixtures are the design's,
  each declaration naming only an id, so each is refused as INCOMPLETE and activation stores nothing.
- **The first live authoring was refused.** Author it on `sql-database-writer` (run `0c3b0ea7`) stored the
  declaration, then answered AUTHORED_READBACK_DIFFERS: the kernel's invocation answers its result without what was
  sent, so the read-back compared against nothing. The answer step now holds the text the estate returned to the
  digest it was stored under. It was revised from the page as generation 53@710cc5c8 (runs `fde4a3d2`, `af977138`).
- **Author it again** (run `5a68e763`) answered UNCHANGED at `sha256:9556e15a…`. That is the digest the Python and
  Node evaluators mint for the same declaration, so all three kernel languages agree.

**What authoring does not do yet: a stored declaration is not a declared capability.**
- The estate's catalogue does not list `sql-database-writer`, so the page still draws it open.
- The runtime kernel loads a capability through the estate's declared reads (`capability-authority`,
  `capability-closure`, `scenario-resolver-map`, `mechanic-definitions`), which read the model's rows, and
  `model.declaration_document` is not among them.
- So nothing OV3 authors can run yet. That is the need the dividend and code scenes rely on next: the estate's declared
  reads must answer a stored declaration as they answer a declared one. It is made in the estate, never by changing
  the runtime kernel or the API host.

### The commands the page sends

- **`read-repository-into-circuits`** (`POST /runs`). A message that starts a turn with a zip is sent as this command,
  after `keep-agent-attachment`. Its request is `{conversationId, messageId, text, file: {name, digest}}`: it names the
  kept zip by its digest, and its bytes go nowhere but `keep-agent-attachment`. Its output is `agent-repository.v1`
  (`live-circuit/circuit/agent/contracts/repository.schema.json`): the repository (its attachment digest, its build
  file, its stack, its files once each, its test files), the file the person starts from, and each revision of its
  reading (its authorities, ways in, the members two ways in share, the call graph, each construct derived or
  inferred, the pins, and for reuse the import graph and every member weighed).
- **`read-code-into-circuit`, by digest.** In the same generation, the command takes the kept file by its digest, as
  the repository command does, and the page stops sending its bytes.
- **`run-code-on-examples`** (a file) and **`run-application-on-examples`** (a repository as its own application, and
  a codebase's own tests on its code and as replaced) each answer `agent-code-run.v1`
  (`live-circuit/circuit/agent/contracts/code-run.schema.json`): on each example, what the code returned or raised,
  what it sent, every row it wrote, the runtime that ran it, and the digest of what it ran. A program's `observed`
  names that run.
- **`propose-repository-change`** answers `agent-proposal.v1` (`live-circuit/circuit/agent/contracts/proposal.schema.json`):
  each member replaced (its head kept, its body a call of the capability), the module that runs each capability in
  the code's own process and the pins beside it, and the change written into the repository the code came from,
  against the commit it was read at, with every file as replaced. There is no branch or pull request (design
  `5bc7d284`, 2026-12-11).
- **`arrange-agent-conversation`** makes a project (its name and colour) and moves a conversation into or out of it.
  `list-agent-conversations` answers the person's projects beside their conversations (`list.schema.json`
  `projects`).

### Where a person's code runs (decided)

*Superseded on 2026-12-11 for everything but its first point: see
[What the coding agent needs since 2026-12-11](#what-the-coding-agent-needs-since-2026-12-11).*

- `run-code-on-examples` and `run-application-on-examples` answer from the capability `run-in-sandbox`.
- It runs a person's code on Google Cloud, in the GKE Autopilot cluster the migration stands, as one GKE Sandbox
  (gVisor) Pod per request.
- A NetworkPolicy denies the Pod all egress. Every call the code makes outside itself is answered by the example's
  given answer, through a stub in the Pod.
- An application's database is stood up in the Pod and seeded from the examples' answers.
- Each toolchain comes from a digest-pinned image, and a repository's dependencies from a digest-pinned package set
  (SRC-04). Nothing is installed at run time. A dependency the set lacks is answered as unresolved, and named.
- Java runs here with its JDK and Maven, and every other language the same way: the sandbox, not the kernel, runs a
  person's code.

This holds to the target architecture: the design's need is "sandboxed, … never the network", the migration places
every new workload on Google Cloud, and gVisor is how GKE isolates code nobody reviewed.

## What the coding agent needs since 2026-12-11

Dated section, 2026-12-11. The page adopted the coding agent plan of 2026-12-11 at the design's `5bc7d284`
([the record](coding-agent/README.md#adopted-at-5bc7d284-2026-12-11)). Every circuit, spec, reveal, fixture run,
finding and repair on it is drawn by the one SEJ engine, and the repair agent's dock is on it. Each need is still made
one way, from the API catalogue's Consumers view, with its fixtures from the coding agent's own examples.

**Where a person's code runs.** `run-code-on-examples` and `run-application-on-examples` answer from the catalogue
capability `run-in-sandbox` (`live-circuit/circuit/api-catalogue/data/sej/run-in-sandbox.json`): the file or
repository in its own language on each example, with no network, every call outside it answered by the example. It is
declared, published and activated from the API catalogue page, as every need is. The plan's GKE Sandbox Pod, its
NetworkPolicy and its digest-pinned toolchain images are not asked for: `AGENTS.md` never changes the API host, the
kernel or their images to meet a need. A need today's declarations cannot meet takes more declarations.

**A foundation is proven by its declarations.** The plan's decision 13 says a foundation is carried in its
generation's manifest by digest. That is not adopted. A foundation is verified through the declarations that provide
it, their fixtures and their results, never a manifest entry, as [the section above](#what-the-coding-agent-needs-since-2026-12-10)
already says.

**What the page needs next.** Each is a published read or an estate declaration, and none is host or kernel work:

| Need | What it gives the page | Stands |
|---|---|---|
| The dock's world | The person's sources, or the estate's, each with its feature spec, so the dock repairs a pattern across the estate. Today the dock reads only the programs the conversation's lines name | Not built |
| Kept provider specs | Each provider's feature spec, so a source's `provider-spec-missing` finding is checked, never raised for want of a read | Not built |

`read-declaration` is served (generation 42). The page does not yet read a declared capability's source through it
for the dock, so an approval on a declared capability admits no `author-capability` yet. That is page work.

## Inspection and claim reads

Proposed catalogue declarations, 2026-12-10. The platform consumes these projections in both clients.
The identity database owns conversations, runs and evidence. The estate database owns declarations.
Revise the commands that produce these answers and their fixtures. Publish, activate and read back through
the API catalogue page. Neither stable surface changes. This request does not establish publication.

1. On both the conversation read and its stream, give a line or group member its evidence run in
   `run` and an entry key in `object.inspection`. Keep the object's kind, ID, revision and digest.
   The line carries references only. An older line without the key continues to show its identity,
   declaration when pinned, and run link when present.
2. The existing run output read supplies [agent-inspection.v1](../live-circuit/circuit/agent/contracts/inspection.schema.json)
   directly or as the inspection of an agent occurrence. Use one output kind per referenced run.
   Within it, each key identifies exactly one observation with the same kind, ID, revision and digest.
   Keep these observations immutable. Give each relation a stable sibling ID. Reserve `declaration`
   for the separate digest lookup. A preview value names the sibling relation that explains its binding.
   Record before and after values, evidence rows, sources and decision outcomes at the revision seen.
   Never send HTML, client commands, arbitrary destination URLs or credentials.
3. A Maintenance destination names the capability and, when known, its selectable part. Its run is the
   line's run. A claim destination names the actual claim ID and the run that made the claim if different
   from the evidence run. The clients construct the route and the return address.
4. Publish the existing requested `read-run-claim` read at `GET /sfx/v1/run-claims/{id}` with the proposed
   [run-claim.v1](../live-circuit/circuit/run-analysis/contracts/run-claim.schema.json) answer. Include the
   speaker, time, session, round and harness where recorded. Each finding identifies its own run,
   proposition, verdict, reason, cited rows and any missing capture. Keep earlier findings.
5. Keep the generation 42 `read-declaration` digest lookup separate. Do not substitute a current declaration for an earlier
   one. A declaration cannot establish what a run observed.

Verify with authorized retained runs. Open the same observation from the stream and a fresh conversation
read, then after a later edit. Check identity, revision, comparison, value provenance and missing evidence.
Follow a claim to the same findings and a repair to the selected Maintenance part. Return with the same
draft and open lines. Record the catalogue generation, run IDs and both clients' results. Opening or
retrying a read must admit no run. The design replay alone cannot qualify these live paths.
