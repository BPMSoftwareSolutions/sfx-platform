# The coding agent: integration, evidence and verification

Dated record, 2026-12-08. The [implementation guide](../implementation-skills/coding-agent/README.md) describes the
page as built. The [product contract](../sla/product-contract.md) governs, through its rows *The coding agent* and
*One shell*. What the page needs from the backend is asked in
[the request to sfx-api](../request-coding-agent-backends-2026-12-08.md).

## Where it comes from

It is built from the sfx-website design `designs/coding-agent`, from that repository's working tree on 2026-12-08.
The design's newest changes were not yet committed there, so the adoption names no revision yet. Once the design is
committed, this record names it.

The design's README section "Where conversations live, and what manages them" is the owner's decision, and the page
follows it:

- Conversations live in the identity database.
- The API capability catalogue's commands manage them.
- The app keeps nothing of a conversation beyond its own screen.
- A line references its run's evidence and never copies it.

## What was built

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
- **Not followed live, the page reads again once a command is done.** Until `follow-agent-conversations` is
  published, a command the person's word admitted is followed on its own run's event stream to its end. Then the list
  and the open conversation are read again (`app.js` `rereadOf`). A file kept changes no conversation, so nothing is
  read again for it. Followed live, the stream says what changed.
- **The screen, per device.** Which lines are open, the anchor, whether it follows the latest and the draft are
  kept in `localStorage` under `sfx.agent.screen.<id>`, so leaving for Explorer and coming back lands where it was.
  Nothing else of a conversation is kept.

## What is drawn as absent

On 2026-12-08 none of the nine commands is published. The three reads answer `404 OPERATION_NOT_DECLARED` on
api-staging. Each absence is said in the page's words, with the command's name and what follows:

- The list: *Not available yet: list-agent-conversations is not published in the API capability catalogue. Your
  conversations are listed once it is.*
- An addressed conversation: the same for `read-agent-conversation`.
- The stream: the composer's chip reads *Not followed*, and the page does not ask again.
- Send: the same for `send-agent-message` (or `keep-agent-attachment` first, with a file). The message comes back
  to the composer.
- A line's declaration at its revision: the same for `read-declaration`.

Rename, pin, archive and move to a project (`arrange-agent-conversation`) are not drawn. The design's sidebar does
not draw them yet.

## Tests

- `agent/agent.test.mjs`, 14 tests. They cover:
  - every document holding its contract;
  - the nine commands;
  - the files both apps serve;
  - the adapter's routes and refusals;
  - every projection held to the view contract: a new conversation, each absence, the list, the stream (once, in
    order, a turn keeping its lines, the queue, the list following), a dropped and resumed stream, Send with a file,
    steer and queue, stop and resume, a line opening onto its object and run, the keys, and Export.

  The conversations in these tests are built from the conversation contract inside the test. The page ships none.
- `shell.test.mjs`: the agent page draws the shell and its list, with no bar, side panel or theme of its own. Every
  place is served at its address in the web app.
- `shell-parity.test.mjs`: both recordings, 161 cells each.

Not yet built: the design's scenes replayed against the page's step, as Maintenance's are. The design's scenes are
simulations, so replaying them needs the design's bundle pinned in this repository as test-only evidence, at a
revision the design names.

## Verification

Made with the saved `sfx login` session, against api-staging. Reads only: the checks refused every request other
than a GET.

| What | Web | Desktop |
| --- | --- | --- |
| Where | sidefx-web-staging release `8a81d3d`, and before it this checkout's web image at `3e3e79a` on its own gateway | desktop 0.2.3 from this checkout at `3e3e79a` |
| `/circuit/agent` | the shell, the rail's *Coding agent* current, the list saying `list-agent-conversations` is not available yet, *What are you working on?*, the chip *Not followed* | the same |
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

Nothing was admitted. Not yet done:

- a conversation from the catalogue's own commands, once they are published, with a real message sent on the
  person's word;
- the owner's own use of the page in both apps.
