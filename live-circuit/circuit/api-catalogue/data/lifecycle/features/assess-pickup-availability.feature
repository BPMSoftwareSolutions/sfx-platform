@capability:assess-pickup-availability @status:proposed-for-review
Feature: Whether a store can promise an order for pickup, from its unreserved stock
  As a customer choosing a store for pickup
  I want to know whether the store can hold my order
  So that I'm promised only what the store has unreserved, an exact fit included

  Build a pickup availability check on the store inventory reader that allows an exact fit.

  Background:
    Given the input assess-pickup-availability-request.v1
      | field     | type    | what it is                           | schema |
      | store     | string  | The store, by its number             |        |
      | sku       | string  | The item, by its SKU                 |        |
      | requested | integer | How many units the customer asks for |        |
    When the store's inventory is read and the order is checked against the stock that isn't reserved
    Then it ends at one of its outcomes in assess-pickup-availability-result.v1
      | outcome   | classification | what it means                                                        | decided by |
      | AVAILABLE | success        | The store's unreserved stock covers the order, an exact fit included |            |
      | SHORT     | success        | The store's unreserved stock is less than the order                  |            |
      | UNKNOWN   | failure        | The store's inventory holds no record of the item                    |            |
    And it calls its providers
      | step           | provider             | kind       | takes      | spec | what it is asked for                               |
      | read-inventory | read-store-inventory | capability | store, sku |      | the item's stock on hand and reserved at the store |

  @scenario:exact-fit @status:proposed-for-review
  Scenario: A customer asking for the last unit sees it available
    Given store 417 holds 5 of TRAIL-RUNNER-9 with 4 reserved
    When a customer asks for 1
    Then the unreserved stock fits the order exactly
    And it ends AVAILABLE
