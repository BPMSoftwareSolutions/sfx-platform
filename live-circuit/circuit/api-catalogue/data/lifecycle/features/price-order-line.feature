@capability:price-order-line @status:proposed-for-review
Feature: Order line pricing
  As a buyer
  I want a quantity of a SKU priced the way the warehouse prices it
  So that quotes and orders always agree

  Read the SKU's list price and sales tax from the warehouse's price list, take 5% off from 50 units and 10% from 200, and add sales tax on what is left, each rounded to the cent.

  Background:
    Given the input price-order-line-request.v1
      | field    | type    | what it is                          | schema |
      | sku      | string  | The SKU as the warehouse writes it. |        |
      | quantity | integer | How many units.                     |        |
    When a quantity of one SKU is priced: its list price for the quantity, less the volume discount, plus sales tax
    Then it ends at one of its outcomes in price-order-line-result.v1
      | outcome               | classification | what it means                              | decided by                                |
      | WAREHOUSE_UNAVAILABLE | failure        | The read failed.                           | read-price.status is "FAILED"             |
      | INVALID_QUANTITY      | failure        | The quantity is under one.                 | work-price.decision is "INVALID_QUANTITY" |
      | UNPRICED              | failure        | The price list holds no price for the SKU. | work-price.decision is "UNPRICED"         |
      | PRICED                | success        | The quantity is priced.                    | work-price.decision is "PRICED"           |
    And it calls its providers
      | step       | provider            | kind       | takes                                      | spec                | what it is asked for                     |
      | read-price | sql-database-reader | capability | dataSource, statement, resultColumn, input | sql-database-reader | Read the SKU's list price and sales tax. |

  @scenario:discount-and-tax @status:proposed-for-review
  Scenario: A volume discount and tax
    Given a SKU listed at 18.49 with 8.25% tax
    When 50 units are priced
    Then the discount is 46.22 and the total 950.74
    And it ends PRICED

  @scenario:no-list-price @status:proposed-for-review
  Scenario: No list price
    Given a SKU the price list doesn't hold
    When it is priced
    Then it ends UNPRICED

  @scenario:under-one-unit @status:proposed-for-review
  Scenario: Under one unit
    Given a quantity of 0
    When it is priced
    Then the price list isn't read
    And it ends INVALID_QUANTITY

  @scenario:database-fails @status:proposed-for-review
  Scenario: The database fails
    Given the read fails
    When it is priced
    Then it ends WAREHOUSE_UNAVAILABLE
