@capability:contribute-native-rule.v1
Feature: Turn a rule in the engineer’s own code into a capability
  As an engineer
  I want to turn a rule I wrote into a capability without writing it again
  So that other projects can use the same rule.

  The engineer’s method is the source and the rule reader never changes it. Each branch that answers an outcome is read by the language’s profile into that outcome’s condition in SEJ, under a canonical feature that says what the rule is for. A branch that uses something the profile doesn’t name is left unread, at its exact range, and the answer counts it. Every other statement stays in the method. What is already in the catalogue is tried on the engineer’s cases first, so a rule is extracted only when nothing fits.

  Background:
    Given the input rule-extraction-request.v1
      | field    | type   | what it is                                     | schema                                                                            |
      | project  | string | The project the rule is written in, by its id. | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                 |
      | file     | string | The file that holds the rule.                  | {"type":"string","minLength":1,"maxLength":300}                                   |
      | lines    | array  | The first and last line of its method.         | {"type":"array","minItems":2,"maxItems":2,"items":{"type":"integer","minimum":1}} |
      | language | string | The language it is written in.                 | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                              |
    When Read each branch of the engineer’s method into SEJ and account for every statement in it.
    Then it ends at one of its outcomes in rule-extraction-result.v1
      | outcome   | classification | what it means                                                                        | decided by                 |
      | EXTRACTED | success        | Every branch is in SEJ and every other statement is listed as staying in the method. | read.status is "EXTRACTED" |
      | UNREAD    | failure        | A branch can’t be read yet. The answer names its range and why.                      | read.status is "UNREAD"    |
    And it calls its providers
      | step    | provider          | kind       | takes                                                                | spec              | what it is asked for                                                                               |
      | compare | find-capability   | capability | rule-extraction-request.v1                                           | find-capability   | Try the closest capability on the engineer’s cases and name what it asks for that they don’t hold. |
      | read    | read-native-rule  | capability | rule-extraction-request.v1                                           | read-native-rule  | Read each branch into SEJ by the language’s profile, or answer the range it can’t read.            |
      | show    | native-project-js | module     | capability-candidates.v1, rule-reading.v1, rule-extraction-result.v1 | native-project-js | Keep the method, the canonical feature, the SEJ and the circuit in view and in step.               |

  @scenario:write-rule @providers:native-project-js
  Scenario: Write the rule
    Given the engineer’s application has to decide something
    When they write the decision in their own language
    Then the code workspace keeps it in their file, one branch for each answer

  @scenario:compare-reuse @providers:find-capability,native-project-js
  Scenario: Try what already exists
    Given a capability in the catalogue looks close
    When the capability finder tries it on the engineer’s own cases
    Then the code workspace shows what it needs that those cases don’t hold

  @scenario:extract-rule @providers:read-native-rule,native-project-js
  Scenario: Extract the rule
    Given nothing that exists fits
    When the rule reader reads each branch of the method
    Then the code workspace draws its circuit, with the SEJ before and after

  @scenario:find-unread @providers:native-project-js
  Scenario: Go to what wasn’t converted
    Given the rule reader left a branch unread
    When the engineer goes to it
    Then the code workspace marks the exact characters and counts the branches left

  @scenario:rewrite-branch @providers:read-native-rule,native-project-js
  Scenario: Rewrite that branch
    Given the engineer writes the branch another way
    When the rule reader reads the method again
    Then the code workspace shows every branch in SEJ

  @scenario:follow-outcome @providers:native-project-js
  Scenario: Follow one outcome through them all
    Given a rule now has a method and a circuit
    When the engineer selects an outcome on the circuit
    Then the code workspace lights its line and opens its scenario and SEJ

  @scenario:keep-native @providers:native-project-js
  Scenario: Leave the rest where it is
    Given a statement in the method decides nothing
    When the engineer keeps it there
    Then the code workspace accounts for every line of the method

  @scenario:rule-savings @providers:native-project-js
  Scenario: See what extracting it saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
