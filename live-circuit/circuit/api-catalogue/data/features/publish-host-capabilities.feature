@capability:publish-host-capabilities
Feature: Publish host capabilities
  As caller
  I want Publish immutable host declarations and conditionally activate a verified catalog.
  So that Publish immutable host declarations and conditionally activate a verified catalog.

  Background:
    Given the input publish-host-capabilities-request.v1
      | field | type | what it is | schema |
    When Publish immutable host declarations and conditionally activate a verified catalog.
    Then it ends at one of its outcomes in host-catalog-receipt.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step            | provider                           | kind       | takes | spec | what it is asked for |
      | settings        | read-api-host-configuration        | capability |       |      |                      |
      | facts           | sfx-api-delivery-facts-port.v1     | platform   |       |      |                      |
      | pointer         | sfx-api-host-catalog-read-port.v1  | platform   |       |      |                      |
      | manifests       | sfx-api-host-catalog-read-port.v1  | platform   |       |      |                      |
      | lineage         | sfx-api-host-catalog-read-port.v1  | platform   |       |      |                      |
      | store           | sfx-api-host-catalog-write-port.v1 | platform   |       |      |                      |
      | store-candidate | sfx-api-host-catalog-write-port.v1 | platform   |       |      |                      |
      | documents       | sfx-api-host-catalog-read-port.v1  | platform   |       |      |                      |
      | select.select   | select-api-run-language            | capability |       |      |                      |
      | verify.fixtures | select-api-run-language            | capability |       |      |                      |
      | verify.activate | sfx-api-host-catalog-write-port.v1 | platform   |       |      |                      |
