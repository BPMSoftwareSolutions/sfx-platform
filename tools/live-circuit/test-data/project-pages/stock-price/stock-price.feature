@capability:stock-price
Feature: Look up a stock price
  As a visitor
  I want to enter a US stock symbol
  So that I can see the price the market data provider observed.

  Background:
    Given the input stock-price-request.v1
      | field  | type   | what it is        | schema                                                                          |
      | symbol | string | The stock symbol. | {"type":"string","minLength":1,"maxLength":24,"pattern":"^[A-Z0-9.^=-]{1,24}$"} |
      | region | string | The US market.    | {"type":"string","const":"US"}                                                  |
    When the visitor presses Get price
    Then it ends at one of its outcomes in stock-price-result.v1
      | outcome     | classification | what it means                                                  | decided by                                                      |
      | PRICE_SHOWN | success        | Show the symbol, price, currency, observation time and source. | quote.disposition is "EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED"    |
      | NO_QUOTE    | failure        | No complete quote is available for this symbol.                | quote.disposition is "NATIVE_MARKET_PRICE_TESTIMONY_REJECTED"   |
      | UNAVAILABLE | failure        | The price provider is unavailable.                             | quote.disposition is "EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE" |
    And it calls its providers
      | step  | provider                             | kind       | takes          | spec                                 | what it is asked for                                    |
      | quote | resolve-equity-market-price-evidence | capability | symbol, region | resolve-equity-market-price-evidence | Resolve a price observation for this symbol and region. |

  @scenario:read-price @providers:resolve-equity-market-price-evidence
  Scenario: Read a stock price
    Given I entered a US stock symbol
    When I press Get price
    Then I see the symbol, price, currency, observation time and source

  @scenario:missing-price @providers:resolve-equity-market-price-evidence
  Scenario: Check a symbol with no complete quote
    Given the market data is incomplete for my symbol
    When I press Get price
    Then I see that no complete quote is available

  @scenario:provider-unavailable @providers:resolve-equity-market-price-evidence
  Scenario: Retry when the provider is unavailable
    Given the provider cannot return a price
    When I press Get price
    Then I see that the provider is unavailable and can try again
