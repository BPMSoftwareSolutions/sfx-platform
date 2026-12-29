@capability:start-project.v1
Feature: Start a project in Project code
  As an engineer
  I want one way to start a project, saying what it starts from
  So that I know what I am making before I press Create, and where it opens.

  Project code lists my projects beside New project. New software opens in Build with its manifest. A GitHub repository opens in Transform at its commit. Empty opens in Transform for code I bring from a conversation. Estate capabilities converts the ones I select, and those they call, into one project that keeps their Gherkin, SEJ and fixtures. A run converts every estate capability its kept evidence reached the same way, and the project records the run. Create says what it waits for. Identity issues the project ID. If creation fails I can see why and try again with my choices intact.

  Background:
    Given the input project-start-request.v1
      | field      | type   | what it is                                                                                 | schema                                                                  |
      | name       | string | The project's name, as the engineer types it; null for a repository named after itself.     | {"type":["string","null"],"minLength":1,"maxLength":80}             |
      | start      | string | What the engineer chose in Starts from.                                                    | {"type":"string","enum":["software","repository","estate","run","empty"]} |
      | capabilities | array | The estate capabilities selected together, empty for other starts.                        | {"type":"array","uniqueItems":true,"items":{"type":"object","required":["capabilityId","namespaceId","definitionDigest"]}} |
      | interface  | string | How users reach new software, ui for a run with a user interface, or null.                 | {"type":["string","null"],"enum":["cli","ui","api","agent",null]}       |
      | repository | string | The public GitHub repository's address, at a full commit if given; null for any other start. | {"type":["string","null"],"maxLength":300}                              |
      | run        | string | The run ID entered or read from an Explorer link, or null for any other start.             | {"type":["string","null"],"pattern":"^[A-Za-z0-9-]{8,80}$"}             |
    When Start a project in Project code: make the project the form says, from what it starts from, and open it where that start opens.
    Then it ends at one of its outcomes in project-start-result.v1
      | outcome | classification | what it means                                                                                                   | decided by |
      | OPENED  | success        | Identity made the project and it opened in Build, Transform or the debugger.                                    | form.status is "OPENED" |
      | REFUSED | failure        | The project couldn't be made or read. Say why in New project, keep what was typed, and offer Make it again.       | form.status is "REFUSED" |
    And it calls its providers
      | step   | provider                      | kind       | takes                     | spec                          | what it is asked for                                                                       |
      | form   | ide-js                        | module     | project-start-request.v1  | ide-js                        | Draw New project: its name, what it starts from, where each start opens, and Create with what it waits for. |
      | make   | arrange-agent-conversation    | capability | project-start-request.v1  | arrange-agent-conversation    | Make the project, its id issued by identity.                                               |
      | convert | convert-estate-capabilities  | capability | project-start-request.v1  | convert-estate-capabilities   | Convert the estate capabilities selected, and those they call, into the project's files.   |
      | reached | run-reads                     | module | project-start-request.v1 | workbench/js/reads.js runRead | Name every capability the run reached, from the run's kept events and graphs. Reading admits no run. |
      | keep   | send-agent-message            | capability | project-start-request.v1  | send-agent-message            | Keep the project's files.                                                                  |
      | read   | read-public-source-repository | capability | project-start-request.v1  | read-public-source-repository | Read the public repository at its commit into the project, every file pinned by digest.     |
      | listed | list-agent-conversations | capability | project-start-request.v1 | list-agent-conversations | List the engineer's projects. |
      | choose | estate-circuits | platform | project-start-request.v1 | /workspace/circuits | List the estate's capabilities, each at its revision. |
      | saved | read-agent-project | capability | project-start-request.v1 | read-agent-project | Read a project back as it was kept. |
      | file | read-public-source-file | capability | project-start-request.v1 | read-public-source-file | Read one file at the repository's commit. |
      | index | host-catalog-index | platform | project-start-request.v1 | /workspace/host-catalog/index | List the commands the catalogue publishes. Reading starts none of them. |

  @scenario:one-way-in @providers:ide-js,list-agent-conversations
  Scenario: Project code offers one way to start a project
    Given the engineer opens Project code with no project chosen
    When the page draws the chooser
    Then Project code shows the engineer's projects and one New project: its name, what it starts from, and Create

  @scenario:start-software @providers:ide-js,arrange-agent-conversation
  Scenario: New software opens in Build
    Given the engineer has named a new project, chosen New software and how its user reaches it
    When the engineer presses Create
    Then identity makes the project, and it opens in Build, empty but for its manifest

  @scenario:start-repository @providers:ide-js,read-public-source-repository,arrange-agent-conversation,host-catalog-index,read-public-source-file,send-agent-message,list-agent-conversations
  Scenario: A GitHub repository opens in Transform
    Given the engineer has chosen A GitHub repository and entered its address
    When the engineer presses Create
    Then the repository is read at its commit into a project named after it, and it opens in Transform

  @scenario:reuse-saved-page @providers:ide-js,read-public-source-repository,arrange-agent-conversation,send-agent-message,read-public-source-file,read-agent-project
  Scenario: Open a library with the page I already made for it
    Given the repository has no page of its own, and I keep a project with its name
    When I leave Reuse my saved page checked and press Create
    Then my page joins the new project only when its library matches the repository's files exactly
    And my saved drawings stay in the project they belong to
    And without a match the repository opens alone

  @scenario:select-shown @providers:ide-js
  Scenario: Select every capability my search shows
    Given I choose Estate capabilities and my search shows several
    When I press Select the shown
    Then every capability shown is selected
    And those I selected before stay selected
    And pressing it again clears only the ones shown

  @scenario:start-estate @providers:ide-js,convert-estate-capabilities,arrange-agent-conversation,send-agent-message,estate-circuits,read-agent-project
  Scenario: Convert several estate capabilities into one project
    Given I choose Estate capabilities and name my project
    When I search, select one or more capabilities and press Create
    Then one project keeps each one's canonical Gherkin, SEJ and fixtures, exactly as the estate has them
    And every capability they call by name is in the project too, with the capability that calls it
    And each one keeps its revision and the digests of its Gherkin and its SEJ
    And Explorer opens them without running them

  @scenario:name-estate-gaps @providers:ide-js,convert-estate-capabilities
  Scenario: Name what a converted capability is missing
    Given a capability I select has no Gherkin of its own, a scenario nothing runs, or a call it chooses while it runs
    When the project opens
    Then the project names the capability and says what is missing
    And its SEJ is still in the project, and every scenario it can run opens
    And nothing is written in place of its Gherkin

  @scenario:nothing-converted @providers:ide-js,convert-estate-capabilities
  Scenario: Make no project when nothing can be converted
    Given none of the capabilities I select has a scenario to run
    When I press Create
    Then New project says why for each one
    And no project is made

  @scenario:reopen-estate @providers:ide-js
  Scenario: Keep a project on the revisions I chose
    Given the estate has changed since I created the project
    When I reopen the project
    Then it opens the Gherkin, SEJ and fixtures it keeps
    And I can debug every capability in it without reading the estate
    And a kept file that no longer matches its digest is named

  @scenario:start-run @providers:ide-js,run-reads,convert-estate-capabilities,arrange-agent-conversation,send-agent-message,estate-circuits,read-agent-project
  Scenario: A run's capabilities become one project
    Given I choose A run, name my project and enter a run's id
    When I press Create
    Then the run's kept evidence names every capability the run reached
    And one project keeps each reached estate capability's canonical Gherkin, SEJ and fixtures, exactly as the estate has them
    And every capability they call by name is in the project too, with the capability that calls it
    And scenarios/estate.json records the run the project was made from

  @scenario:start-run-ui @providers:ide-js,run-reads,convert-estate-capabilities,arrange-agent-conversation,send-agent-message,estate-circuits,read-agent-project
  Scenario: Start a user interface from a run
    Given I choose A run and name my project
    And I enter the run ID or paste its Live circuit or Experience link
    And I select Create a user interface
    When I press Create
    Then one project opens in Build with User interface selected
    And the run experience is the application's user interface
    And Create generates the application sources without asking for a second project
    And Estate capabilities opens the run's converted circuits
    And reopening the project keeps both workspaces
    And the project records only the run ID from the link

  @scenario:source-run @providers:ide-js
  Scenario: Follow a converted project back to its run
    Given I open project.json in Estate capabilities for a project made from a run
    When I follow Source run
    Then Explorer opens the recorded run in the estate

  @scenario:invalid-run-link @providers:ide-js
  Scenario: Wait for one run ID
    Given I choose A run and name my project
    When I paste an Explorer link with no run ID or more than one run ID
    Then Create waits for a run ID or Explorer link
    And no project is made

  @scenario:name-run-gaps @providers:ide-js,run-reads,convert-estate-capabilities,estate-circuits
  Scenario: Name what the run reached that the estate does not list
    Given the run reached a capability the estate's catalogue does not list plainly
    When the project opens
    Then the project names the capability and says what is missing
    And nothing is written in its place

  @scenario:run-reads-nothing @providers:ide-js,run-reads,estate-circuits
  Scenario: Make no project when the run cannot name a capability
    Given the run cannot be read, or it reached no capability the estate lists
    When I press Create
    Then New project says why and keeps what was typed
    And no project is made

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

  @scenario:start-departs @providers:ide-js
  Scenario: Name what doesn't hold before anything is made
    Given what I typed breaks the request's contract, such as a name longer than 80 characters
    When I press Create
    Then New project names what doesn't hold
    And what I typed stays in the form
    And no project is made
