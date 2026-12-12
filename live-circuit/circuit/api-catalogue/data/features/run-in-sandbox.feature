@capability:run-in-sandbox @status:proposed-for-review
Feature: A file runs in its own language on each of its examples, sandboxed, and what each did is kept
  As a coding agent checking code it was handed
  I want the file run in its own language on each of its examples, with no network
  So that what each example returned or raised is kept, held by the file's digest and the runtime that ran it

  Run a file in its own language on each example with no network, every call outside it answered by the example, and keep what each example returned or raised under the digest of the file and the runtime that ran it.

  Background:
    Given the input run-in-sandbox-request.v1
      | field      | type              | what it is                                                               | schema                                                                                     |
      | file       | string (optional) | The file to run, by its name                                             | {"type":"string","pattern":"^[A-Za-z0-9_.-]+$"}                                            |
      | sha256     | string (optional) | The file's digest, which holds it to exactly this code                   | {"type":"string","minLength":1}                                                            |
      | language   | string            | The language the file is written in                                      | {"enum":["node","python","csharp","java"]}                                                 |
      | export     | string (optional) | The function the file exports that each example calls                    | {"type":"string","minLength":1}                                                            |
      | examples   | array (optional)  | Each example, its arguments and the answer every outside call gives      | {"type":"array","minItems":1,"items":{"type":"object","required":["id","args","answers"]}} |
      | repository | string (optional) | The repository to run, when it runs a repository's tests                 | {"type":"string","minLength":1}                                                            |
      | folder     | string (optional) | The folder in it the code is in                                          | {"type":"string","minLength":1}                                                            |
      | commit     | string (optional) | The commit the repository is run at                                      | {"type":"string","pattern":"^[0-9a-f]{7,40}$"}                                             |
      | code       | string (optional) | Which code is run: as it was, or as replaced                             | {"enum":["as it was","as replaced"]}                                                       |
      | tests      | array (optional)  | The repository's own tests, each run in place of an example              | {"type":"array","minItems":1,"items":{"type":"object","required":["id"]}}                  |
      | network    | string            | none: nothing it calls leaves the sandbox                                | {"const":"none"}                                                                           |
      | database   | string (optional) | How the application's database is seeded, when it runs as an application | {"type":"string","minLength":1}                                                            |
    When each example is run on the language port with no network, and how each one ended is worked out
    Then it ends at one of its outcomes in run-in-sandbox-result.v1
      | outcome         | classification | what it means                                                               | decided by |
      | INVALID_REQUEST | failure        | The digest is not one the file can be held by, so the port is never called. |            |
      | PORT_FAILED     | failure        | The port could not start the runtime, so nothing ran.                       |            |
      | RAN             | success        | Every example ended, returned or raised, and what each did is kept.         |            |
      | NOT_RUN         | failure        | An example did not end, so the file is not held to what it did.             |            |
    And it calls its providers
      | step  | provider                     | kind     | takes                                                | spec              | what it is asked for                                                                                    |
      | run   | sfx-api-run-language-port.v1 | platform | language, entry, digest, arguments, network, answers | run-language-port | each example run in the file's own language with no network, every outside call answered by the example |
      | tests | sfx-api-run-language-port.v1 | platform |                                                      | run-language-port | each of the repository's tests run in its own language with no network                                  |

  @scenario:ran @status:proposed-for-review
  Scenario: Every example ends, so the run is kept
    Given the triage file in Node, held by its digest, with its eight examples
    When each example is run on the language port
    Then seven return and one raises a type error
    And it ends RAN

    Examples: the fixtures that prove it
      | fixture                               |
      | The triage file on its eight examples |

  @scenario:not-run @status:proposed-for-review
  Scenario: An example that never ends leaves the file unheld
    Given the same file with one example that times out
    When each example is run on the language port
    Then it ends NOT_RUN

    Examples: the fixtures that prove it
      | fixture                    |
      | An example that never ends |

  @scenario:repository-tests @status:proposed-for-review
  Scenario: A repository's own tests run on its code, as it was or as replaced
    Given a repository at a commit, with the tests it keeps
    When each test is run in the repository's language with no network
    Then every test ends
    And it ends RAN

    Examples: the fixtures that prove it
      | fixture                                        |
      | The live circuit's tests on its code as it was |

  @scenario:application @status:proposed-for-review
  Scenario: A repository runs as its own application on each example
    Given a service's archive held by its digest, its database seeded from each example
    When each example is sent to it with no network
    Then every example answers
    And it ends RAN

    Examples: the fixtures that prove it
      | fixture                                          |
      | The warehouse service run as its own application |

  @scenario:invalid-request @status:proposed-for-review
  Scenario: A digest the file can't be held by ends before the port is called
    Given the triage file with its digest pasted with its sha256: prefix
    When the digest is read
    Then the port is never called
    And it ends INVALID_REQUEST

    Examples: the fixtures that prove it
      | fixture                           |
      | The digest pasted with its prefix |

  @scenario:port-failed @status:proposed-for-review
  Scenario: A runtime the port can't start leaves nothing run
    Given the port answers that it could not start the runtime
    When each example is run on the language port
    Then no example ran
    And it ends PORT_FAILED

    Examples: the fixtures that prove it
      | fixture                          |
      | The port can't start its runtime |

  @slo:run-time
  Scenario: its run-time service level is met
    Given the service level:
      | SLI                                                             | SLO target                    | baseline | measures |
      | p95 time of the run step, from its request to the port's answer | under 30 s for eight examples | proposed | step:run |
