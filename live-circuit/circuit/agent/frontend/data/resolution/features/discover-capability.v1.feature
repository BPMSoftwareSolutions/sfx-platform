@capability:discover-capability.v1
Feature: Find a capability from the code that needs it
  As an engineer
  I want to find a capability from the line that needs it
  So that I can choose one by what it does and who may call it.

  The engineer writes what they need in plain words where the call goes. The capability finder searches four sources: the SEJ open in this workspace, the other projects they may read, the API capability catalogue and the estate. Every match is an identity at a version, so two with the same name are never confused. What it takes, answers, asks for and changes is read from its contract, and a usage is a line of another project that calls it. Choosing one writes nothing yet.

  Background:
    Given the input capability-search-request.v1
      | field    | type   | what it is                                 | schema                                                                                                                      |
      | words    | string | What the engineer typed, in plain words.   | {"type":"string","minLength":1,"maxLength":300}                                                                             |
      | language | string | The language of the file the call goes in. | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                                        |
      | scopes   | array  | The sources to search.                     | {"type":"array","minItems":1,"uniqueItems":true,"items":{"type":"string","enum":["local","projects","catalogue","estate"]}} |
    When Find the capabilities that do what the engineer typed and show each one’s contract before they choose.
    Then it ends at one of its outcomes in capability-selection.v1
      | outcome     | classification | what it means                                       | decided by                     |
      | SELECTED    | success        | The engineer chose one capability at one version.   | choose.status is "SELECTED"    |
      | UNMATCHED   | success        | No capability does what they asked for.             | choose.status is "UNMATCHED"   |
      | UNAVAILABLE | failure        | A source couldn’t be searched. The answer names it. | choose.status is "UNAVAILABLE" |
    And it calls its providers
      | step   | provider          | kind       | takes                        | spec              | what it is asked for                                                                      |
      | find   | find-capability   | capability | capability-search-request.v1 | find-capability   | Search every source in scope for the words and answer each match by identity and version. |
      | choose | native-project-js | module     | capability-candidates.v1     | native-project-js | Take the words at the caret, show each match’s contract and keep the one chosen.          |

  @scenario:search-at-caret @providers:find-capability,native-project-js
  Scenario: Search from the caret
    Given the engineer types what they need where the call goes
    When the capability finder searches every source for it
    Then the code workspace lists each match by identity and version

  @scenario:narrow-sources @providers:find-capability,native-project-js
  Scenario: Narrow the sources
    Given matches come from more than one source
    When the engineer turns two of them off in the capability finder
    Then the code workspace lists only what the others hold

  @scenario:resolve-same-name @providers:find-capability,native-project-js
  Scenario: Tell two with the same name apart
    Given two matches have the same name
    When the engineer opens each one in the capability finder
    Then the code workspace shows what that version takes and answers

  @scenario:inspect-authority @providers:native-project-js
  Scenario: See what it asks for
    Given calling it needs an authority
    When the engineer opens its authority
    Then the code workspace shows who grants it and what every call changes

  @scenario:inspect-provider @providers:native-project-js
  Scenario: See what it calls
    Given its circuit stands beside the code
    When the engineer opens one of the providers it calls
    Then the code workspace shows what that step sends, in SEJ

  @scenario:inspect-usage @providers:native-project-js
  Scenario: See it used
    Given another project already calls it
    When the engineer opens that usage
    Then the code workspace shows the file and the line that makes the call

  @scenario:search-elsewhere @providers:find-capability,native-project-js
  Scenario: Search for something else
    Given some of the work is outside the engineer’s own application
    When the capability finder searches for it the same way
    Then the code workspace shows the authority each match asks for

  @scenario:choose-capability @providers:find-capability,native-project-js
  Scenario: Choose one
    Given the engineer has compared the matches
    When they choose one at its version in the capability finder
    Then the code workspace keeps its identity and revision for this project

  @scenario:find-savings @providers:native-project-js
  Scenario: See what finding it this way saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
