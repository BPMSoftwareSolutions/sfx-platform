@capability:read-yahoo-financial-statements
Feature: Read yahoo financial statements
  As caller
  I want Read a ticker's balance sheet, income statement and cash flow from Yahoo Finance the way the StockScout YahooFinanceWebScraper.Financials does - scrape the three statement pages through scrape-web-page and parse each into its periods and its rows by label, one value per period, with the scraped page's testimony
  So that Read a ticker's balance sheet, income statement and cash flow from Yahoo Finance the way the StockScout YahooFinanceWebScraper.Financials does - scrape the three statement pages through scrape-web-page and parse each into its periods and its rows by label, one value per period, with the scraped page's testimony

  financial-statements.v1 with the status (STATEMENTS_READ, PARTIAL or NO_STATEMENTS), the ticker, and each statement's periods, rows, unit, HTTP status, URL and response hash

  Background:
    Given the input read-yahoo-financial-statements-request.v1
      | field  | type   | what it is | schema |
      | ticker | string |            |        |
    When each statement page is scraped and parsed into periods and rows
    Then it ends at one of its outcomes in financial-statements.v1
      | outcome         | classification | what it means | decided by |
      | RETURNED        | success        |               |            |
      | STATEMENTS_READ | success        |               |            |
      | PARTIAL         | failure        |               |            |
      | NO_STATEMENTS   | failure        |               |            |
    And it calls its providers
      | step                 | provider                            | kind      | takes | spec | what it is asked for |
      | prepare              | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | scrape-balance-sheet | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | keep-balance-sheet   | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | scrape-financials    | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | keep-financials      | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | scrape-cash-flow     | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | return               | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:read-yahoo-financial-statements
  Scenario: Read yahoo financial statements
    Given a ticker and the general-purpose scraper
    When each statement page is scraped and parsed into periods and rows
    Then the three statements with their testimony and a named status
