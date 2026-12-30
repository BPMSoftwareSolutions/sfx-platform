# Projects in the catalogue

## Keep the list of projects short

A project is for a piece of work. A try, a check or a variant of that work isn't a new project.

| You want to | Do this in Project code |
| --- | --- |
| Go back to something | Type part of its name, or its repository, above the list. The latest changed is first in each group. |
| Start something | Type its name or its repository in **New project**. Projects like it show under the field, ready to open. |
| Try a change | Open the project and press **Try in a draft**. **Keep** puts the changed files in the project. **Drop** archives the draft and leaves the project as it was. |
| Check that something works | Choose **Test projects** under *Keep it with*. Use one test project for each kind of check, and change it in place. |
| Clear the list | Press **Select**, tick the projects, then **Archive**. **Undo** takes it back. An archived project still opens at its address, and its runs stay. |

An agent opens Project code at `/circuit/agent?frontend=project&by=agent`. What it creates there is a test unless it says
otherwise. If a test project already starts from the same thing, **Create** opens that one and makes nothing.
A test project moves to *Archived* after seven days without a change. Searching still finds it, and changing it brings it back.

The features decide all of this: [find a project](../../../live-circuit/circuit/agent/frontend/data/interface/find-project.v1.feature),
[arrange projects](../../../live-circuit/circuit/agent/frontend/data/interface/arrange-projects.v1.feature),
[try a change in a draft](../../../live-circuit/circuit/agent/frontend/data/interface/try-draft.v1.feature) and
[start a project](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature).

**Not published yet.** Searching and matching by name work with today's catalogue. Groups, matching by repository,
archive, rename, test projects and drafts wait for two catalogue revisions, and the page says so until then. Publish and activate each on its own, in this order:

1. Deploy the page. It reads the present list and the revised one. The released page refuses the revised list.
2. `arrange-agent-conversation`: [its revised step](arrange-agent-conversation.steps.json), written from
   [its feature](../../../tools/page-circuits/features/arrange-agent-projects.v1.feature). It keeps what a project starts
   from, whether it is a test, who made it and what it is a draft of. It also keeps one change for several projects.
   What it answers for conversations is unchanged.
3. `list-agent-conversations`: [its revised statement](../reads/list-agent-conversations.sql). It answers with those facts
   and applies each project's latest change. The page offers the presses once the list answers with them.

Afterwards archive one project and restore it in the browser, and read the list in the desktop app.

## How projects were first kept

On staging the hosted browser created project `1d7b39e8-2d1d-07ff-6089-b8947369382a` in generation
46 and opened its page. A later list read included that ID. A project name need not be unique.
The clients use the creation run ID even when the stream arrives before admission returns.

The browser sent a question in run `5ea7a228-8320-7c33-174a-a6d792b779a9`. The browser session
returned to sign-in while waiting. A fresh read found [the conversation](https://sidefx-web-staging.azurewebsites.net/circuit/agent?conversation=0cfeffdc-60c1-4eab-8d2d-1162870bfe53)
in the project with one completed turn, 43 lines and 11 pins. The browser removed it in run
`4c06c005-4510-11fc-6495-d15f6c9b6123`. The list then returned null for its project. Desktop moved it
back in `e6ed37e7-4afa-c08e-4c53-871471470478`. The next list named the original project again.
These checks used only the new conversation. They cover stored membership across clients.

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
