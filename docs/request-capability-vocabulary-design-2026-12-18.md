# Design request: say capability, query and command as the product contract does, 2026-12-18

This is a dated request to sfx-website. Please bring the words and labels of the designs that sfx-platform adopts into
line with the product contract's new vocabulary. The designs were read at sfx-website `bcf2ad57`, its `main` on
2026-12-18. The [product contract](sla/product-contract.md#capability-invocation-and-execution-characteristics)
governs. The labels proposed below are for each design to choose. The platform keeps its current labels and identifiers
until a design changes them.

**Answered, 2026-12-18.** sfx-website answered at `ef3ede04` (decision 19 of its integration plan, recorded in its
`docs/capability-vocabulary-2026-12-18.md`): catalogue entries are capabilities, the top bar says **New capability**,
every route shows its operation, and Read again reads as queries and admits no run. The platform adopted it, as
[Capability, query and command](maintenance/README.md#capability-query-and-command-2026-12-18) records, and corrected the
governing paragraph on Read again ([capability catalogue](sla/capability-catalogue.md#terms)).

## What changed

On 2026-12-18 the owner revised the product contract (sfx-platform `f3b92d31`, `538476c4` and `f2c556de`). Capability
invocation is the invariant: every capability executes through the same model. What varies is how each operation
executes.

| Term | Meaning |
| --- | --- |
| Capability | What can be done |
| Catalogue entry | Identifies a capability and its revision |
| Operation | How a caller can invoke a capability. Several operations can invoke one capability: Publish and Activate both invoke `publish-host-capabilities`. |
| Invocation | One use of a capability |
| Query | Requests information without changing domain state |
| Command | Requests an authorized action |
| Run | A durable, asynchronous execution, tracked by its run ID |

| Characteristic | Values |
| --- | --- |
| Operation intent | Query, command |
| Execution mode | Synchronous (within the HTTP request), asynchronous (on a worker, after the admission answers) |
| Execution history | Transient (no run), durable (a run) |
| Result access | Response, stream, retrieval by run ID after completion |

The API host supports three operations:

| Operation | Request | What the caller gets |
| --- | --- | --- |
| Synchronous query (published read) | `GET` on a declared route | The result, whole or as a stream. Nothing changes and no run is made. |
| Synchronous command (request-path write) | `POST` on a declared route | The result of an action completed within the request. No run is made. |
| Asynchronous invocation (run) | `POST /sfx/v1/runs`, naming the capability | A run ID at once. The outcome and output are retrieved once completion is stored. |

Submitting a run is a command, but the capability it runs may be a query. For example, a reading of code changes no
domain state, yet the identity database keeps its run.

**The word that moved is "command".** Until now SideFX called every entry in the API catalogue a command, and so do
these designs, including entries that only answer a query, such as `list-agent-conversations`. Now an entry in the
catalogue is a capability, and *command* names only an operation's intent.

## How to apply it

1. Where "command" means something the API catalogue serves, say *capability*. Say *catalogue capability* where the
   estate's capabilities are on the same screen.
2. Where "command" means an operation's intent, keep it. Asking for an action is a command: Publish, sending a
   message, stopping a turn.
3. Where "command" means an action in the interface, keep it. These are not the catalogue's commands:
   - a menu item or a key;
   - an entry in the shell's search;
   - SSMS's "Commands completed successfully";
   - a build task's shell command.
4. Keep *read* and *published read* as names for a synchronous query. Never call a run a read, or a query a command.
5. Keep the identifiers: data keys, view IDs, file and folder names, routes and capability IDs, for example `commands`,
   `command`, `data/commands/<id>.json` and `bytesPerCommand`. The platform keeps them stable for existing consumers.
   Renaming one is a separate change, made together with everything that reads it.
6. Don't edit readings of platform code by hand, such as the frontend kernel design's `data/sej-files/`. They change
   when the platform's source is read again.

## The designs affected

### API catalogue maintenance (`designs/api-catalogue-maintenance`)

This design is affected the most. About a thousand lines use the word, almost all of them meaning a catalogue entry:
"the command" 109 times, "a command" 75, "each" or "every command" 34, and "New command" 16.

The words a person sees are in `data/surface.json`:

| Key | Today |
| --- | --- |
| `top.new` | New command |
| `catalogue.sub` | {active} active · {n} commands, {routes} routes · … |
| `catalogue.rows.commands.word`, `.n` | Commands; {n} commands · {f} with a fixture |
| `lens.repairs`, `lens.tiles.holds.value` | Findings on every command; {n} commands |
| `editors.new.title`, `.id`, `.ok` | A new command; Command; Add the command |
| `changes.sub`, `.empty`, `.fixtures` | Staged: {n} · commands: {m} …; Every change to a command is staged here first; {n} of {of} commands carry a fixture |
| `consumer.how.command` | A command, {id}: {route}, answering from {target} |
| `consumer.tiles.capability.sub` | an estate capability its command calls |
| `consumer.declare.*` | Author {id}, the capability behind {command}; Bind the command; Not declared: the command holds; … |
| `gcp.facts.service-active`, `gcp.actions.service.word`, `gcp.loadNote.L3` | A command's service declared and active; Declare a command's service; A command is held to 1 s |

The same sense runs through `README.md`, `data/story.json`, the scenes in `data/scenes/`, `data/publishing.json`,
`data/catalogue.json`, `data/consumers/coding-agent.json` and the design's own checks in `scripts/check.mjs`. Keep
`sql.msg.nothing` ("Commands completed successfully.") and `sql.keysW.sub` ("Every command is also in the menus"):
they belong to the SQL view and its keys.

Four decisions are the design's:

1. **What replaces the pair "command" and "the capability behind the command".** The design calls the routed catalogue
   entry a command, and calls what it calls a capability, usually the estate's or one authored behind it. Both are now
   capabilities. One option: *the catalogue capability* and *the capability it calls*, with *operation* for a route
   ("{route}, an operation of {id}").
2. **New command.** For example, *New capability*. The platform's button keeps "New command" until the design
   changes it.
3. **Show each operation's characteristics where a capability's route is shown.** The capability catalogue contract
   now gives every operation all four ([its operations](sla/capability-catalogue.v1.json)). For example, `read-index` is
   query · synchronous · transient · response, and `publish` is command · asynchronous · durable · retrieval.
4. **Read again.** The design makes Read again re-read the pointer, the index, the outlines and the receipts as
   synchronous queries that admit no run. It says so in `README.md` (lines 276, 286, 288, 300 and 423),
   `data/scenes/publish-reach.json` (6, 16), `data/story.json` (581), `data/surface.json` (2765) and
   `contracts/publishing.draft.schema.json` (861).
   - **It agrees with the binding.** The capability catalogue contract gives the API catalogue page only Publish,
     Activate and Roll back as actions, and only the pointer, index and receipt queries as reads.
   - **Today it's a run.** Today Read again submits the publisher's `read` operation as a run. Run `f7c50fdd` took
     25.2 s and wrote nothing. The product contract's API catalogue row describes that run.
   - **What to do.** In the new words, "Read again" fits the design's queries. Keep it for re-reading, and say in
     the design that it replaces today's run. If a person should still be able to have the publisher check the active
     catalogue, give that its own name that says it is a run, such as *Check the catalogue*, and draw its run as
     Publish's is drawn.

### Coding agent (`designs/coding-agent`)

- **`data/needs.json` lines 5–25.** Thirteen needs say `"kind": "command"`. Three of them are queries:
  - `list-agent-conversations` (`GET /conversations`);
  - `read-agent-conversation` (`GET /conversations/{conversationId}`);
  - `follow-agent-conversations` (`GET /conversations/events`), a stream.

  Name these needs as capabilities, and give each its operation.
- **`README.md`, "The commands the app calls"** (from line 214). The table's heading row is "Command | Called | What
  the screen gets", and line 228 follows it with "Each command is published in the API capability catalogue".
  Proposed table:

  | Capability | Operation | Intent · mode · history · result |
  | --- | --- | --- |
  | `list-agent-conversations` | `GET /conversations` | query · synchronous · transient · response |
  | `read-agent-conversation` | `GET /conversations/{conversationId}` | query · synchronous · transient · response |
  | `follow-agent-conversations` | `GET /conversations/events` | query · synchronous · transient · stream |
  | `send-agent-message`, `withdraw-agent-message`, `stop-agent-turn`, `resume-agent-turn`, `arrange-agent-conversation`, `keep-agent-attachment` | `POST /runs` | command · asynchronous · durable · retrieval |
  | `read-code-into-circuit`, `read-repository-into-circuits`, `run-code-on-examples`, `run-application-on-examples` | `POST /runs` | command · asynchronous · durable · retrieval |

  The second group of runs read or run code and, as the design describes them, change no domain state. Submitting
  each is still a command. The design should confirm what each one's own intent is.
- **The platform's registry already uses these three operations.** In sfx-platform
  `live-circuit/circuit/agent/data/commands.json`, `read` is a synchronous query, `write` is a synchronous command
  (`keep-sej-conversion` on `POST /workspace/sej-conversions`), and `run` is an asynchronous invocation.

### Frontend kernel (`designs/frontend-kernel`)

- **The design's own catalogue words.** `data/catalogue.json`, `contracts/catalogue.draft.schema.json`,
  `js/catalogue.js` and `scripts/catalogue.mjs` describe the capabilities the design reviews as commands, for example
  "The commands reviewed, each kept as data/commands/<id>.json". Say *capabilities* in the words, and keep the
  `commands` key and the `data/commands/` folder.
- **Leave `data/sej-files/` alone.** It is a reading of sfx-platform's source. It includes the shell's search
  placeholder, "a place, a capability, a run or a command", where *command* is one of the shell's own commands.

### Application parity (`designs/sfx-platform-web-desktop-application-parity`)

- **`README.md` line 143,** "New command, Changes and Publish on the API catalogue." This follows decision 2.
- **`README.md` line 175,** "Publish, Activate it, Roll back and Read again: each a publish-host-capabilities run."
  This follows decision 4.
- **Keep the shell's own commands** (`"kind": "command"`: `command-theme`, `command-sign-in` and the others).

### Circuit maintenance (`designs/circuit-maintenance`)

- **`scripts/sweep-read.mjs` line 51,** "the catalogue's kept commands": say capabilities.

### Not affected

These designs use "command" only for actions in the interface or for build tasks:
- capability maintenance (the dock's commands);
- run analysis (its SSMS-style menus and keys);
- SideFX Foundry (a task's shell command; it already says "the catalogue's capability");
- capability experience.

## How the platform adopts the answer

The platform's governing documents already use the new words. Its pages keep "New command", "Read again" and every
identifier until a design changes them. Then the platform adopts the words at that design's revision, in each page's
own data and tests. It records both apps again where the shell is touched.

The platform has one correction of its own. The capability catalogue contract
([capability-catalogue.md](sla/capability-catalogue.md), its Run term and the paragraph on Read again after it)
describes today's Read again run as if it were the target. The contract's own binding gives the API catalogue page no
Read again action. The platform will correct that paragraph to match decision 4.
