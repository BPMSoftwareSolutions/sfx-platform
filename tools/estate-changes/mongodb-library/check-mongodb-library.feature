@capability:check-mongodb-library
Feature: Check that the MongoDB library loads
  As an engineer
  I want to see the MongoDB library load from the bytes the estate holds
  So that capabilities can be built on it before any database is connected.

  The library is read from the estate and loaded in Python's memory.
  Each file is checked against its digest, and nothing is installed or written to a disk.
  One document I give is encoded as MongoDB stores it, then decoded again.
  No database is connected.

  Background:
    Given the input check-mongodb-library-request.v1
      | field  | type   | what it is                                     | schema |
      | sample | object | A small document to encode and decode again.   | {"type":"object","minProperties":1,"maxProperties":50} |
    When I ask whether the MongoDB library loads
    Then it ends at one of its outcomes in check-mongodb-library-result.v1
      | outcome | classification | what it means                                                             | decided by |
      | LOADED  | success        | The library loaded, and my document came back the same.                   | answer.status is "LOADED" |
      | CHANGED | failure        | The library loaded, but my document came back different.                  | answer.status is "CHANGED" |
    And it calls its providers
      | step      | provider                             | kind       | takes             | spec                                 | what it is asked for |
      | parts     | sda-embodiment-plan-port.v1          | platform   | sample            | sda-embodiment-plan-port.v1          | Read the library's files from the estate, by the digests its declaration names. |
      | loaded    | cpython-wheel-memory-v1-port.v1      | platform   | parts             | cpython-wheel-memory-v1-port.v1      | Check each file against its digest, and load the library in memory. |
      | described | python-pymongo-v1-port.v1            | platform   | sample            | python-pymongo-v1-port.v1            | Say the versions and whether the compiled part loaded, and encode and decode the document. |
      | answer    | sda-authority-transformation-port.v1 | platform   | sample, described | sda-authority-transformation-port.v1 | Answer LOADED when the document came back the same. Otherwise answer CHANGED. |

  @scenario:library-loads @providers:sda-embodiment-plan-port.v1,cpython-wheel-memory-v1-port.v1,python-pymongo-v1-port.v1,sda-authority-transformation-port.v1
  Scenario: The library loads from the estate
    Given the estate holds the library's files
    When I ask whether it loads, with one small document
    Then I see LOADED with the versions of pymongo and dnspython
    And I see whether pymongo's compiled part loaded
    And I see my document, encoded and decoded again

    Examples: the fixtures that prove it
      | fixture             |
      | One small document  |

  @scenario:document-changed @providers:sda-embodiment-plan-port.v1,cpython-wheel-memory-v1-port.v1,python-pymongo-v1-port.v1,sda-authority-transformation-port.v1
  Scenario: The document comes back different
    Given the library changes a value as it encodes or decodes it
    When I ask whether it loads, with that document
    Then I see CHANGED with the document that came back

    Examples: the fixtures that prove it
      | fixture                        |
      | A document that comes back changed |
