# The coding agent

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its rows
*The coding agent* and *One shell*.

The coding agent is a place of the one shell, *Coding agent*, at `/circuit/agent` (a new conversation) and
`/circuit/agent?conversation=<id>`. It is the same in the browser and the desktop app. One conversation with
SideFX's agent fills the page, and the shell lists the person's conversations beside the rail.

Its look and logic are the sfx-website design `designs/coding-agent`. The design is a reference only: platform work
never changes sfx-website. Everything the page draws is sfx-platform's own source.

## The rule it is built on

The design's README section "Where conversations live, and what manages them" is the owner's decision:

- **Conversations live in the identity database.**
- **The API capability catalogue's commands manage them.** A read answers by its route. A change is admitted through
  `POST /sfx/v1/runs`.
- **The app keeps nothing of a conversation.** Each device keeps only its own screen state.
- **A line references its run's evidence and never copies it.**

Build against the nine commands the design names. Do not reach for today's capabilities (such as the estate's
`manage-conversation`, or the identity database's conversation package) as their backend. What exists today is
context for the backend team, never a constraint on the screens. When a command is not published, the page draws
its absence and the request asks for it ([the request](../../request-coding-agent-backends-2026-12-08.md)). Add no
sfx-api operation.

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
  - `conversation.schema.json`, `list.schema.json` and `stream.schema.json` are the documents the reads answer, as
    the page reads the design's view data. Align them to the catalogue's own contracts once they are published.
  - `view.schema.json` is what the screen draws, derived from the design's view contract.
- **The modules:**
  - `js/data.js` loads every document and holds each to its contract.
  - `js/app.js` is pure:
    - the state (`initial`, `read`, `listed`, `failed`, `linked`, `lost`);
    - one stream event (`apply`);
    - one command (`step`), which names the commands to admit in `send`;
    - what is drawn (`viewOf`, `listOf`, `view`);
    - the keys (`keyCmd`) and Export (`transcriptOf`).
  - `js/page.js` is the controller. It mounts the shell and the surface before any read. It reads, follows the
    stream and admits on the person's word through Maintenance's `started` and `hostAdmissionOf`. It draws with
    Maintenance's `morph` and keeps the screen per device.
- **The shell's list:** the place's `list` in `shell/data/navigation.json`, drawn by the `pp-list` block. The page
  hands the shell its items and what it said of its read with `shell.list({ items, current, said })`. A page never
  draws a list or side panel of its own.
- **The reads, in both apps:** `clients/api/workspace.mjs` passes `/workspace/conversations`,
  `/workspace/conversations/{id}` and `/workspace/conversations/events` to the API host's routes:
  `/sfx/v1/conversations`, `/sfx/v1/conversations/{id}` and `/sfx/v1/conversation-events`, a route of its own
  because sfx-api's catalogue refuses one a conversation's address would also match.

## How to change it

- **Words or keys:** change the data, and its contract if the shape changes. `agent/agent.test.mjs` holds every
  document at load.
- **A new command or route:** add it to `data/commands.json`. For a read, add its route to `workspace.mjs` too, and
  test the route in `agent.test.mjs`.
- **What a read answers:** when the catalogue publishes a command's contract, replace the page's contract with it.
  Then adjust `apply`, `read` or `listed`, keeping every projection held to `view.schema.json`.
- **The look:** re-copy from the design value for value, and inspect both themes and 390 px wide.
- **A shell change** (the list, the place): record both apps with `tools/live-circuit/parity-record.mjs`. The agent
  page is one of the five pages the parity check observes.
- **Serving:** the page's files are listed in `web-assets.mjs` from its registry, prepared by
  `deploy/frontend/prepare.mjs` and checked by `deploy/frontend/build.sh`. The desktop serves the same list.

## Checking it

- `node --test live-circuit/circuit/agent/agent.test.mjs live-circuit/circuit/shell.test.mjs live-circuit/circuit/shell-parity.test.mjs`
- Open `/circuit/agent` in both apps signed in. A message sent on the person's word, such as *What's MSFT market
  price today?*, is drawn at once as their turn:
  - *Sending…*, then *Working* with the run that opens in Explorer;
  - *Reading the conversation…* once the run answered;
  - then the turn once, as the read holds it.

  Under a turn, *The run's circuit* opens the run on its circuits in place, read then and filled in as each circuit
  is read (`workbench/js/run-circuits.js`). While the turn works, it is drawn from the run's live events, each
  capability as the run reaches it, one not returned yet drawn *Working*. *Full size* scrolls it in place, and a chip opens that circuit in
  Maintenance.

  While `follow-agent-conversations` is not published, the chip reads *Live updates not available yet* and its title
  says why. A
  command the catalogue does not publish says it is not available yet, and a message not sent comes back to the
  composer.
- Admit nothing while inspecting. A message is sent only on the person's word.
- To see the look with a conversation before the commands exist, answer the three reads inside an inspection
  browser only (route interception), from a conversation built to the contract. Never ship one.
