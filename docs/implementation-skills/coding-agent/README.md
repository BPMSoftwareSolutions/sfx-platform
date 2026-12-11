# The coding agent

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its rows
*The coding agent* and *One shell*.

The coding agent is a place of the one shell, *Coding agent*, at `/circuit/agent` (a new conversation),
`/circuit/agent?conversation=<id>` and `/circuit/agent?project=<id>` (a project's page). It is the same in the
browser and the desktop app. One conversation with SideFX's agent fills the page, and the shell lists the person's
projects and conversations beside the rail.

Its look and logic are sfx-website's coding agent design. The design is a reference only: platform work
never changes sfx-website. Everything the page draws is sfx-platform's own source.

## The rule it is built on

The design's README section "Where conversations live, and what manages them" is the owner's decision:

- **Conversations live in the identity database.**
- **The API capability catalogue's commands manage them.** A read answers by its route. A change is admitted through
  `POST /sfx/v1/runs`.
- **The app keeps nothing of a conversation.** Each device keeps only its own screen state.
- **A line references its run's evidence and never copies it.**

Build against the commands in the page's registry. When a command is missing, show its absence and use the
[catalogue requirements](../../request-coding-agent-backends-2026-12-08.md) to declare its steps, route and
fixtures in the API catalogue. Keep declarations in the estate database and conversations, runs and evidence
in the identity database. Publish, activate and verify through the catalogue. The API host and SDA kernel stay
stable. Do not substitute the legacy conversation capabilities or request a host or kernel release.

## Where the source is

- **The page:** `live-circuit/circuit/agent.html`, its look `agent.css`, and `live-circuit/circuit/agent/`. That folder
  holds the registry, contracts, data and `js/`.
- **The look:** the design's stylesheets, copied value for value under `@scope (.ca-surface)`, with a light token set
  of the platform's own. The theme is the shell's (`data-theme` on the surface). Glyphs are the console's sprite,
  which the shell mounts.
- **The words, keys and timings** are the page's data (`data/surface.json`, `keys.json`, `look.json`). Words never
  live in code.
- **The commands** are `data/commands.json`: each command's ID, whether it reads or runs, a read's route, and what
  follows when it is not published. It also holds the namespace runs are admitted in, and the codes that mean "not
  published".
- **The contracts:**
  - `inspection.schema.json` is the proposed run evidence for an object with an `inspection` key.
    `js/inspection.js` renders its facts, relations and value bindings. `js/links.js` constructs only
    Maintenance and Run Analysis destinations and validates their return step. An inspection is read
    once from the line's run. The declaration disclosure separately reads the exact digest under
    `declaration.schema.json`. See the [producer request](../../request-coding-agent-backends-2026-12-08.md#inspection-and-claim-reads).
  - `conversation.schema.json`, `list.schema.json` and `stream.schema.json` are the documents the reads answer, as
    the page reads the design's view data. Align them to the catalogue's own contracts once they are published.
  - `view.schema.json` is what the screen draws, derived from the design's view contract.
  - `program.schema.json` (`agent-program.v2`, which holds every `agent-program.v1` output), `repository.schema.json`
    (`agent-repository.v1`), `code-run.schema.json` (`agent-code-run.v1`) and `proposal.schema.json`
    (`agent-proposal.v1`) are the outputs a line's runs answer. They are a program, a repository's reading, what code
    returned on its examples, and a change proposed to the repository the code came from.
  - `transform.schema.json` holds `data/transform.json`, the vocabulary. It covers:
    - each construct kind and the parts it becomes;
    - each way in, each effect and each verdict;
    - each rounding mode;
    - the ratchet and extract rules;
    - each SEJ operator the design declares.
- **The modules:**
  - `js/data.js` loads every document and holds each to its contract.
  - `js/app.js` is pure:
    - the state (`initial`, `read`, `listed`, `failed`, `linked`, `lost`);
    - one stream event (`apply`);
    - one command (`step`), which names the commands to admit in `send`;
    - what is drawn (`viewOf`, `listOf`, `view`);
    - the keys (`keyCmd`) and Export (`transcriptOf`).
  - `js/parts.js` holds the small drawing parts every line shares (a relation, a list, a guide). `js/repo.js`
    draws a repository's lines, `js/group.js` its circuit group, and `js/reuse.js` reuse's lines.
  - `render` in `js/app.js` draws the screen and collects, as it draws, every output a line opened or shown needs
    and the page has not asked for (`wanted`).
  - `js/page.js` is the controller. It mounts the shell and the surface before any read. It reads, follows the
    stream and admits on the person's word through Maintenance's `started` and `hostAdmissionOf`. It draws with
    Maintenance's `morph` and keeps the screen per device.
  - The page opens the conversation an answer opened by the screen's state, never by its address: the drawing has
    already put the open conversation there. An arrangement's answer names the conversation it moved, and opens
    nothing. A project's page opens at its top each time it is shown; a conversation follows its latest.
  - The shell's live channel on this page is the conversation's stream, in the chip's words (`channelOf`).
- **Code in colour:** every block of code or JSON the page shows is drawn with the app's editor lexer and palette.
  - `js/source-syntax.js` is the app's editor lexer, adopted value for value.
  - `data/languages.json` holds the language profiles under the app's profile contract
    (`contracts/languages.schema.json`): Java, Gherkin, YAML, XML and SQL from the app; JSON, JavaScript, Python, C#
    and sej-decisions as the design drafted them. `adopted` names the design revision they were taken at. The profile
    every JSON value is drawn in says `values`, and the one a specification is written in says `specification`. Code
    finds them by that, never by name.
  - `js/syntax.js` draws with them:
    - `sourceOf` draws a file numbered, its read lines marked;
    - `codeOf` and `inlineOf` draw a value;
    - `wordsOf` draws a reply's fenced blocks in the language whose `fences` name them.

    A block names its language in `data-language` and never in words.
  - The palette (`wb-ls-syn-*`), numbers, indentation guides and hanging wraps are `agent.css`, copied from the app's
    `workbench-learning.css`.
- **A code file sent** (Code into a circuit): a message that starts a turn with a file whose extension a command
  `reads` (`data/commands.json`) is sent through that command, `read-code-into-circuit`, after
  `keep-agent-attachment`. `page.js` `admit` adds the file's bytes. Its run is the turn, and its output is the turn's
  occurrence with the program in it (`programOf`). A steer or a queued message with a file stays a message.
  The page never reads code's structure itself: the file's language derives it in the estate, and a model answers
  only what the source leaves open (authoring SLA,
  [Source into declarations](../../sla/authoring-sla.md#source-into-declarations)). Today's reading is model-written,
  as open debt `AUT-DEBT-CODE-READING-001`.
- **A code file's program** (Code into a circuit): a line whose object is a program kind (`code`, `construct`,
  `call`, `sej`, `blueprint`, `built`, `parity`, `live`) names the run whose output is the program in
  `object.program`.
  - The page reads that output once, through `/workspace/runs/{id}/output`, when such a line is opened or shown. It
    holds the output to `contracts/program.schema.json` (`agent-program.v2`). A v2 program read from a repository
    names its reading in `repo` and holds no `code`. Its `observed` names the code run whose output is what the code
    returned.
  - `js/program.js` draws each kind from the program:
    - the file with what was read marked;
    - each construct and the part it becomes;
    - each call and its capability;
    - the SEJ beside its lines;
    - the blueprint;
    - the circuit, laid out and drawn by Maintenance's engine (`workbench/js/layout.js`, `draw.js` and `lights.js`),
      each emblem the console's art for its ID;
    - the code and the circuit on every example;
    - the live run, lit as the turn says each step lands.
  - The engine loads only when a program is first read.
  - A program's circuit is never faded: `lit: false`, and `agent.css` keeps a selection's other parts at full
    strength.
- **A repository** (a zip read into circuits): a line whose object is a repository kind (`repo`, `entries`,
  `coverage`, `group`, `rule`, `checks`) names, in `object.repo`, the run whose output is the reading
  (`contracts/repository.schema.json`). The page reads it once, when such a line is opened or shown, and reads the
  group's programs from the runs the reading names. `js/repo.js` draws each kind. `js/group.js` draws the group:
  every circuit a revision pins as one of Maintenance's estate chips, each call between them an arrow, lit as a live
  run reaches each, nothing faded.
- **Reuse** (a codebase's functions made capabilities): a line whose object is a reuse kind (`graph`, `members`,
  `replace`, `tests`, `proposal`) names the reading, and the proposal in `object.proposal`
  (`contracts/proposal.schema.json`). `js/reuse.js` draws the module graph, each member's verdict and effects, each
  function as it was and as it is, the tests run again and the pull request. Code is replaced only on the person's
  word, as a pull request where the code lives. A file's text is drawn as written (`textOf`), never as a quoted
  string.
- **Projects:** the list read answers the person's projects, and each conversation names the one it is kept in.
  `arrange-agent-conversation` makes a project (its name, and the next of `look.json`'s colours) and moves a
  conversation into one or out. The project the run made opens its page. A project's page draws its name, the source
  it read, its circuit group and its conversations. A message sent from it starts a conversation kept in it. These
  projects are not the shell's Projects place, and share no data with it.
- **The shell's list:** the place's `list` in `shell/data/navigation.json`, drawn by the `pp-list` block. The page
  hands the shell its items, its groups (the projects) and what it said of its read with
  `shell.list({ items, groups, current, said })`. Each item carries its menu, and the groups carry the naming form.
  The shell sends what a menu, an add or the form asks back to the page whole, as a `pp-list-do` event on the
  document. The page takes it as one command. The navigation holds only the groups' glyph and address key
  (`list.groups`); every word is the page's. A page never draws a list or side panel of its own.
- **The reads, in both apps:** `clients/api/workspace.mjs` passes `/workspace/conversations`,
  `/workspace/conversations/{id}` and `/workspace/conversations/events` to the API host's routes:
  `/sfx/v1/conversations`, `/sfx/v1/conversations/{id}` and `/sfx/v1/conversation-events`, a route of its own
  because sfx-api's catalogue refuses one a conversation's address would also match.

## How to change it

- **Name nothing particular in code.** No module in `agent/js` holds any of these as a string literal: a language, an
  extension, a file path, a capability ID, a rule, a construct kind, an effect, a verdict, a way in, or a word of two
  or more words. Read them from the data and from what a line names.
  - `agent/guard.test.mjs` reads every such value from the kept evidence and the vocabulary, and fails on any module
    that holds one.
  - These are not values of the evidence: a member of the page's own contracts, a glyph passed to `icon()`, and a
    JSON import's `type`.
- **Words or keys:** change the data, and its contract if the shape changes. `agent/agent.test.mjs` holds every
  document at load.
- **A new command or route:** add it to `data/commands.json`. For a read, add its route to `workspace.mjs` too, and
  test the route in `agent.test.mjs`.
- **What a read answers:** when the catalogue publishes a command's contract, replace the page's contract with it.
  Then adjust `apply`, `read` or `listed`, keeping every projection held to `view.schema.json`.
- **A language:** adopt the app's profile value for value, or the design's draft, at a revision. Give it an
  extension and a fence no other profile has. `syntax.test.mjs` compiles every grammar and holds every role to a
  palette colour in both themes. A code file the composer takes is in `surface.json` `composer.accept`.
- **What a program says:** change `contracts/program.schema.json` with the catalogue's command contract once it is
  published, then `js/program.js`. `program.test.mjs` opens every program line three levels down, and
  `repository.test.mjs` and `reuse.test.mjs` every repository and reuse line.
- **The look:** re-copy from the design value for value, and inspect both themes and 390 px wide.
- **A shell change** (the list, the place): record both apps with `tools/live-circuit/parity-record.mjs`. The agent
  page is one of the six pages the parity check observes.
- **Serving:** the page's files are listed in `web-assets.mjs` from its registry, prepared by
  `deploy/frontend/prepare.mjs` and checked by `deploy/frontend/build.sh`. The desktop serves the same list.

## Checking it

- `node --test live-circuit/circuit/agent/*.test.mjs live-circuit/circuit/shell.test.mjs live-circuit/circuit/shell-parity.test.mjs`
- The scenes: `docs/coding-agent/design/scenes.json.gz` holds the design's 13 scenes at `b7a9d7ba`, mapped to the
  page's contracts:
  - every program, repository reading, code run and proposal, each by the run whose output it is;
  - inspections by run and claims by ID. To rebuild those projections from the pinned design use
    `node docs/coding-agent/design/inspections.mjs <sfx-website checkout> [chromium executable]`.
    Keep the design actions and expected facts unchanged.
  - each scene's opening reads, its beats as the person's actions and the stream's events, the facts the design pins
    after each beat, and its end played with every detail closed;
  - `code`: the four code scenes (Node, Python, C#, Java), each by its program's run and its conversation.

  `scenes.test.mjs` replays every scene on the page's own `step` and `apply`, with its details open and closed,
  and holds the facts the design pins after each beat. A scene whose beats open a relation the page cannot draw yet
  stays red until it is aligned; never pin today's screen as the expected one.

  Run `node docs/coding-agent/design/screens.mjs web [chromium executable]` for both themes at 1360 and
  390 pixels, and `node docs/coding-agent/design/screens.mjs desktop [electron executable]` for the checkout's
  desktop. These walks use intercepted reads, reject writes and exercise the links out and back.

  The tests read it. An inspection browser may answer `/workspace/conversations`, `/workspace/conversations/{id}`, `/workspace/run-claims/{id}` and
  `/workspace/runs/{id}/output` from it by route interception. The page ships none of it. To walk a first message or
  a move there, answer `send-agent-message` and `arrange-agent-conversation` as the design's simulation does, from
  the scene's beat. Use the message ID the page sent, so its turn holds the message drawn at once. Refuse every other
  admission.
- Open `/circuit/agent` in both apps signed in. A message sent on the person's word, such as *What's MSFT market
  price today?*, is drawn at once as their turn:
  - *Sending…*, then *Working* with the run that opens in Explorer;
  - *Reading the conversation…* once the run answered;
  - then the turn once, as the read holds it.

  Under a turn, *The run's circuit* opens the run on its circuits in place, read then and filled in as each circuit
  is read (`workbench/js/run-circuits.js`). While the turn works, it is drawn from the run's live events, each
  capability as the run reaches it, one not returned yet drawn *Working*. *Full size* scrolls it in place, and a chip opens that circuit in
  Maintenance. Each chip also links to Explorer at the run and the execution shown. Nested calls carry the recorded
  child identity, namespace and scenario when available. Opening either destination admits no run. Before changing how its circuits are read, read
  [run-circuit performance](../../run-circuit-performance/README.md): it measures where the time goes and orders the
  fixes.

  The chip reads *Live* while `follow-agent-conversations` answers: a declared read of the identity database that
  answers server-sent events, names its reconnection time and closes, followed again from the last ID. Its statement
  and form are `docs/coding-agent/follow-agent-conversations/`; change it there and declare it again from the API
  catalogue page, never in the API host. Generation 27 on staging serves it. The form compresses only the
  fixed statement and binds the request separately. See the integration's publication evidence
  for the remaining timeout on larger catalogues. Reload a page opened before activation.
  A command the catalogue does not publish says it is not available
  yet (the chip: *Live updates not available yet*), and a message not sent comes back to the composer.
- Admit nothing while inspecting. A message is sent only on the person's word.
- To see the look with a conversation before the commands exist, answer the three reads inside an inspection
  browser only (route interception), from a conversation built to the contract. Never ship one.
