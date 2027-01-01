@capability:walk-a-page
Feature: Walk a page of the application and see what each press showed
  As an engineer away from the machine
  I want a page opened at its own address and its controls pressed in order
  So that I can see what the application showed at each press, without a script of my own.

  The walk opens one address, waits for the control that says the screen is up, and presses each control in the order it is named. It presses nothing before that control is there, so no press lands on the wrong page. The address is a page of this application and begins with a slash, so the walk opens the application it is already in, and an address that names anywhere else is refused with nothing opened. After each press it reads back the controls the screen then offers and the words it shows. Between presses it can fill a named field, take a picture of the screen and read a named file. What the screen does not offer stops the walk and is named, with the controls it did offer. Pictures and text come back in the answer. The walk happens in the browser the request names — the one already open in front of me, a fresh one of its own, or the desktop app — and where that browser cannot be had it says so and presses nothing. The walk decides nothing and keeps nothing.

  Background:
    Given the input walk-a-page-request.v1
      | field   | type              | what it is                                                                                                                                                     | schema                                                                                                                                                                                                                                                                                                                         |
      | address | string            | The page's own address in this application, beginning with a slash, with everything it names.                                                                  | {"type":"string","minLength":0,"maxLength":2048}                                                                                                                                                                                                                                                                               |
      | ready   | string            | The control whose presence says the screen is up and may be pressed.                                                                                           | {"type":"string","minLength":0,"maxLength":200}                                                                                                                                                                                                                                                                                |
      | presses | array             | What to do, in order. A name alone is a control to press. Anything else says what it does: fill a field with text, take a picture, or read a file.             | {"type":"array","maxItems":32,"items":{"type":["string","object"],"minLength":1,"maxLength":200,"additionalProperties":false,"required":["does"],"properties":{"does":{"type":"string","enum":["fill","picture","read"]},"name":{"type":"string","minLength":1,"maxLength":400},"text":{"type":"string","maxLength":200000}}}} |
      | settle  | integer           | Seconds to let each press settle before the screen is read.                                                                                                    | {"type":"integer","minimum":1,"maximum":180}                                                                                                                                                                                                                                                                                   |
      | browser | string (optional) | Which browser the walk happens in: "mine" the one already open in front of me, "fresh" one of its own, or "desktop" the installed app. Left out, it is "mine". | {"type":"string","minLength":0,"maxLength":40}                                                                                                                                                                                                                                                                                 |
    When I ask for the page to be walked
    Then it ends at one of its outcomes in walk-a-page-result.v1
      | outcome     | classification | what it means                                                                                                                        | decided by                     |
      | WALKED      | success        | The screen came up and every step was made. I see the controls and the words after each, with each picture and text I asked for.     | answer.status is "WALKED"      |
      | NOT_OFFERED | failure        | A control, field, file or picture the walk named did not come. I see which, and the controls the screen did offer.                   | answer.status is "NOT_OFFERED" |
      | NOT_READY   | failure        | The screen never showed the control that says it is up. Nothing was pressed.                                                         | answer.status is "NOT_READY"   |
      | NO_BROWSER  | failure        | The browser I asked for could not be had where the walk was asked from. Nothing was pressed.                                         | answer.status is "NO_BROWSER"  |
      | REFUSED     | failure        | The request named no address of this application, no ready control, or a step says too little. I see why. The page was never opened. | answer.status is "REFUSED"     |
      | UNAVAILABLE | failure        | The application did not answer at that address.                                                                                      | answer.status is "UNAVAILABLE" |
    And it calls its providers
      | step   | provider                             | kind     | takes                                    | spec                                 | what it is asked for                                                                                                                                                                                                                                                                                                                                       |
      | asked  | sda-authority-transformation-port.v1 | platform | address, ready, presses, settle, browser | sda-authority-transformation-port.v1 | Check the request names a page of this application, a ready control and a browser it knows, and that each step says enough to be made.                                                                                                                                                                                                                     |
      | walked | walk                                 | host     | address, ready, presses, settle, browser | kernel/data/kernel.json#walk         | Only when asked.opens is "YES", open the address in the browser asked for, wait for the ready control, and make each step in order: press, fill, picture or read. A control is offered only where a person could act on it: on the screen and not refused by the page. A step that did not do what was asked stops the walk, and nothing after it is made. |
      | answer | sda-authority-transformation-port.v1 | platform | asked, walked                            | sda-authority-transformation-port.v1 | Check that each step was made, then say what the screen showed after it, or why the walk stopped.                                                                                                                                                                                                                                                          |

  @scenario:walk-every-press @providers:sda-authority-transformation-port.v1,walk
  Scenario: Press every control the walk names
    Given the screen comes up and offers each control when its turn comes
    When I ask for the page to be walked
    Then I see, for each press in order, the controls the screen then offered and the words it showed

    Examples: the fixtures that prove it
      | fixture                       |
      | Three presses on Project code |

  @scenario:open-and-read @providers:sda-authority-transformation-port.v1,walk
  Scenario: Open a page and read it without pressing anything
    Given the walk names no press
    When I ask for the page to be walked
    Then I see the controls the screen offered and the words it showed when it came up

    Examples: the fixtures that prove it
      | fixture            |
      | Open and read only |

  @scenario:control-not-offered @providers:sda-authority-transformation-port.v1,walk
  Scenario: Name a control the screen does not offer
    Given the screen comes up but does not offer one of the controls, or shows one where a person could not press it
    When I ask for the page to be walked
    Then I see which control was not offered, the controls the screen did offer, and no press after it
    And every press I made before it comes back with it

    Examples: the fixtures that prove it
      | fixture                       |
      | A control on the wrong screen |

  @scenario:screen-never-ready @providers:sda-authority-transformation-port.v1,walk
  Scenario: Say when the screen never comes up
    Given the ready control never appears at that address
    When I ask for the page to be walked
    Then I see that the screen was never ready, and that nothing was pressed

    Examples: the fixtures that prove it
      | fixture                |
      | The screen never ready |

  @scenario:address-silent @providers:sda-authority-transformation-port.v1,walk
  Scenario: Say when the application does not answer
    Given the application does not answer at that address
    When I ask for the page to be walked
    Then I see that it was unavailable, and that nothing was pressed

    Examples: the fixtures that prove it
      | fixture                   |
      | The application is silent |

  @scenario:nothing-asked @providers:sda-authority-transformation-port.v1
  Scenario: Refuse a walk that names no address or no ready control
    Given the request leaves the address or the ready control empty
    When I ask for the page to be walked
    Then I see it refused, and that the page was never opened

    Examples: the fixtures that prove it
      | fixture          |
      | No address named |

  @scenario:address-not-here @providers:sda-authority-transformation-port.v1
  Scenario: Refuse an address that is not a page of this application
    Given the request names an address that leaves this application
    When I ask for the page to be walked
    Then I see what it must name, and that the page was never opened

    Examples: the fixtures that prove it
      | fixture                    |
      | Another application        |
      | An address off this origin |

  @scenario:browser-i-name @providers:sda-authority-transformation-port.v1,walk
  Scenario: Walk in the browser I name
    Given I name the browser the walk is to happen in
    When I ask for the page to be walked
    Then the walk happens in that browser, and I see which one it was

    Examples: the fixtures that prove it
      | fixture             |
      | The browser I named |

  @scenario:browser-not-here @providers:sda-authority-transformation-port.v1,walk
  Scenario: Say when the browser I asked for is not here
    Given the browser I named cannot be had where the walk was asked from
    When I ask for the page to be walked
    Then I see that no browser was had, which one I asked for, and that nothing was pressed

    Examples: the fixtures that prove it
      | fixture                          |
      | A browser this place has not got |

  @scenario:browser-not-known @providers:sda-authority-transformation-port.v1
  Scenario: Refuse a browser the walk does not know
    Given the request names a browser that is not mine, fresh or desktop
    When I ask for the page to be walked
    Then I see what it must name, and that the page was never opened

    Examples: the fixtures that prove it
      | fixture             |
      | A browser not known |

  @scenario:fill-field @providers:sda-authority-transformation-port.v1,walk
  Scenario: Fill a named field before the next press
    Given the screen offers the field the walk names
    When I ask for the page to be walked
    Then I see that the field holds exactly my text, and the next press is made after it

    Examples: the fixtures that prove it
      | fixture                   |
      | A field filled on Foundry |

  @scenario:take-picture @providers:sda-authority-transformation-port.v1,walk
  Scenario: Take a picture of the screen
    Given the walk asks for a picture after a press
    When I ask for the page to be walked
    Then I have the picture of the screen as it stood then, in the answer and nowhere else

  @scenario:read-file @providers:sda-authority-transformation-port.v1,walk
  Scenario: Read back the text of a named file
    Given the screen offers the file the walk names
    When I ask for the page to be walked
    Then I have the file's whole text, in the answer and nowhere else

  @scenario:step-not-made @providers:sda-authority-transformation-port.v1,walk
  Scenario: Name a field, file or picture that did not come
    Given a field does not hold my text, or a file or a picture does not come back
    When I ask for the page to be walked
    Then I see which one, and the walk is not said to be made
    And nothing after it was pressed, and every step before it comes back

    Examples: the fixtures that prove it
      | fixture                        |
      | A picture the page cannot take |
      | A file the page cannot read    |

  @scenario:step-says-too-little @providers:sda-authority-transformation-port.v1
  Scenario: Refuse a step that says too little
    Given a fill names no field or no text, or a read names no file
    When I ask for the page to be walked
    Then I see what it must name, and that the page was never opened

    Examples: the fixtures that prove it
      | fixture             |
      | A fill with no text |
      | A read with no file |

    #@rule asked.wants = if(or(equals(type(browser),"null"),equals(length(browser),0)),"mine",browser)
    #@rule asked.known = or(equals(wants,"mine"),or(equals(wants,"fresh"),equals(wants,"desktop")))
    #@rule asked.here = matches(address,"/(?:[^/\\\\\\t\\n\\r].*)?")
    #@rule asked.vague = find(filter(presses,p,equals(type(p),"object")),p,or(and(equals(p.does,"fill"),or(equals(type(p.name),"null"),equals(type(p.text),"null"))),and(equals(p.does,"read"),equals(type(p.name),"null"))))
    #@rule asked.why = if(equals(length(address),0),"Name the address of the page.",if(equals(here,false),"Name the page's address in this application, such as /circuit/agent.",if(equals(length(ready),0),"Name the control that says the screen is up.",if(equals(known,false),"Name the browser as mine, fresh or desktop.",if(equals(type(vague),"object"),if(equals(vague.does,"fill"),"A fill needs the field's name and its text.","A read needs the file's name."),null)))))
    #@rule asked = {opens:if(equals(type(why),"null"),"YES","NO"),why:why,address:address,ready:ready,presses:presses,settle:settle,browser:wants}
    #@map walked.address = asked.address
    #@map walked.ready = asked.ready
    #@map walked.presses = asked.presses
    #@map walked.settle = asked.settle
    #@map walked.browser = asked.browser
    #@rule answer.saw = if(equals(type(walked.steps),"array"),walked.steps,[])
    #@rule answer.each = map(asked.presses,p,{does:if(equals(type(p),"string"),"press",p.does),name:if(equals(type(p),"string"),p,if(equals(type(p.name),"string"),p.name,p.does)),text:if(equals(type(p),"string"),null,p.text),saw:find(filter(saw,s,equals(sIndex,pIndex)),s,true)})
    #@rule answer.undone = find(each,e,or(equals(type(e.saw),"null"),and(equals(e.does,"fill"),equals(equals(e.saw.text,e.text),false)),and(equals(e.does,"read"),equals(equals(type(e.saw.text),"string"),false)),and(equals(e.does,"picture"),equals(equals(type(e.saw.picture),"string"),false))))
    #@rule answer.refused = find(saw,s,equals(s.offered,false))
    #@rule answer.stopped = if(equals(type(refused),"object"),refused,if(equals(type(undone),"object"),{control:undone.name,does:undone.does,offered:false,at:undone.saw.at,controls:if(equals(type(undone.saw.controls),"array"),undone.saw.controls,[]),words:if(equals(type(undone.saw.words),"string"),undone.saw.words,"")},null))
    #@rule answer.state = if(equals(asked.opens,"NO"),"REFUSED",if(equals(walked.answered,true),if(equals(walked.ready,true),if(equals(type(stopped),"object"),"NOT_OFFERED","WALKED"),"NOT_READY"),if(equals(walked.code,"WALK_BROWSER_NOT_REALIZED"),"NO_BROWSER","UNAVAILABLE")))
    #@rule answer = {contractId:"walk-a-page-result.v1",status:state,why:asked.why,address:asked.address,ready:asked.ready,browser:asked.browser,ranIn:if(equals(type(walked.ranIn),"string"),walked.ranIn,null),at:if(equals(walked.answered,true),walked.at,null),opened:if(equals(walked.answered,true),walked.opened,null),presses:saw,notOffered:if(equals(state,"NOT_OFFERED"),stopped,null)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","why","address","ready","browser","ranIn","at","opened","presses","notOffered"],"properties":{"contractId":{"const":"walk-a-page-result.v1"},"status":{"enum":["WALKED","NOT_OFFERED","NOT_READY","NO_BROWSER","REFUSED","UNAVAILABLE"]},"why":{"type":["string","null"],"description":"What the request must name, where it was refused."},"address":{"type":"string"},"ready":{"type":"string"},"browser":{"type":"string","description":"The browser I asked the walk to happen in."},"ranIn":{"type":["string","null"],"description":"The browser it did happen in, where the walk says so."},"at":{"type":["string","null"],"description":"The address the screen stood at when it came up."},"opened":{"type":["object","null"],"description":"The controls the screen offered and the words it showed when it came up."},"presses":{"type":"array","items":{"type":"object","required":["control","offered","controls","words"],"properties":{"control":{"type":"string"},"offered":{"type":"boolean"},"done":{"type":"boolean","description":"Whether the step did what it was asked to do. A step that did not stops the walk."},"at":{"type":["string","null"]},"controls":{"type":"array","items":{"type":"string"}},"words":{"type":"string"},"does":{"enum":["press","fill","picture","read"]},"text":{"type":["string","null"],"description":"What the field holds once it is filled, or the whole text of the file."},"picture":{"type":["string","null"],"description":"The screen as it stood, a PNG in base64."}}}},"notOffered":{"type":["object","null"],"description":"The step that was not made, with the controls the screen did offer."}}}
    #@case {"label":"Three presses on Project code","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software","sej:reach:cli","project:create"],"settle":5},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","opened":{"controls":["act:new-project","projectName"],"words":"Project code"},"steps":[{"control":"start:software","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"},{"control":"sej:reach:cli","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["project:create","projectName"],"words":"A command"},{"control":"project:create","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&view=assembly","controls":["build:interface:cli"],"words":"Build"}],"code":null}},"outcome":"WALKED","check":{"status":"WALKED","address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","notOffered":null}}
    #@case {"label":"Open and read only","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":[],"settle":5},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","opened":{"controls":["act:new-project","projectName"],"words":"Project code"},"steps":[],"code":null}},"outcome":"WALKED","check":{"status":"WALKED","address":"/circuit/agent?frontend=project","presses":[],"notOffered":null}}
    #@case {"label":"A control on the wrong screen","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software","build:compile"],"settle":5},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","opened":{"controls":["act:new-project","projectName"],"words":"Project code"},"steps":[{"control":"start:software","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"},{"control":"build:compile","offered":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"}],"code":null}},"outcome":"NOT_OFFERED","check":{"status":"NOT_OFFERED","presses":[{"control":"start:software","offered":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"},{"control":"build:compile","offered":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"}],"notOffered":{"control":"build:compile","offered":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project","controls":["sej:reach:cli","sej:reach:api","projectName"],"words":"What kind of software"}}}
    #@case {"label":"The screen never ready","given":{"address":"/circuit/agent?frontend=project&project=840bb551-0fac-035b-dd37-f6b532c1f794&view=assembly","ready":"[data-form=\"projectName\"]","presses":["build:compile"],"settle":5},"answers":{"walked":{"answered":true,"ready":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=840bb551-0fac-035b-dd37-f6b532c1f794&view=assembly","opened":{"controls":[],"words":"Sign in to continue"},"steps":[],"code":null}},"outcome":"NOT_READY","check":{"status":"NOT_READY","presses":[],"notOffered":null}}
    #@case {"label":"The application is silent","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software"],"settle":5},"answers":{"walked":{"answered":false,"ready":false,"at":null,"opened":null,"steps":[],"code":"WALK_PAGE_NOT_REACHED"}},"outcome":"UNAVAILABLE","check":{"status":"UNAVAILABLE","at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"No address named","given":{"address":"","ready":"[data-form=\"projectName\"]","presses":["start:software"],"settle":5},"answers":{},"outcome":"REFUSED","check":{"status":"REFUSED","address":"","at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"A fill with no text","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":["start:software",{"does":"fill","name":"projectName"}],"settle":5},"answers":{"walked":null},"outcome":"REFUSED","check":{"address":"/circuit/agent?frontend=project","at":null,"notOffered":null,"opened":null,"ready":"[data-form=\"projectName\"]","status":"REFUSED","why":"A fill needs the field's name and its text."}}
    #@case {"label":"A read with no file","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":[{"does":"read"}],"settle":5},"answers":{"walked":null},"outcome":"REFUSED","check":{"address":"/circuit/agent?frontend=project","at":null,"notOffered":null,"opened":null,"ready":"[data-form=\"projectName\"]","status":"REFUSED","why":"A read needs the file's name."}}
    #@case {"label":"Another application","given":{"address":"https://example.com/circuit/agent","ready":"[data-form=\"projectName\"]","presses":[],"settle":5},"answers":{"walked":null},"outcome":"REFUSED","check":{"status":"REFUSED","address":"https://example.com/circuit/agent","why":"Name the page's address in this application, such as /circuit/agent.","ranIn":null,"at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"An address off this origin","given":{"address":"//example.com/circuit/agent","ready":"[data-form=\"projectName\"]","presses":[],"settle":5},"answers":{"walked":null},"outcome":"REFUSED","check":{"status":"REFUSED","address":"//example.com/circuit/agent","why":"Name the page's address in this application, such as /circuit/agent.","ranIn":null,"at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"The browser I named","given":{"address":"/circuit/estate-foundry","ready":"[data-t=\"view:estate\"]","presses":[],"settle":3,"browser":"mine"},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","opened":{"controls":["connect","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Estate Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Connect a GitHub account Browse repositories owned by a GitHub user or organization. List public repositories without a token, or use your read grant to include private repositories. Connect GitHub Session verified api-staging.sidefx.io Not followed on this page Web · release 0be6900 Platform status"},"steps":[],"code":null,"ranIn":"mine"}},"outcome":"WALKED","check":{"status":"WALKED","why":null,"address":"/circuit/estate-foundry","browser":"mine","ranIn":"mine","at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","presses":[],"notOffered":null}}
    #@case {"label":"A browser this place has not got","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":[],"settle":5,"browser":"fresh"},"answers":{"walked":{"answered":false,"ready":false,"at":null,"opened":null,"steps":[],"code":"WALK_BROWSER_NOT_REALIZED","ranIn":null}},"outcome":"NO_BROWSER","check":{"status":"NO_BROWSER","browser":"fresh","ranIn":null,"at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"A browser not known","given":{"address":"/circuit/agent?frontend=project","ready":"[data-form=\"projectName\"]","presses":[],"settle":5,"browser":"chrome"},"answers":{"walked":null},"outcome":"REFUSED","check":{"status":"REFUSED","browser":"chrome","why":"Name the browser as mine, fresh or desktop.","ranIn":null,"at":null,"opened":null,"presses":[],"notOffered":null}}
    #@case {"label":"A field filled on Foundry","given":{"address":"/circuit/estate-foundry","ready":"[data-t=\"view:inspect\"]","presses":["view:inspect",{"does":"fill","name":"input:ask","text":"Filled on Foundry, then the next press"},"view:modules"],"settle":3,"browser":"mine"},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","opened":{"controls":["connect","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Estate Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Connect a GitHub account Browse repositories owned by a GitHub user or organization. List public repositories without a token, or use your read grant to include private repositories. Connect GitHub Session verified api-staging.sidefx.io Not followed on this page Web · release 0be6900 Platform status"},"steps":[{"control":"view:inspect","does":"press","offered":true,"done":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Inspect Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Nothing to inspect yet Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 0be6900 Platform status","text":null},{"control":"input:ask","does":"fill","offered":true,"done":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Inspect Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Nothing to inspect yet Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 0be6900 Platform status","text":"Filled on Foundry, then the next press"},{"control":"view:modules","does":"press","offered":true,"done":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Modules Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. From one method to its modules Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 0be6900 Platform status","text":null}],"code":null,"ranIn":"mine"}},"outcome":"WALKED","check":{"status":"WALKED","why":null,"ranIn":"mine","notOffered":null,"presses.0.control":"view:inspect","presses.0.does":"press","presses.0.offered":true,"presses.0.done":true,"presses.1.control":"input:ask","presses.1.does":"fill","presses.1.offered":true,"presses.1.done":true,"presses.1.text":"Filled on Foundry, then the next press","presses.2.control":"view:modules","presses.2.does":"press","presses.2.offered":true,"presses.2.done":true}}
    #@case {"label":"A picture the page cannot take","given":{"address":"/circuit/estate-foundry","ready":"[data-t=\"view:inspect\"]","presses":["view:inspect",{"does":"picture"},"view:modules"],"settle":3,"browser":"mine"},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","opened":{"controls":["connect","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Estate Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Connect a GitHub account Browse repositories owned by a GitHub user or organization. List public repositories without a token, or use your read grant to include private repositories. Connect GitHub Session verified api-staging.sidefx.io Not followed on this page Web · release 729bc01 Platform status"},"steps":[{"control":"view:inspect","does":"press","offered":true,"done":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Inspect Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Nothing to inspect yet Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 729bc01 Platform status","text":null},{"control":"picture","does":"picture","offered":false,"done":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Inspect Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Nothing to inspect yet Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 729bc01 Platform status","text":null,"says":"A page cannot take a picture of another page. The person watching sees it instead."}],"code":null,"ranIn":"mine"}},"outcome":"NOT_OFFERED","check":{"status":"NOT_OFFERED","why":null,"ranIn":"mine","notOffered.control":"picture","notOffered.does":"picture","notOffered.offered":false,"presses.0.control":"view:inspect","presses.0.done":true,"presses.1.does":"picture","presses.1.offered":false,"presses.1.done":false}}
    #@case {"label":"A file the page cannot read","given":{"address":"/circuit/estate-foundry","ready":"[data-t=\"view:inspect\"]","presses":["view:inspect",{"does":"read","name":"input:ask"},"view:modules"],"settle":3,"browser":"mine"},"answers":{"walked":{"answered":true,"ready":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","opened":{"controls":["connect","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Estate Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Connect a GitHub account Browse repositories owned by a GitHub user or organization. List public repositories without a token, or use your read grant to include private repositories. Connect GitHub Session verified api-staging.sidefx.io Not followed on this page Web · release 729bc01 Platform status"},"steps":[{"control":"view:inspect","does":"press","offered":true,"done":true,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Inspect Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Nothing to inspect yet Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 729bc01 Platform status","text":null},{"control":"input:ask","does":"read","offered":false,"done":false,"at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry","controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"],"words":"SideFX Search or jump to… Ctrl K Staging Dark Light Agent Ctrl J Explorer Run analysis Coding agent SideFX Foundry Maintenance API catalogue Projects Providers Build Services Workspace Collapse the rail SideFX Foundry Inspect Estate Work Repository Inspect Modules Verify Where an organization's repositories become a capability estate: every file accounted for, every behavior a circuit, every circuit proved against the code it came from before the code is replaced. Nothing to inspect yet Open a repository at a specific commit to inspect its retained reconstruction. Ask the agent to connect a repository, reconstruct a behavior, propose its modules or prove a replacement. It works on the screens you're looking at. Send Session verified api-staging.sidefx.io Not followed on this page Web · release 729bc01 Platform status","text":null,"says":"A page cannot read a file from the person's disk."}],"code":null,"ranIn":"mine"}},"outcome":"NOT_OFFERED","check":{"status":"NOT_OFFERED","why":null,"ranIn":"mine","notOffered.control":"input:ask","notOffered.does":"read","notOffered.offered":false,"presses.0.control":"view:inspect","presses.0.done":true,"presses.1.does":"read","presses.1.offered":false,"presses.1.done":false,"presses.1.text":null}}
