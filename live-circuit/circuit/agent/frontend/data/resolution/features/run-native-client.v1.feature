@capability:run-native-client.v1
Feature: Build, run and debug the application that calls a capability
  As an engineer
  I want to run my own application against a capability and debug it in both places
  So that I know what each outcome does in my code before anything real happens.

  The project builder compiles the engineer’s client with the call in it. Each case holds an input and the answers its providers recorded, so running one reaches a real outcome and changes nothing. An outcome the client has no code for stops at the line that raised it. A live test is a request of its own: it names the revision, the input, the authority and what it changes, and it runs once, only after the engineer approves it. Every run is kept with the revision it called and whether it was live.

  Background:
    Given the input native-run-request.v1
      | field      | type   | what it is                                  | schema                                                                                                |
      | project    | string | The project that makes the call, by its id. | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                     |
      | capability | string | The capability it calls, by its identity.   | {"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250} |
      | revision   | string | The exact revision it calls, by digest.     | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                   |
      | fixture    | string | The case to run, by its name.               | {"type":"string","minLength":1,"maxLength":120}                                                       |
      | mode       | string | On the case’s recorded answers, or live.    | {"type":"string","enum":["FIXTURE","LIVE"]}                                                           |
    When Build the engineer’s client, run one case of the capability it calls and show what the client does with the outcome.
    Then it ends at one of its outcomes in native-run-result.v1
      | outcome    | classification | what it means                                                 | decided by                 |
      | REACHED    | success        | The run reached an outcome and the client’s own code took it. | run.status is "REACHED"    |
      | UNHANDLED  | failure        | The run reached an outcome the client has no code for.        | run.status is "UNHANDLED"  |
      | UNBUILT    | failure        | The client doesn’t build. Nothing ran.                        | run.status is "UNBUILT"    |
      | UNADMITTED | failure        | A live run wasn’t approved. Nothing ran.                      | run.status is "UNADMITTED" |
    And it calls its providers
      | step  | provider             | kind       | takes                                                                    | spec                 | what it is asked for                                                                   |
      | build | build-native-project | capability | native-run-request.v1                                                    | build-native-project | Compile the project with the call in it and answer what it built.                      |
      | admit | admit-capability-run | platform   | native-run-request.v1                                                    | admit-capability-run | Admit one live run of exactly this revision on exactly this input, once it’s approved. |
      | run   | run-scenario-circuit | platform   | native-run-request.v1, native-build.v1, run-admission.v1                 | run-scenario-circuit | Run the case through the circuit’s kernels and keep every call it made.                |
      | show  | native-project-js    | module     | native-build.v1, run-admission.v1, scenario-run.v1, native-run-result.v1 | native-project-js    | Show each case, the line the client took it on and how every run was made.             |

  @scenario:build-client @providers:build-native-project,native-project-js
  Scenario: Build the client
    Given the project makes the call
    When the project builder builds it
    Then the code workspace lists the cases it can run

  @scenario:run-case @providers:run-scenario-circuit,native-project-js
  Scenario: Run a case
    Given a case holds the answers its providers recorded
    When the scenario runner runs it through the circuit
    Then the code workspace shows the outcome and the line of the client that took it

  @scenario:unhandled-outcome @providers:run-scenario-circuit,native-project-js
  Scenario: Find an outcome nobody handles
    Given the client has no code for one of the outcomes
    When the scenario runner reaches it
    Then the code workspace stops on the engineer’s own line that raised it

  @scenario:step-into-source @providers:native-project-js
  Scenario: Step into the capability
    Given a run stopped on one of the engineer’s own lines
    When they step into the call
    Then the code workspace opens the condition in the circuit that decided the outcome

  @scenario:step-back-out @providers:native-project-js
  Scenario: Step back out
    Given the reason is on the screen
    When they step back out
    Then the code workspace returns to the same line of their file

  @scenario:handle-outcome @providers:build-native-project,run-scenario-circuit,native-project-js
  Scenario: Handle it
    Given their client now says what to do with that outcome
    When the project builder builds it and the scenario runner runs the same case again
    Then the code workspace shows the client’s own message

  @scenario:request-live @providers:admit-capability-run,native-project-js
  Scenario: Ask for a live test
    Given every run so far used recorded answers
    When the engineer asks run admission for a live test
    Then the code workspace shows exactly what would run and runs nothing yet

  @scenario:admit-live @providers:admit-capability-run,run-scenario-circuit,native-project-js
  Scenario: Approve exactly that run
    Given that one run is approved
    When run admission lets it through and the scenario runner runs it once
    Then the code workspace shows the receipt and what changed

  @scenario:tell-runs-apart @providers:native-project-js
  Scenario: Tell kept from new
    Given runs of both kinds are kept
    When the engineer compares them
    Then the code workspace tells the runs on recorded answers from the one that was live

  @scenario:client-savings @providers:native-project-js
  Scenario: See what running it here saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
