# Request: the coding agent's conversations

Dated record, 2026-12-08. Addressed to sfx-api, which owns the API host's declared interface and the API capability
catalogue's commands. sfx-platform adds no operation of its own. Until each command below is published, the page
draws its absence and says why.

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

## Status, 2026-12-09

The owner chose that the platform session build this in sfx-api. Eight of the nine commands are published on
api-staging, catalogue generation 24, and a message sent from the page on sidefx-web-staging was worked and read back
in both apps: run `d1fdb5e1-4701-d394-0990-1f5433209fae`, conversation `c877a902-e26c-4107-81d1-f9be393cd771`. sfx-api
`features/coding-agent-conversations.feature` cites each scenario's runs; [the integration](coding-agent/README.md)
records what both apps drew.

Still open:

- `follow-agent-conversations`: no declaration can answer the stream yet. The API host writes a stream's frames
  only from a run's own events (`stream-run`) or from the estate's observation channel (`stream-estate`), never as a
  declared read answers them (`host/serve.py`, read 2026-12-09). The stream's occurrences need a directive the host
  does not have. Its route will be `GET /sfx/v1/conversation-events`, not `/conversations/events`, because the
  publisher refuses a route that `/conversations/{conversationId}` also matches. The page already asks there
  (`e9a591e`) and draws *Live updates not available yet*, with why in the chip's title, until it answers.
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

   How each is built is the backend team's choice.

## How a refusal is told from an absence

The page counts these codes as "not published": `OPERATION_NOT_DECLARED` (observed on 2026-12-08 for the three
reads), `CAPABILITY_NOT_FOUND` and `LIVE_CIRCUIT_CAPABILITY_NOT_FOUND`
(`live-circuit/circuit/agent/data/commands.json`). Any other code is drawn as the command's refusal, with the code.
If the catalogue answers an unpublished command with another code, the page needs only that code added to the list.
