@capability:scrape-web-page
@root-scenario:scrape-web-page
Feature: Scrape a web page
  One web page is fetched by its address: the scraper's credential is prepared
  and bound by reference, the page is fetched through http-exchange, and the
  page's content is extracted into a web-page document.

  @scenario:scrape-web-page
  @input:scrape-web-page-request
  @input-contract:scrape-web-page-request.v1
  @event:scrape-web-page-requested
  @event-authority:scrape-web-page.v1
  @outcome:scrape-web-page-outcome
  @outcome-contract:web-page.v1
  @outcome-terminal
  Scenario: Scrape one web page
    Given a page's url
    When the page is fetched through the governed HTTP exchange and its content is extracted
    Then the web page returns with its content, or NOT_SCRAPED returns with why not

  The fetch is read-only toward the page and leaves nothing behind. A page that
  refuses or answers empty is NOT_SCRAPED, never a pass.
