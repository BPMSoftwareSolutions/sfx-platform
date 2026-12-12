@capability:generate-executive-financial-report-v5
Feature: Generate executive financial report v5
  As caller
  I want the executive financial report, composed of the fifteen capabilities of run 321bffd5, each bound as a provider
  So that the executive financial report, composed of the fifteen capabilities of run 321bffd5, each bound as a provider

  the outcome of read-dsl-authoring-fingerprint, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v5-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When the executive financial report, composed of the fifteen capabilities of run 321bffd5, each bound as a provider
    Then it ends at one of its outcomes in generate-executive-financial-report-v5-result.v1
      | outcome | classification | what it means | decided by |
      | READ    | success        |               |            |
    And it calls its providers
      | step               | provider                                 | kind      | takes | spec | what it is asked for |
      | c1-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c1-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c1-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c1-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c1                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c2-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c2-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c2-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c2-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c2                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c3-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c3-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c3-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c3-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c3                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c4-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c4-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c4-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c4-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c4                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c5-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c5-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c5-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c5-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c5                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c6-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c6-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c6-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c6-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c6                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c7-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c7-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c7-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c7-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c7                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c8-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c8-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c8-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c8-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c8                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c9-vault           | sfx-vault-file-host                      | platform  |       |      |                      |
      | c9-credential      | sfx-estate-database-credential           | platform  |       |      |                      |
      | c9-open            | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c9-compose         | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c9                 | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c10-vault          | sfx-vault-file-host                      | platform  |       |      |                      |
      | c10-credential     | sfx-estate-database-credential           | platform  |       |      |                      |
      | c10-open           | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c10-compose        | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c10                | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c11-vault          | sfx-vault-file-host                      | platform  |       |      |                      |
      | c11-credential     | sfx-estate-database-credential           | platform  |       |      |                      |
      | c11-open           | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c11-compose        | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c11                | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c12-vault          | sfx-vault-file-host                      | platform  |       |      |                      |
      | c12-credential     | sfx-estate-database-credential           | platform  |       |      |                      |
      | c12-open           | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c12-compose        | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c12                | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c13-vault          | sfx-vault-file-host                      | platform  |       |      |                      |
      | c13-credential     | sfx-estate-database-credential           | platform  |       |      |                      |
      | c13-open           | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c13-compose        | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c13                | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c14-vault          | sfx-vault-file-host                      | platform  |       |      |                      |
      | c14-credential     | sfx-estate-database-credential           | platform  |       |      |                      |
      | c14-open           | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c14-compose        | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c14                | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | c15-vault          | sfx-vault-file-host                      | platform  |       |      |                      |
      | c15-credential     | sfx-estate-database-credential           | platform  |       |      |                      |
      | c15-open           | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | c15-compose        | sfx-estate-database-run-statement        | statement |       |      |                      |
      | c15                | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | outcome-vault      | sfx-vault-file-host                      | platform  |       |      |                      |
      | outcome-credential | sfx-estate-database-credential           | platform  |       |      |                      |
      | outcome-open       | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | outcome            | sfx-estate-database-run-statement        | statement |       |      |                      |
