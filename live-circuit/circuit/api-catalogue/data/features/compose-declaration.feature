@capability:compose-declaration @status:proposed-for-review
Feature: Compose a declaration whole
  As the catalogue's authoring capability
  I want a capability's SEJ compiled and its declaration composed whole
  So that what the estate stores is complete, and named by its digest

  Compile a capability's SEJ against the kernels' operators, compose its declaration whole, mint its digest over the canonical JSON and check every outcome has a selection.

  Background:
    Given the input compose-declaration-request.v1
      | field  | type   | what it is                                                                      | schema                                                                                                                                                                                                                                                                                          |
      | source | object | The capability's SEJ source: its id, revision, given fields, steps and outcomes | {"type":"object","required":["id","revision","given","steps","outcomes"],"properties":{"id":{"type":"string","pattern":"^[a-z][a-z0-9-]*$"},"revision":{"type":"integer","minimum":1},"given":{"type":"array"},"steps":{"type":"array","minItems":1},"outcomes":{"type":"array","minItems":1}}} |
    When the source is compiled, its operators and selections checked, and the declaration composed with its digest
    Then it ends at one of its outcomes in compose-declaration-result.v1
      | outcome      | classification | what it means                                                                                      | decided by |
      | NOT_COMPILED | failure        | An operator in the SEJ is not one the kernels evaluate.                                            |            |
      | INCOMPLETE   | failure        | An outcome has no selection, so nothing could ever select it.                                      |            |
      | COMPOSED     | success        | It compiled and every outcome has a selection: the declaration is composed whole, with its digest. |            |
    And it calls its providers
      | step    | provider                                         | kind     | takes  | spec | what it is asked for                                                      |
      | compile | sda-semantic-execution-graph-compilation-port.v1 | platform | source |      | the source compiled into its execution graph, with every operator it uses |

  @scenario:composed @status:proposed-for-review
  Scenario: A source with every outcome selected is composed whole
    Given the capital intensity source, each outcome with its selection
    When it is compiled and composed
    Then its declaration carries its digest
    And it ends COMPOSED

    Examples: the fixtures that prove it
      | fixture                             |
      | The capital intensity source, whole |

  @scenario:incomplete @status:proposed-for-review
  Scenario: An outcome with no selection leaves it incomplete
    Given the same source with its heavy outcome left unselected
    When it is compiled and composed
    Then it ends INCOMPLETE

    Examples: the fixtures that prove it
      | fixture                                 |
      | The same source, one outcome unselected |

  @scenario:not-compiled @status:proposed-for-review
  Scenario: An operator the kernels don't evaluate stops it
    Given the source written with round, which the kernels don't evaluate
    When it is compiled
    Then it ends NOT_COMPILED

    Examples: the fixtures that prove it
      | fixture                |
      | The source that rounds |
