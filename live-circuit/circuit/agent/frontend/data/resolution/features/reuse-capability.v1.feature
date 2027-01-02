@capability:reuse-capability.v1
Feature: Use a published capability in another project
  As an engineer
  I want to call a capability somebody else published from my own language
  So that the same rule runs everywhere and nobody writes it twice.

  A published capability is found like any other, by what it does, and pinned at one version. The pin is a revision by digest, so the second project calls exactly what was approved in the first. Its call is written in the second project’s own language by the same binding generator. Its cases run on recorded answers, so proving the reuse changes nothing in the world. Every run keeps the revision it called, and a trace reads them back.

  Background:
    Given the input capability-reuse-request.v1
      | field      | type   | what it is                                 | schema                                                                                                |
      | project    | string | The second project, by its id.             | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                     |
      | language   | string | The language that project is written in.   | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                  |
      | capability | string | The published capability, by its identity. | {"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250} |
      | revision   | string | The exact revision to call, by digest.     | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                   |
    When Call a published capability from a second project at the revision that was approved and prove both answer alike.
    Then it ends at one of its outcomes in capability-reuse-result.v1
      | outcome  | classification | what it means                                                                        | decided by                |
      | REUSED   | success        | The second project called the published revision on every case and ran nothing live. | show.status is "REUSED"   |
      | UNREUSED | failure        | The pin, the call or a case doesn’t hold. The project is as it was.                  | show.status is "UNREUSED" |
    And it calls its providers
      | step  | provider                    | kind       | takes                                                                                                                             | spec                        | what it is asked for                                                         |
      | find  | find-capability             | module     | capability-reuse-request.v1                                                                                                       | find-capability             | Find the published capability at the version and revision its receipt names. |
      | bind  | generate-capability-binding | module     | capability-selection.v1, capability-reuse-request.v1                                                                              | generate-capability-binding | Write its typed call in the project’s own language.                          |
      | build | build-native-project        | capability | binding-change.v1                                                                                                                 | build-native-project        | Compile the second project with the call in it.                              |
      | run   | run-scenario-circuit        | platform   | native-build.v1                                                                                                                   | run-scenario-circuit        | Run each case on recorded answers and keep the revision it called.           |
      | show  | native-project-js           | module     | capability-candidates.v1, binding-change.v1, capability-binding-result.v1, native-build.v1, scenario-run.v1, native-run-result.v1 | native-project-js           | Pin the version, show each run and trace it to the revision published.       |

  @scenario:find-published @providers:find-capability,native-project-js
  Scenario: Find what was published
    Given a second project is written in another language
    When the capability finder searches from its code
    Then the code workspace lists the capability another project published

  @scenario:pin-version @providers:native-project-js
  Scenario: Pin its version
    Given the engineer chose the capability
    When they pin the version they want
    Then the code workspace keeps this project on that one revision

  @scenario:insert-typed-call @providers:generate-capability-binding,native-project-js
  Scenario: Insert its typed call
    Given the project is pinned to one revision
    When the binding generator writes its call in this project’s language
    Then the code workspace puts it where the engineer typed what they needed

  @scenario:run-reused-cases @providers:build-native-project,run-scenario-circuit,native-project-js
  Scenario: Run its cases
    Given its cases came with the capability
    When the project builder finishes and the scenario runner runs them
    Then the code workspace shows the answers the first project’s method gives

  @scenario:trace-revision @providers:native-project-js
  Scenario: Trace both runs
    Given each run kept the revision it called
    When the engineer traces them
    Then the code workspace shows one revision behind both and nothing run live

  @scenario:see-languages @providers:generate-capability-binding,native-project-js
  Scenario: See it in other languages
    Given other projects are written in other languages
    When the binding generator writes its call for each of them
    Then the code workspace shows every line they’d get at the same revision

  @scenario:reuse-savings @providers:native-project-js
  Scenario: See what reusing it saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
