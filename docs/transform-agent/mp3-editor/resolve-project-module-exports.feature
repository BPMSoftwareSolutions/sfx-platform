@capability:resolve-project-module-exports
Feature: Open a project with shared library values
  As a project engineer
  I want each import resolved to the export that owns it
  So that my modules share one value and my project can open.

  A library can export a value, a constant or a function and has no page controller.
  Each import is matched to its owner by digest and name.
  A contract the page is missing is named, never added.

  Background:
    Given the input resolve-project-module-exports-request.v1
      | field | type | what it is | schema |
      | project | string | The project the modules belong to. | {"type":"string","pattern":"^[0-9a-f-]{36}$"} |
      | digest | string | The digest of the module graph the project keeps. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"} |
      | libraries | array | The libraries whose exports I inspect. | {"type":"array","minItems":1,"items":{"type":"string","minLength":1}} |
      | target | object | The page the project opens in and what it permits. | {"type":"object","required":["id","digest","actions"],"properties":{"id":{"type":"string"},"digest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"actions":{"type":"array","items":{"type":"string"}}},"additionalProperties":false} |
    When I inspect the import in its caller
    Then it ends at one of its outcomes in resolve-project-module-exports-result.v1
      | outcome | classification | what it means | decided by |
      | LINKED | success | I see the exact export, its lifetime and every checked consumer. | resolve.status is "LINKED" |
      | GRAPH_UNAVAILABLE | failure | I see that the module graph could not be read by its digest. | resolve.status is "GRAPH_UNAVAILABLE" |
      | EXPORT_MISSING | failure | I see each import that no library exports. | resolve.status is "EXPORT_MISSING" |
      | STALE_IMPORT | failure | I see each import that names an older revision of its library. | resolve.status is "STALE_IMPORT" |
      | ORDER_UNPROVED | failure | I see each import whose library is not ready before its caller. | resolve.status is "ORDER_UNPROVED" |
      | TARGET_UNSUPPORTED | failure | I see the exact contract the page is missing. | resolve.status is "TARGET_UNSUPPORTED" |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | read | project-store | capability | project, digest | project-store | Read the module graph by its digest. |

  @scenario:linked @providers:project-store
  Scenario: Open a project with shared library values
    Given my entry imports a value and a function from libraries with no page controller
    When I inspect the import in its caller
    Then I see the exact export, its lifetime and every checked consumer

  @scenario:graph-unavailable @providers:project-store
  Scenario: Learn that the module graph is missing
    Given the project keeps no module graph with that digest
    When I inspect the import in its caller
    Then I see that the module graph could not be read by its digest

  @scenario:export-missing @providers:project-store
  Scenario: Find an import that no library exports
    Given my caller imports a name its library does not export
    When I inspect the import in its caller
    Then I see each import that no library exports

  @scenario:stale-import @providers:project-store
  Scenario: Find an import of an older revision
    Given a library changed after its caller was read
    When I inspect the import in its caller
    Then I see each import that names an older revision of its library

  @scenario:order-unproved @providers:project-store
  Scenario: Find a library that is not ready in time
    Given a library opens after a caller that imports it
    When I inspect the import in its caller
    Then I see each import whose library is not ready before its caller

  @scenario:target-unsupported @providers:project-store
  Scenario: Find what the page is missing
    Given my caller needs something the page does not permit
    When I inspect the import in its caller
    Then I see the exact contract the page is missing
