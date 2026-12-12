@capability:verify-capability-evolution
Feature: Verify capability evolution
  As caller
  I want Verify, from the cited runs, that a host capability evolved on one unchanged host.
  So that Verify, from the cited runs, that a host capability evolved on one unchanged host.

  Background:
    Given the input verify-capability-evolution-request.v1
      | field | type | what it is | schema |
    When Verify, from the cited runs, that a host capability evolved on one unchanged host.
    Then it ends at one of its outcomes in capability-evolution-receipt.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step             | provider                          | kind       | takes | spec | what it is asked for |
      | settings         | read-api-host-configuration       | capability |       |      |                      |
      | facts            | sfx-api-delivery-facts-port.v1    | platform   |       |      |                      |
      | collect.read     | read-run-state                    | capability |       |      |                      |
      | collect.decode   | sfx-api-run-trace-port.v1         | platform   |       |      |                      |
      | collect.catalogs | sfx-api-host-catalog-read-port.v1 | platform   |       |      |                      |
      | judge.select     | read-run-trace-chunks             | capability |       |      |                      |
