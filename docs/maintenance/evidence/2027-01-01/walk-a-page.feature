@capability:walk-a-page
Feature: Walk a page of the application and see what each press showed
  As an engineer away from the machine
  I want a page opened at its own address and its controls pressed in order
  So that I can see what the application showed at each press, without a script of my own.

  The walk opens one address, waits for the control that says the screen is up, and presses each control in the order it is named. It presses nothing before that control is there, so no press lands on the wrong page. After each press it reads back the controls the screen then offers and the words it shows. A control the screen does not offer stops the walk and is named, with the controls it did offer. The walk reads and presses; it decides nothing and keeps nothing.

  Background:
    Given the input walk-a-page-request.v1
      | field   | type    | what it is                                                                | schema                                                                                                      |
      | address | string  | The page's own address in the application, with everything it names.      | {"type":"string","minLength":0,"maxLength":2048}                                                            |
      | ready   | string  | The control whose presence says the screen is up and may be pressed.      | {"type":"string","minLength":0,"maxLength":200}                                                              |
      | presses | array   | The controls to press, in order.                                          | {"type":"array","maxItems":32,"items":{"type":"string","minLength":1,"maxLength":200}}                       |
      | settle  | integer | Seconds to let each press settle before the screen is read.               | {"type":"integer","minimum":1,"maximum":180}                                                                 |
    When I ask for the page to be walked
    Then it ends at one of its outcomes in walk-a-page-result.v1
      | outcome    | classification | what it means                                                                                               | decided by                        |
      | WALKED     | success        | The screen came up and every control was pressed. I see the controls and the words after each press.         | answer.status is "WALKED"         |
      | NOT_OFFERED| failure        | A control the walk was to press is not on the screen. I see which, and the controls the screen did offer.     | answer.status is "NOT_OFFERED"    |
      | NOT_READY  | failure        | The screen never showed the control that says it is up. Nothing was pressed.                                 | answer.status is "NOT_READY"      |
      | REFUSED    | failure        | The request named no address or no ready control. The page was never opened.                                 | answer.status is "REFUSED"        |
      | UNAVAILABLE| failure        | The application did not answer at that address.                                                              | answer.status is "UNAVAILABLE"    |
    And it calls its providers
      | step   | provider                             | kind     | takes                             | spec                                 | what it is asked for                                                                                                  |
      | asked  | sda-authority-transformation-port.v1 | platform | address, ready, presses, settle   | sda-authority-transformation-port.v1 | Check the request names an address and a ready control, and compose the walk from the presses it names.                |
      | walked | sfx-application-walk-port.v1         | platform | address, ready, presses, settle   | sfx-application-walk-port.v1         | Only when asked.opens is "YES", open the address as the signed-in person, wait for the ready control, and press each in order. |
      | answer | sda-authority-transformation-port.v1 | platform | asked, walked                     | sda-authority-transformation-port.v1 | Say what the screen showed after each press, or why the walk stopped.                                                  |

  @scenario:walk-every-press @providers:sda-authority-transformation-port.v1,sfx-application-walk-port.v1
  Scenario: Press every control the walk names
    Given the screen comes up and offers each control when its turn comes
    When I ask for the page to be walked
    Then I see, for each press in order, the controls the screen then offered and the words it showed

    Examples: the fixtures that prove it
      | fixture                       |
      | Three presses on Project code |

  @scenario:open-and-read @providers:sda-authority-transformation-port.v1,sfx-application-walk-port.v1
  Scenario: Open a page and read it without pressing anything
    Given the walk names no press
    When I ask for the page to be walked
    Then I see the controls the screen offered and the words it showed when it came up

    Examples: the fixtures that prove it
      | fixture            |
      | Open and read only |

  @scenario:control-not-offered @providers:sda-authority-transformation-port.v1,sfx-application-walk-port.v1
  Scenario: Name a control the screen does not offer
    Given the screen comes up but does not offer one of the controls
    When I ask for the page to be walked
    Then I see which control was not offered, the controls the screen did offer, and no press after it

    Examples: the fixtures that prove it
      | fixture                       |
      | A control on the wrong screen |

  @scenario:screen-never-ready @providers:sda-authority-transformation-port.v1,sfx-application-walk-port.v1
  Scenario: Say when the screen never comes up
    Given the ready control never appears at that address
    When I ask for the page to be walked
    Then I see that the screen was never ready, and that nothing was pressed

    Examples: the fixtures that prove it
      | fixture                |
      | The screen never ready |

  @scenario:address-silent @providers:sda-authority-transformation-port.v1,sfx-application-walk-port.v1
  Scenario: Say when the application does not answer
    Given the application does not answer at that address
    When I ask for the page to be walked
    Then I see that it was unavailable, and that nothing was pressed

    Examples: the fixtures that prove it
      | fixture                    |
      | The application is silent  |

  @scenario:nothing-asked @providers:sda-authority-transformation-port.v1
  Scenario: Refuse a walk that names no address or no ready control
    Given the request leaves the address or the ready control empty
    When I ask for the page to be walked
    Then I see it refused, and that the page was never opened

    Examples: the fixtures that prove it
      | fixture          |
      | No address named |

    #@rule asked = {opens:if(and(greater-than(length(address),0),greater-than(length(ready),0)),"YES","NO"),address:address,ready:ready,presses:presses,settle:settle}
    #@map walked.address = asked.address
    #@map walked.ready = asked.ready
    #@map walked.presses = asked.presses
    #@map walked.settle = asked.settle
    #@rule answer.saw = if(equals(type(walked.steps),"array"),walked.steps,[])
    #@rule answer.stopped = find(saw,s,equals(s.offered,false))
    #@rule answer.state = if(equals(asked.opens,"NO"),"REFUSED",if(equals(walked.answered,true),if(equals(walked.ready,true),if(equals(type(stopped),"object"),"NOT_OFFERED","WALKED"),"NOT_READY"),"UNAVAILABLE"))
    #@rule answer = {contractId:"walk-a-page-result.v1",status:state,address:asked.address,ready:asked.ready,at:if(equals(walked.answered,true),walked.at,null),opened:if(equals(walked.answered,true),walked.opened,null),presses:if(equals(state,"WALKED"),saw,[]),notOffered:if(equals(state,"NOT_OFFERED"),stopped,null)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","address","ready","at","opened","presses","notOffered"],"properties":{"contractId":{"const":"walk-a-page-result.v1"},"status":{"enum":["WALKED","NOT_OFFERED","NOT_READY","REFUSED","UNAVAILABLE"]},"address":{"type":"string"},"ready":{"type":"string"},"at":{"type":["string","null"],"description":"The address the screen stood at when it came up."},"opened":{"type":["object","null"],"description":"The controls the screen offered and the words it showed when it came up."},"presses":{"type":"array","items":{"type":"object","required":["control","offered","controls","words"],"properties":{"control":{"type":"string"},"offered":{"type":"boolean"},"at":{"type":["string","null"]},"controls":{"type":"array","items":{"type":"string"}},"words":{"type":"string"}}}},"notOffered":{"type":["object","null"],"description":"The press the screen did not offer, with the controls it did offer."}}}
    #@case {"label":"Three presses on Project code","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software","sej:reach:cli","project:create"],"settle":5},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","opened":{"controls":["act:new-project","projectName"],"words":"Project code"},"steps":[{"control":"start:software","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"},{"control":"sej:reach:cli","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["project:create","projectName"],"words":"A command"},{"control":"project:create","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&view=assembly","controls":["build:interface:cli"],"words":"Build"}],"code":null}},"outcome":"WALKED","check":{"status":"WALKED","address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","notOffered":null}}
    #@case {"label":"Open and read only","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":[],"settle":5},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","opened":{"controls":["act:new-project","projectName"],"words":"Project code"},"steps":[],"code":null}},"outcome":"WALKED","check":{"status":"WALKED","address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","presses":[],"notOffered":null}}
    #@case {"label":"A control on the wrong screen","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software","build:compile"],"settle":5},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","opened":{"controls":["act:new-project","projectName"],"words":"Project code"},"steps":[{"control":"start:software","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"},{"control":"build:compile","offered":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"}],"code":null}},"outcome":"NOT_OFFERED","check":{"status":"NOT_OFFERED","presses":[],"notOffered":{"control":"build:compile","offered":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"}}}
    #@case {"label":"The screen never ready","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=840bb551-0fac-035b-dd37-f6b532c1f794&view=assembly","ready":"[data-form=\"projectName\"]","presses":["build:compile"],"settle":5},"answers":{"walked":{"answered":true,"ready":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=840bb551-0fac-035b-dd37-f6b532c1f794&view=assembly","opened":{"controls":[],"words":"Sign in to continue"},"steps":[],"code":null}},"outcome":"NOT_READY","check":{"status":"NOT_READY","presses":[],"notOffered":null}}
    #@case {"label":"The application is silent","given":{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software"],"settle":5},"answers":{"walked":{"answered":false,"ready":false,"at":null,"opened":null,"steps":[],"code":"WALK_PAGE_NOT_REACHED"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"No address named","given":{"address":"","ready":"[data-form=\"projectName\"]","presses":["start:software"],"settle":5},"answers":{},"outcome":"REFUSED","check":{"status":"REFUSED","address":"","at":null,"opened":null,"presses":[],"notOffered":null}}
