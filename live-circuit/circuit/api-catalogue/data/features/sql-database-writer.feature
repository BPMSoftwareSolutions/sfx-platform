@capability:sql-database-writer @status:proposed-for-review
Feature: A parameterised statement writes to a database and answers the rows it changed
  As a capability that writes an order's row and reserves its stock
  I want a parameterised statement run against a database, in a unit when one is named
  So that the rows it changed come back, or the unit is rolled back

  Run a parameterised INSERT, UPDATE or DELETE against a database, in a unit when one is named, and answer the rows it changed.

  Background:
    Given the input sql-database-writer-request.v1
      | field      | type   | what it is                                   | schema |
      | database   | string | The database it writes to                    |        |
      | statement  | string | The parameterised INSERT, UPDATE or DELETE   |        |
      | parameters | object | Each parameter's value                       |        |
      | unit       | string | The unit of work it joins, when one is named |        |
    When the statement is run through the SQL Server write port
    Then it ends at one of its outcomes in sql-database-writer-result.v1
      | outcome     | classification | what it means                                                   | decided by |
      | REFUSED     | failure        | The port refused the statement.                                 |            |
      | ROLLED_BACK | failure        | The unit it joined was rolled back, so nothing it wrote stands. |            |
      | WRITTEN     | success        | The statement ran, and the rows it changed are answered.        |            |
    And it calls its providers
      | step  | provider                             | kind     | takes                                 | spec | what it is asked for                                                 |
      | write | sfx-sqlserver-write-provider-port.v1 | platform | database, statement, parameters, unit |      | the statement run with its parameters, in its unit when one is named |

  @scenario:written @status:proposed-for-review
  Scenario: Two units are reserved for an order
    Given an UPDATE that reserves two of A-100 for order 1042
    When it is run in that order's unit
    Then one row changes
    And it ends WRITTEN

    Examples: the fixtures that prove it
      | fixture                                            |
      | api-catalogue-maintenance/agent-authoring#authored |
