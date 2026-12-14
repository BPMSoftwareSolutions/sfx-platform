# The coding agent's reads

Each read answers what its screen draws, and reads no more of the identity database than that takes. A conversation is the
caller's own retained runs of the agent's commands: each kept run's output is one occurrence, `agent-occurrence.v1`.

| Command | Route | Screen | What it reads |
| --- | --- | --- | --- |
| `list-agent-conversations` | `/conversations` | The shell's list | Each occurrence's identity, the first message of each conversation, and what was arranged |
| `read-agent-conversation` | `/conversations/{conversationId}` | One conversation | That conversation's occurrences whole |
| `read-agent-project` | `/agent-projects/{projectId}` | Project | For each file, the change that last wrote or dropped it whole and those made to it since. No earlier version |

The statements here are the ones served since catalogue generation 67 (December 14, 2026). The two that were there before
were revised to read less for the same answer: on the owner's own runs, the old and the new statement answered the same text,
character for character.

| Read | Before | After |
| --- | --- | --- |
| The list | 300 to 539 ms, 53,700 pages | 104 to 183 ms, 9,200 pages |
| One conversation | 94 to 123 ms, 6,700 pages | 53 to 89 ms, 5,000 pages |
| A project's code | 60 KB, every version of every file | 25 KB, the files as they stand |

The numbers above were measured while each read still scanned `evidence.run` once (4,196 pages). On December 14 the index
`IX_evidence_run_principal_capability` on `(principal_id, capability_id, admitted_at DESC)` was added from the API catalogue's
SQL page. The reads have not been timed again since.
