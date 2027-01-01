@capability:ask-postgres
Feature: Ask the PostgreSQL database a statement and see what it answers
  As an engineer moving sfx-identity to PostgreSQL
  I want one statement run on the declared PostgreSQL data source
  So that I can see what the database answered without ever holding its connection string.

  The statement runs on the connection the vault opens for the data source the request names. The connection string is never part of the request, never part of the answer, and never shown. A statement that answers with rows comes back with those rows; one that changes rows comes back with how many it changed. When the client is not realized, the connection is not made, or the database refuses the statement, that is said plainly and no rows come back.

  Background:
    Given the input ask-postgres-request.v1
      | field      | type    | what it is                                                              | schema                                                              |
      | dataSource | string  | The declared DATA_SOURCE to run on.                                     | {"type":"string","minLength":0,"maxLength":200}                      |
      | statement  | string  | The statement to run.                                                   | {"type":"string","minLength":0,"maxLength":100000}                   |
      | rows       | integer | How many rows to take back; 0 takes every row the statement answered with. | {"type":"integer","minimum":0,"maximum":100000}                   |
    When I ask for the statement to be run
    Then it ends at one of its outcomes in ask-postgres-result.v1
      | outcome     | classification | what it means                                                              | decided by                     |
      | ANSWERED    | success        | The database ran the statement. I see its rows and how many rows it changed. | answer.status is "ANSWERED"    |
      | REFUSED     | failure        | The request named no data source or no statement. Nothing was run.          | answer.status is "REFUSED"     |
      | NOT_RUN     | failure        | The database refused the statement. No rows came back.                      | answer.status is "NOT_RUN"     |
      | UNAVAILABLE | failure        | The client was not realized or the connection was not made.                 | answer.status is "UNAVAILABLE" |
    And it calls its providers
      | step   | provider                             | kind     | takes                        | spec                                 | what it is asked for                                                                           |
      | asked  | sda-authority-transformation-port.v1 | platform | dataSource, statement, rows  | sda-authority-transformation-port.v1 | Check the request names a data source and a statement, and compose what is to be run.          |
      | ran    | sfx-postgres-statement-port.v1       | platform | dataSource, statement, rows  | sfx-postgres-statement-port.v1       | Only when asked.runs is "YES", open the data source's credential and run the statement on it.  |
      | answer | sda-authority-transformation-port.v1 | platform | asked, ran                   | sda-authority-transformation-port.v1 | Say what the database answered, or why the statement was not run.                              |

  @scenario:rows-come-back @providers:sda-authority-transformation-port.v1,sfx-postgres-statement-port.v1
  Scenario: Read rows from the database
    Given the statement asks the database a question it can answer
    When I ask for the statement to be run
    Then I see the rows it answered with

    Examples: the fixtures that prove it
      | fixture              |
      | The database names itself |

  @scenario:rows-changed @providers:sda-authority-transformation-port.v1,sfx-postgres-statement-port.v1
  Scenario: Change rows in the database
    Given the statement changes rows and answers with none
    When I ask for the statement to be run
    Then I see how many rows it changed and no rows

    Examples: the fixtures that prove it
      | fixture           |
      | A table is made   |

  @scenario:statement-refused @providers:sda-authority-transformation-port.v1,sfx-postgres-statement-port.v1
  Scenario: The database refuses the statement
    Given the statement is not one the database will run
    When I ask for the statement to be run
    Then I see that it was not run and no rows

    Examples: the fixtures that prove it
      | fixture                  |
      | A table that is not there |

  @scenario:not-connected @providers:sda-authority-transformation-port.v1,sfx-postgres-statement-port.v1
  Scenario: The database cannot be reached
    Given the connection is not made
    When I ask for the statement to be run
    Then I see that the database was not reached

    Examples: the fixtures that prove it
      | fixture                 |
      | The database is not there |

  @scenario:nothing-asked @providers:sda-authority-transformation-port.v1
  Scenario: Name no statement
    Given the request names no statement
    When I ask for the statement to be run
    Then I see that nothing was run

    Examples: the fixtures that prove it
      | fixture            |
      | No statement named |

    #@rule asked = {runs:if(and(greater-than(length(dataSource),0),greater-than(length(statement),0)),"YES","NO"),dataSource:dataSource,statement:statement,rows:rows}
    #@map ran.dataSource = asked.dataSource
    #@map ran.statement = asked.statement
    #@map ran.rows = asked.rows
    #@rule answer.saw = if(equals(type(ran.rows),"array"),ran.rows,[])
    #@rule answer.changed = if(equals(type(ran.affected),"number"),ran.affected,0)
    #@rule answer.state = if(equals(asked.runs,"NO"),"REFUSED",if(equals(ran.answered,true),"ANSWERED",if(equals(ran.code,"POSTGRES_STATEMENT_REFUSED"),"NOT_RUN","UNAVAILABLE")))
    #@rule answer = {contractId:"ask-postgres-result.v1",status:state,dataSource:asked.dataSource,rows:if(equals(state,"ANSWERED"),saw,[]),affected:if(equals(state,"ANSWERED"),changed,0),code:if(equals(state,"ANSWERED"),null,if(equals(type(ran.code),"string"),ran.code,null))}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","dataSource","rows","affected","code"],"properties":{"contractId":{"const":"ask-postgres-result.v1"},"status":{"enum":["ANSWERED","REFUSED","NOT_RUN","UNAVAILABLE"]},"dataSource":{"type":"string"},"rows":{"type":"array","description":"The rows the database answered with."},"affected":{"type":"integer","description":"How many rows the statement changed."},"code":{"type":["string","null"],"description":"Why the statement was not run."}}}
    #@case {"label":"The database names itself","given":{"dataSource":"sfx-identity-postgres","statement":"SELECT current_database() AS db, version() AS server","rows":0},"answers":{"ran":{"answered":true,"rows":[{"db":"neondb","server":"PostgreSQL 17.2"}],"affected":0,"code":null}},"outcome":"ANSWERED","check":{"status":"ANSWERED","dataSource":"sfx-identity-postgres","affected":0,"code":null}}
    #@case {"label":"A table is made","given":{"dataSource":"sfx-identity-postgres","statement":"CREATE TABLE IF NOT EXISTS migration_checkpoint (name text PRIMARY KEY, copied bigint NOT NULL)","rows":0},"answers":{"ran":{"answered":true,"rows":[],"affected":0,"code":null}},"outcome":"ANSWERED","check":{"status":"ANSWERED","rows":[],"affected":0,"code":null}}
    #@case {"label":"A table that is not there","given":{"dataSource":"sfx-identity-postgres","statement":"SELECT * FROM a_table_that_is_not_there","rows":0},"answers":{"ran":{"answered":false,"rows":[],"affected":0,"code":"POSTGRES_STATEMENT_REFUSED"}},"outcome":"NOT_RUN","check":{"status":"NOT_RUN","rows":[],"affected":0,"code":"POSTGRES_STATEMENT_REFUSED"}}
    #@case {"label":"The database is not there","given":{"dataSource":"sfx-identity-postgres","statement":"SELECT 1 AS one","rows":0},"answers":{"ran":{"answered":false,"rows":[],"affected":0,"code":"POSTGRES_NOT_CONNECTED"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","rows":[],"affected":0,"code":"POSTGRES_NOT_CONNECTED"}}
    #@case {"label":"No statement named","given":{"dataSource":"sfx-identity-postgres","statement":"","rows":0},"answers":{},"outcome":"REFUSED","check":{"status":"REFUSED","dataSource":"sfx-identity-postgres","rows":[],"affected":0,"code":null}}
