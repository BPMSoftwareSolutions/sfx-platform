@capability:compare-kernel-evidence @status:proposed-for-review
Feature: Compare the kernels’ evidence
  As the verify capability
  I want a capability's scenarios run on every kernel and each kernel's evidence kept in one shape
  So that I can tell whether the kernels agree

  Run a capability’s scenarios on each kernel, keep each kernel’s observation in one shape with its input, outcome, value and runtime, and select comparable when every kernel’s outcome agrees.

  Background:
    Given the input compare-kernel-evidence-request.v1
      | field        | type   | what it is                                        | schema                                                                           |
      | capabilityId | string | The capability whose scenarios run on each kernel | {"type":"string","pattern":"^[a-z][a-z0-9-]*$"}                                  |
      | kernels      | array  | The kernels it runs on                            | {"type":"array","minItems":1,"items":{"enum":["csharp","java","node","python"]}} |
    When the scenarios run on each kernel, and each observation is mapped into one shape
    Then it ends at one of its outcomes in compare-kernel-evidence-result.v1
      | outcome    | classification | what it means                                                                                              | decided by |
      | COMPARABLE | success        | Every kernel ended at the same outcome, and each one’s observation is kept in one shape.                   |            |
      | DIFFERS    | failure        | A kernel ended at another outcome, so the observations are kept side by side and the kernels do not agree. |            |
    And it calls its providers
      | step     | provider                 | kind       | takes                 | spec                     | what it is asked for                                                          |
      | evidence | verify-provider-scenario | capability | capabilityId, kernels | verify-provider-scenario | the capability's scenarios run on each kernel, with what each kernel observed |

  @scenario:comparable @status:proposed-for-review
  Scenario: Every kernel ends alike
    Given pickup availability run on C#, Java, Node and Python
    When each kernel's observation is mapped into one shape
    Then it ends COMPARABLE

    Examples: the fixtures that prove it
      | fixture                                 |
      | Pickup availability on all four kernels |

  @scenario:differs @status:proposed-for-review
  Scenario: A kernel that ends elsewhere is kept side by side
    Given the same capability with one kernel ending at another outcome
    When each kernel's observation is mapped into one shape
    Then it ends DIFFERS

    Examples: the fixtures that prove it
      | fixture                                              |
      | Pickup availability with one kernel ending elsewhere |
