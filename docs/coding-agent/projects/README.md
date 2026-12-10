# Projects in the catalogue

The identity database already retains each caller's completed command runs. The creation run's ID identifies
a project. A successful arrangement with a project name and colour creates one. An ordinary arrangement
with a conversation ID moves that conversation. A move whose project is null removes it. Renames and
pin changes do not reset membership.

[The revisions](steps.mjs) take the current **Revise its steps** JSON and return the edited steps. Pass
the command ID and the parsed array to `projectSteps`. Review each result in the catalogue. The five
commands work together.

- `arrange-agent-conversation` retains a creation occurrence and preserves the existing arrangement checks.
- `send-agent-message` and `read-code-into-circuit` retain the opening project on a successful occurrence.
- `list-agent-conversations` selects creations for the authenticated caller and applies the most recent
  explicit move, including removal, over the opening project.
- `follow-agent-conversations` sends project and membership changes with the existing cursor. The
  [statement](../follow-agent-conversations/follow-agent-conversations.sql) also names code conversations.

The stream revision checks the previous statement digest to avoid replacing another edit. If it changed,
compare the current declaration with the SQL before merging. Repository holdings and circuit group
revisions still require their own source evidence.

Verify with a new project, a new conversation in it, a move out, a move back and a fresh list in the other
client. The [read checks](../verify-catalogue.mjs) accept `--project` and `--conversation`. They admit no runs.
