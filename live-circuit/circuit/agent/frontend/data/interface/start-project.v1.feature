@capability:start-project.v1
Feature: Start a project in Project code
  As an engineer
  I want one way to start a project, saying what it starts from
  So that I know what I am making before I press Create, and where it opens.

  Project code lists my projects beside New project. New software opens in Build with its manifest. A GitHub repository opens in Transform at its commit. Empty opens in Transform for code I bring from a conversation. Estate capabilities opens the selected revisions together in the debugger. Create says what it waits for. Identity issues the project ID. If creation fails I can see why and try again with my choices intact.

  Background:
    Given the input project-start-request.v1
      | field      | type   | what it is                                                                                 | schema                                                                  |
      | name       | string | The project's name, as the engineer types it; null for a repository named after itself.     | {"type":["string","null"],"minLength":1,"maxLength":80}             |
      | start      | string | What the engineer chose in Starts from.                                                    | {"type":"string","enum":["software","repository","estate","empty"]}     |
      | capabilities | array | The estate declarations selected together, empty for other starts.                        | {"type":"array","uniqueItems":true,"items":{"type":"object","required":["capabilityId","namespaceId","definitionDigest"]}} |
      | interface  | string | How new software's user reaches it; null for any other start.                               | {"type":["string","null"],"enum":["cli","ui","api","agent",null]}       |
      | repository | string | The public GitHub repository's address, at a full commit if given; null for any other start. | {"type":["string","null"],"maxLength":300}                              |
    When Start a project in Project code: make the project the form says, from what it starts from, and open it where that start opens.
    Then it ends at one of its outcomes in project-start-result.v1
      | outcome | classification | what it means                                                                                                   | decided by |
      | OPENED  | success        | Identity made the project and it opened in Build, Transform or the debugger.                                    |            |
      | REFUSED | failure        | The project couldn't be made or read. Say why in New project, keep what was typed, and offer Make it again.       |            |
    And it calls its providers
      | step   | provider                      | kind       | takes                     | spec                          | what it is asked for                                                                       |
      | form   | ide-js                        | module     | project-start-request.v1  | ide-js                        | Draw New project: its name, what it starts from, where each start opens, and Create with what it waits for. |
      | make   | arrange-agent-conversation    | capability | project-start-request.v1  | arrange-agent-conversation    | Make the project, its id issued by identity.                                               |
      | read   | read-public-source-repository | capability | project-start-request.v1  | read-public-source-repository | Read the public repository at its commit into the project, every file pinned by digest.     |

  @scenario:one-way-in @providers:ide-js
  Scenario: Project code offers one way to start a project
    Given the engineer opens Project code with no project chosen
    When the page draws the chooser
    Then Project code shows the engineer's projects and one New project: its name, what it starts from, and Create

  @scenario:start-software @providers:ide-js,arrange-agent-conversation
  Scenario: New software opens in Build
    Given the engineer has named a new project, chosen New software and how its user reaches it
    When the engineer presses Create
    Then identity makes the project, and it opens in Build, empty but for its manifest

  @scenario:start-repository @providers:ide-js,read-public-source-repository,arrange-agent-conversation
  Scenario: A GitHub repository opens in Transform
    Given the engineer has chosen A GitHub repository and entered its address
    When the engineer presses Create
    Then the repository is read at its commit into a project named after it, and it opens in Transform

  @scenario:start-estate @providers:ide-js,arrange-agent-conversation
  Scenario: Open several estate capabilities in one project
    Given I choose Estate capabilities and name my project
    When I search, select one or more declarations and press Create
    Then Project code keeps the selected identities and revisions together
    And Explorer opens their canonical Gherkin, circuits and fixtures without running them
    And each feature keeps its own source digest and scenario revisions
    And a missing or mismatched feature names the affected capability and blocks compilation

  @scenario:reopen-estate @providers:ide-js
  Scenario: Keep a project on the revisions I chose
    Given a selected estate declaration changed or cannot be read
    When I reopen the project
    Then Explorer identifies the affected capability and the missing revision
    And I can read the original feature even if the estate has moved on
    And I can still debug the other declarations

  @scenario:start-empty @providers:ide-js,arrange-agent-conversation
  Scenario: An empty project waits for code from a conversation
    Given the engineer has named a new project and chosen Empty
    When the engineer presses Create
    Then identity makes the project, and it opens in Transform for code brought from a conversation

  @scenario:create-waits @providers:ide-js
  Scenario: Create says what it waits for
    Given New project leaves its name, its start, how its user reaches it or a repository's address unsaid
    When the engineer looks at Create
    Then Create stays unlit and says beside it what it waits for

  @scenario:start-refused @providers:ide-js,arrange-agent-conversation
  Scenario: A refusal keeps what was typed
    Given identity couldn't make the project
    When its answer comes back
    Then New project says why, keeps what was typed, and offers Make it again
