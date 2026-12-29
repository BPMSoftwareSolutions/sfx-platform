@capability:edit-circuit-in-language.v1
Feature: Edit a circuit expression in its language
  As an engineer
  I want to edit an SEJ expression in a language I use and debug the change on the same circuit
  So that I see exactly which scenario changes before I accept an edit.

  The feature owns the obligation and the circuit owns its executable meaning. A language profile, kept by digest, writes the circuit’s SEJ as source in a language the engineer reads and reads an edited expression back into SEJ, by rule and never by a model: an expression nobody edits reads back to the SEJ it came from, and a construct the profile doesn’t name is refused at its range. Every check is made on one revision and one profile, the revision pinning the feature, circuit, bindings and fixtures by digest. A draft runs nothing on its own: the scenario runner replays it on every fixture with the answers its providers recorded, and a request no recording matches is unanswered. The projection verifier works each expression out by the language’s own rules beside the kernel’s and names the first pointer where they differ. A provider the feature doesn’t declare is declared in the feature first. Only an accepted SEJ change advances the working revision, and only while that revision is the one it was verified on. Assembly stays a separate action.

  Background:
    Given the input circuit-language-edit-request.v1
      | field    | type   | what it is                                                      | schema                                               |
      | revision | string | The working revision it starts from, by digest.                 | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}  |
      | circuit  | string | The circuit within that revision, by its id.                    | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"} |
      | pointer  | string | The expression selected, by its named SEJ pointer.              | {"type":"string","pattern":"^/","maxLength":200}     |
      | profile  | string | The language profile it is written and read back by, by digest. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}  |
    When Write one expression in a language the engineer reads, check the edit against its feature and fixtures, and apply only the change the engineer accepts.
    Then it ends at one of its outcomes in circuit-language-edit-result.v1
      | outcome   | classification | what it means                                                                     | decided by                  |
      | APPLIED   | success        | The accepted change made a new working revision of the same circuit.              | apply.status is "APPLIED"   |
      | UNCHANGED | success        | The draft was discarded, or it reads back to the SEJ it came from.                | apply.status is "UNCHANGED" |
      | REFUSED   | failure        | A check failed. The editor names which, and the working revision stays as it was. | apply.status is "REFUSED"   |
    And it calls its providers
      | step    | provider                     | kind       | takes                                                                                                                                        | spec                         | what it is asked for                                                                            |
      | project | project-sej-expression       | capability | circuit-language-edit-request.v1, circuit-language-edit-result.v1                                                                            | project-sej-expression       | Write the circuit in the profile’s language, with a map from each range to its SEJ pointer.     |
      | edit    | sej-editor                   | module     | scenario-run.v1, debug-pause.v1, expression-projection.v1, expression-change.v1, expression-verification.v1, circuit-language-edit-result.v1 | sej-editor                   | Show the mapped expression and keep the draft apart from the working revision.                  |
      | read    | read-expression-into-sej     | capability | expression-draft.v1, expression-projection.v1                                                                                                | read-expression-into-sej     | Parse and type check the draft by the profile and answer one SEJ edit, or the range it refuses. |
      | run     | run-scenario-circuit         | platform   | working-project.v1, debug-session.v1, expression-change.v1                                                                                   | run-scenario-circuit         | Replay the candidate on every fixture with the answers its providers recorded.                  |
      | compare | verify-expression-projection | capability | expression-projection.v1, expression-change.v1, scenario-run.v1                                                                              | verify-expression-projection | Work the expression out by the language’s rules beside the kernel’s on every fixture’s input.   |
      | apply   | apply-circuit-edit           | capability | circuit-language-edit-request.v1, expression-change.v1, expression-verification.v1, edit-decision.v1                                         | apply-circuit-edit           | Apply only the accepted change whose evidence and starting revision still hold.                 |

  @scenario:read-projection @providers:project-sej-expression,sej-editor
  Scenario: Read an expression in the engineer’s language
    Given the engineer selects an SEJ expression in a circuit
    When the language projector writes the circuit in the language the engineer picks
    Then the project editor highlights the range that expression maps to

  @scenario:preserve-identity @providers:read-expression-into-sej,sej-editor
  Scenario: Read the projection back with no edit
    Given nothing in the projected source has changed
    When the expression reader reads it back into SEJ
    Then the project editor reports it unchanged on the circuit’s original digest

  @scenario:replay-recorded @providers:run-scenario-circuit,sej-editor
  Scenario: Debug a recorded answer without calling its provider
    Given a fixture holds the answer each provider gave when it was recorded
    When the scenario runner replays it to a breakpoint
    Then the project editor shows each recorded answer beside the expression reading it

  @scenario:review-change @providers:read-expression-into-sej,sej-editor
  Scenario: Review one change as SEJ
    Given the engineer edits one expression in the projected source
    When the expression reader reads the edit into SEJ
    Then the project editor shows the SEJ before and after

  @scenario:missing-answer @providers:run-scenario-circuit,sej-editor
  Scenario: Stop at a call no recording answers
    Given a provider’s request matches no answer its fixture recorded
    When the scenario runner reaches that call
    Then the project editor shows it unanswered, as a failed check

  @scenario:discard-change @providers:sej-editor,apply-circuit-edit
  Scenario: Discard a draft
    Given the engineer has reviewed the change
    When the engineer discards the draft in the project editor
    Then the edit applier reports it unchanged on the circuit’s original digest

  @scenario:reject-unsupported @providers:read-expression-into-sej,sej-editor
  Scenario: Refuse a construct the profile doesn’t name
    Given the draft calls something outside the language’s profile
    When the expression reader comes to that call
    Then the project editor marks its range and refuses the draft

  @scenario:protect-feature @providers:read-expression-into-sej,sej-editor
  Scenario: Keep a new provider out of an expression edit
    Given a draft reads a provider the feature doesn’t declare
    When the expression reader checks the step it names
    Then the project editor asks the engineer to declare the provider in the feature first

  @scenario:missed-outcome @providers:run-scenario-circuit,sej-editor
  Scenario: Find the outcome a fixture missed
    Given a fixture reaches the end of the circuit without an outcome
    When the scenario runner reports it failed and the engineer opens it
    Then the project editor shows the values each outcome’s condition tested

  @scenario:compare-values @providers:verify-expression-projection,sej-editor
  Scenario: Find where the language and SEJ disagree
    Given the source and its SEJ answer differently on one fixture’s input
    When the projection verifier compares the two at every pointer
    Then the project editor shows both values at the first pointer where they differ

  @scenario:hold-failed-draft @providers:apply-circuit-edit,sej-editor
  Scenario: Keep a failing edit out of the working revision
    Given a fixture failed or the two evaluations disagree
    When the engineer accepts the draft and the edit applier checks it
    Then the project editor refuses it, naming the failing fixture and expression

  @scenario:refuse-stale @providers:apply-circuit-edit,sej-editor
  Scenario: Keep a newer revision
    Given the project’s revision moved on after the change was verified
    When the engineer accepts the earlier change and the edit applier compares revisions
    Then the project editor refuses it and shows both revision digests

  @scenario:accept-change @providers:apply-circuit-edit,project-sej-expression,sej-editor
  Scenario: Apply the verified change
    Given every fixture holds and both evaluations agree on the current revision
    When the edit applier applies the accepted change
    Then the language projector rewrites every view the project editor has open

  @scenario:edit-savings @providers:sej-editor
  Scenario: See what editing in a language saved
    Given the edit kept a record of each step
    When the engineer opens the comparison
    Then the project editor counts the work the rules did that nobody did by hand
