Feature: List the active API capabilities
  Scenario: The signed-in catalogue operator opens the list
    Given the pointer names a catalogue generation
    When the operator requests the catalogue index
    Then the response identifies that digest, generation and parent
    And it lists every capability by namespace, ID and document digest
    And it identifies the target, method, path and callers of each route
    And it reads no capability documents and returns no fixture bodies

  Scenario: The caller is not the operator or the request is nested
    When the caller requests the catalogue index
    Then the manifest is not requested and no catalogue data is returned

  Scenario: The manifest cannot be read
    When the operator requests the catalogue index
    Then the response identifies the missing catalogue and supplies no entries
