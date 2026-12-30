@capability:work-in-project.v1
Feature: Keep my place while I work in a project
  As an engineer
  I want a project to stay where I left it and to say what each press waits for
  So that I always know what I am looking at, and nothing runs that I didn't ask for.

  Project code opens a project at its address. This device keeps how its windows stand. The catalogue decides which commands a press can use. One decision covers opening a project, going back, the theme, the agent’s window, the layout and a press that needs a command.

  Background:
    Given the input project-place-request.v1
      | field   | type   | what it is                                                       | schema                                     |
      | project | string | The project the address names; null for the list of projects.    | {"type":["string","null"],"maxLength":120} |
      | view    | string | The view the address names; null for the project's first view.   | {"type":["string","null"],"maxLength":40}  |
      | press   | string | What the engineer pressed; null when the project is only opened. | {"type":["string","null"],"maxLength":300} |
    When the engineer opens a project’s address, goes back to a view, or presses in the project
    Then it ends at one of its outcomes in project-place.v1
      | outcome  | classification | what it means                                                                                          | decided by                 |
      | SHOWN    | success        | The project stands in the view asked for, with its windows where they were left.                       | ended.status is "SHOWN"    |
      | UNREAD   | failure        | A read was refused, went unanswered or broke its contract. Name the code where the answer would stand. | ended.status is "UNREAD"   |
      | WAITING  | failure        | The catalogue doesn't publish a command the press needs. Name the command, and start nothing.          | ended.status is "WAITING"  |
      | DIFFERS  | failure        | The catalogue answered something other than what the page expected. Show both, and keep the project.   | ended.status is "DIFFERS"  |
      | UNOPENED | failure        | The project was read and its workspace could not be drawn. Say why, and offer to open it again.        | ended.status is "UNOPENED" |
    And it calls its providers
      | step    | provider                             | kind       | takes                    | spec                                 | what it is asked for                                                                                                       |
      | stands  | ide-js                               | module     | asked                    | ide-js                               | Read what stands on the screen, and what the press needs.                                                                  |
      | asks    | sda-authority-transformation-port.v1 | module     | project-place-request.v1 | sda-authority-transformation-port.v1 | Decide what is read before anything is drawn. A project that stands already is not read again.                             |
      | read    | read-agent-project                   | capability | project                  | read-agent-project                   | Only when asks.reads is "YES", read the project’s files as they were last kept.                                            |
      | listed  | host-catalog-index                   | platform   | need                     | /workspace/host-catalog/index        | Only when asks.lists is "YES", list the commands the catalogue publishes. Reading starts none of them.                     |
      | ready   | sda-authority-transformation-port.v1 | module     | project-place-request.v1 | sda-authority-transformation-port.v1 | Decide whether what the press needs is published.                                                                          |
      | ports   | host-catalog-active                  | platform   | need                     | /workspace/host-catalog/active       | Only when ready.binds is "YES", read the ports the active catalogue publishes, for the press that binds them.              |
      | goes    | sda-authority-transformation-port.v1 | module     | project-place-request.v1 | sda-authority-transformation-port.v1 | Decide whether the press goes on.                                                                                          |
      | made    | ide-js                               | module     | served                   | ide-js                               | Only when goes.on is "YES", work out what the press does here, and which published commands it sends.                      |
      | sent    | run-scenario-circuit                 | platform   | commands                 | run-scenario-circuit                 | Only when made.sends is "YES", send each command in turn, and stop at the first answer that differs from the one expected. |
      | came    | sda-authority-transformation-port.v1 | module     | project-place-request.v1 | sda-authority-transformation-port.v1 | Decide what is said, and whether the windows are put back or kept.                                                         |
      | arrange | workspace-layout-js                  | module     | keeps                    | workspace-layout-js                  | Only when came.arranges is "YES", give back how the windows were left on this device, or keep how they stand now.          |
      | show    | ide-js                               | module     | view, stopped, says, lay | ide-js                               | Draw the project in the view asked for, and say what a press waits for.                                                    |
      | drawn   | sda-authority-transformation-port.v1 | module     | project-place-request.v1 | sda-authority-transformation-port.v1 | Decide whether the workspace could be drawn.                                                                               |
      | told    | ide-js                               | module     | unopened                 | ide-js                               | Only when drawn.failed is "YES", say why the workspace couldn’t be opened, what is safe and what isn’t saved yet.          |
      | ended   | sda-authority-transformation-port.v1 | module     | project-place-request.v1 | sda-authority-transformation-port.v1 | Say where the project stands, or what stands in the way of it.                                                             |

  @scenario:open-address @providers:ide-js,read-agent-project
  Scenario: Open a project at its address
    Given the engineer has the address of a project
    When the engineer opens it
    Then the app's bars stand before anything is read
    And the project opens in the view the address names
    And opening it starts no run

    Examples: the fixtures that prove it
      | fixture                                        |
      | A project opened in the view its address names |
      | The list of projects                           |

  @scenario:name-unread @providers:ide-js,read-agent-project
  Scenario: See why something could not be read
    Given the API refuses a read, doesn't answer or answers what its contract doesn't allow
    When the page would show the answer
    Then it names the code instead
    And it never shows an answer that breaks its contract

    Examples: the fixtures that prove it
      | fixture                   |
      | The project can’t be read |

  @scenario:workspace-unopened @providers:ide-js,read-agent-project
  Scenario: See why a project's workspace couldn't be opened
    Given the project was read and its workspace could not be drawn
    When the page would show the workspace
    Then it says this project's workspace couldn't be opened, and why
    And it says what was saved in the project is safe
    And it says how many files have changes that aren't saved yet, and that they are still kept on this device
    And when this device had no room for them, it says they are kept only while this page stays open
    And pressing Try again reads the project and opens its workspace again
    And nothing runs

    Examples: the fixtures that prove it
      | fixture                                         |
      | Windows kept on this device that can’t be drawn |
      | Try again reads the project and opens it        |

  @scenario:walk-back @providers:ide-js
  Scenario: Go back to the view I came from
    Given the engineer moved from one view of a project to another
    When the engineer presses Back in the browser
    Then the earlier view opens on the project as it stands
    And nothing runs

    Examples: the fixtures that prove it
      | fixture       |
      | Back to Rules |

  @scenario:change-theme @providers:ide-js
  Scenario: Change the theme without losing my place
    Given the engineer is editing a project or using its running application
    When the engineer chooses the Dark or Light theme
    Then the project is drawn in that theme
    And the edits, the selection and the running application stay as they were
    And nothing runs and nothing is saved

    Examples: the fixtures that prove it
      | fixture                             |
      | Light chosen while a file is edited |

  @scenario:keep-arrangement @providers:workspace-layout-js
  Scenario: Find the windows where I left them
    Given the engineer arranged the windows of a project
    When the engineer opens a project again on this device
    Then every window stands where it was left

    Examples: the fixtures that prove it
      | fixture                   |
      | A window hidden, and kept |

  @scenario:resize-panels @providers:workspace-layout-js
  Scenario: Resize the panels inside a window
    Given a window holds panels side by side
    When the engineer drags the line between them
    Then each panel takes its new size
    And it keeps that size when the engineer returns on this device

  @scenario:agent-window @providers:ide-js,workspace-layout-js
  Scenario: Open and close the agent from the shell
    Given a project is open in the workspace
    When the engineer presses Agent in the shell
    Then the agent's window joins the workspace where the layout keeps it
    And a project in Build shows its Inspector there instead
    And pressing Agent again takes the window away and keeps what was said

    Examples: the fixtures that prove it
      | fixture                    |
      | Agent pressed in the shell |

  @scenario:wait-for-command @providers:ide-js,host-catalog-index,host-catalog-active
  Scenario: Wait for a command that isn't published
    Given the catalogue doesn't publish a command a press needs
    When the engineer presses it
    Then the project names the missing command and starts nothing
    And the same press works once the command is published

    Examples: the fixtures that prove it
      | fixture                                      |
      | Save layout, before its command is published |

  @scenario:answer-differs @providers:ide-js,run-scenario-circuit
  Scenario: See an answer that differs from the one expected
    Given the page worked out what a press should answer
    When the catalogue's capability answers something else
    Then the project shows the observed answer beside the expected one, each with its contract
    And the project stays as it was before the press

    #@map stands.asked = {contractId:"project-place-request.v1",project:project,view:view,press:press}
    #@rule asks.stopped = find([stands.code,stands.wrong],x,equals(type(x),"string"))
    #@rule asks.same = and(equals(type(project),"string"),equals(stands.workspace,"YES"),equals(stands.project,project))
    #@rule asks = {stopped:stopped,reads:if(and(equals(type(stopped),"null"),equals(type(press),"null"),equals(same,false)),"YES","NO"),lists:if(and(equals(type(stopped),"null"),equals(type(stands.need),"string"),equals(stands.served,"NO")),"YES","NO")}
    #@map read.project = project
    #@map listed.need = stands.need
    #@rule ready.served = or(equals(stands.served,"YES"),equals(listed.served,"YES"))
    #@rule ready = {served:if(served,"YES","NO"),binds:if(and(equals(type(asks.stopped),"null"),served,matches(press,"build:stage:[^]*")),"YES","NO")}
    #@map ports.need = stands.need
    #@rule goes.stopped = find([asks.stopped,ports.code],x,equals(type(x),"string"))
    #@rule goes = {stopped:stopped,on:if(and(equals(type(stopped),"null"),equals(type(press),"string")),"YES","NO")}
    #@map made.served = ready.served
    #@map sent.commands = made.commands
    #@rule came.stopped = find([goes.stopped,read.code,made.code,sent.code],x,equals(type(x),"string"))
    #@rule came.lacks = flat-map([listed.lacks,sent.lacks],l,if(equals(type(l),"array"),l,[]))
    #@rule came = {stopped:stopped,says:flat-map([lacks,[stopped]],l,filter(l,x,equals(type(x),"string"))),waits:unique(filter(lacks,x,matches(x,"[a-z][a-z0-9-]*"))),arranges:if(and(equals(type(stopped),"null"),if(equals(type(press),"string"),matches(press,"lay:[^]*"),and(equals(asks.reads,"YES"),equals(type(project),"string")))),"YES","NO")}
    #@map arrange.keeps = if(equals(type(press),"string"),"YES","NO")
    #@map show.view = view
    #@map show.stopped = came.stopped
    #@map show.says = came.says
    #@map show.lay = if(and(equals(type(arrange.modes),"object"),equals(type(arrange.saved),"array")),{modes:arrange.modes,saved:arrange.saved},null)
    #@rule drawn = {failed:if(equals(type(show.code),"string"),"YES","NO")}
    #@map told.unopened = show.code
    #@rule ended.status = if(equals(drawn.failed,"YES"),"UNOPENED",if(equals(type(sent.differs),"object"),"DIFFERS",if(equals(type(came.stopped),"string"),"UNREAD",if(greater-than(length(came.waits),0),"WAITING","SHOWN"))))
    #@rule ended = {contractId:"project-place.v1",status:status,project:project,view:view,code:if(equals(status,"UNOPENED"),show.code,if(equals(status,"UNREAD"),came.stopped,null)),waits:if(equals(status,"WAITING"),came.waits,[]),differs:if(equals(status,"DIFFERS"),sent.differs,null)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","project","view","code","waits","differs"],"properties":{"contractId":{"const":"project-place.v1"},"status":{"type":"string","enum":["SHOWN","UNREAD","WAITING","DIFFERS","UNOPENED"]},"project":{"type":["string","null"],"maxLength":120},"view":{"type":["string","null"],"maxLength":40},"code":{"type":["string","null"],"minLength":1},"waits":{"type":"array","uniqueItems":true,"items":{"type":"string","pattern":"^[a-z][a-z0-9-]*$"}},"differs":{"type":["object","null"]}}}
    #@case {"label":"A project opened in the view its address names","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":"rules","press":null},"answers":{"stands":{"code":null,"wrong":null,"project":null,"workspace":"NO","need":null,"served":null},"read":{"code":null},"listed":null,"ports":null,"made":null,"sent":null,"arrange":{"code":null,"modes":{"build":{"root":{"id":"main","split":"across","parts":[{"share":0.15,"node":{"id":"left","group":[],"on":null}},{"share":0.6,"node":{"id":"work","split":"down","parts":[{"share":0.7,"node":{"id":"docs","split":"across","parts":[{"share":0.554,"node":{"id":"drawing","group":["circuit"],"on":"circuit"}},{"share":0.446,"node":{"id":"documents","group":["application","file:features/read-public-source-repository.feature","file:circuits/read-public-source-repository.sej.json"],"on":"file:circuits/read-public-source-repository.sej.json"}}]}},{"share":0.3,"node":{"id":"foot","split":"across","parts":[{"share":0.55,"node":{"id":"bottom","group":["changes"],"on":"changes"}},{"share":0.45,"node":{"id":"run","group":["scenario"],"on":"scenario"}}]}}]}},{"share":0.25,"node":{"id":"right","group":[],"on":null}}]},"floating":[],"auto":[{"window":"explorer","edge":"left"},{"window":"inspector","edge":"right"}],"hidden":[],"was":{"explorer":"left","inspector":"right"},"maxed":null,"next":1},"code":{"root":{"id":"main","split":"across","parts":[{"share":0.16,"node":{"id":"left","group":[],"on":null}},{"share":0.6,"node":{"id":"docs","split":"across","parts":[{"share":0.803,"node":{"id":"documents","group":["circuit","file:project.json","file:circuits/transform-derive-project-events.sej.json"],"on":"file:circuits/transform-derive-project-events.sej.json"}},{"share":0.197,"node":{"id":"side","group":["application"],"on":"application"}}]}},{"share":0.24,"node":{"id":"right","group":[],"on":null}}]},"floating":[],"auto":[{"window":"explorer","edge":"left"},{"window":"agent","edge":"right"}],"hidden":["scenario"],"was":{"explorer":"left","agent":"right","scenario":"run"},"maxed":null,"next":1}},"saved":[]},"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"SHOWN","view":"rules"}}
    #@case {"label":"The list of projects","given":{"project":null,"view":null,"press":null},"answers":{"stands":{"code":null,"wrong":null,"project":null,"workspace":"NO","need":null,"served":null},"read":{"code":null},"listed":null,"ports":null,"made":null,"sent":null,"arrange":null,"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":null,"status":"SHOWN","view":null}}
    #@case {"label":"The project can’t be read","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":null,"press":null},"answers":{"stands":{"code":null,"wrong":null,"project":null,"workspace":"NO","need":null,"served":null},"read":{"code":"ESTATE_UNREACHABLE"},"listed":null,"ports":null,"made":null,"sent":null,"arrange":null,"show":{"code":null},"told":null},"outcome":"UNREAD","check":{"code":"ESTATE_UNREACHABLE","differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"UNREAD","view":null}}
    #@case {"label":"Windows kept on this device that can’t be drawn","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":null,"press":null},"answers":{"stands":{"code":null,"wrong":null,"project":null,"workspace":"NO","need":null,"served":null},"read":{"code":null},"listed":null,"ports":null,"made":null,"sent":null,"arrange":{"code":null,"modes":{"assembly":{"root":{"id":"main","group":["circuit"],"on":"circuit"}},"code":{"root":{"id":"main","group":["circuit"],"on":"circuit"}}},"saved":[]},"show":{"code":"Cannot read properties of undefined (reading 'some')"},"told":{"code":null}},"outcome":"UNOPENED","check":{"code":"Cannot read properties of undefined (reading 'some')","differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"UNOPENED","view":null}}
    #@case {"label":"Try again reads the project and opens it","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":"assembly","press":null},"answers":{"stands":{"code":null,"wrong":null,"project":null,"workspace":"NO","need":null,"served":null},"read":{"code":null},"listed":null,"ports":null,"made":null,"sent":null,"arrange":{"code":null,"modes":{"build":{"root":{"id":"main","split":"across","parts":[{"share":0.15,"node":{"id":"left","group":[],"on":null}},{"share":0.6,"node":{"id":"work","split":"down","parts":[{"share":0.7,"node":{"id":"docs","split":"across","parts":[{"share":0.554,"node":{"id":"drawing","group":["circuit"],"on":"circuit"}},{"share":0.446,"node":{"id":"documents","group":["application","file:features/read-public-source-repository.feature","file:circuits/read-public-source-repository.sej.json"],"on":"file:circuits/read-public-source-repository.sej.json"}}]}},{"share":0.3,"node":{"id":"foot","split":"across","parts":[{"share":0.55,"node":{"id":"bottom","group":["changes"],"on":"changes"}},{"share":0.45,"node":{"id":"run","group":["scenario"],"on":"scenario"}}]}}]}},{"share":0.25,"node":{"id":"right","group":[],"on":null}}]},"floating":[],"auto":[{"window":"explorer","edge":"left"},{"window":"inspector","edge":"right"}],"hidden":[],"was":{"explorer":"left","inspector":"right"},"maxed":null,"next":1},"code":{"root":{"id":"main","split":"across","parts":[{"share":0.16,"node":{"id":"left","group":[],"on":null}},{"share":0.6,"node":{"id":"docs","split":"across","parts":[{"share":0.803,"node":{"id":"documents","group":["circuit","file:project.json","file:circuits/transform-derive-project-events.sej.json"],"on":"file:circuits/transform-derive-project-events.sej.json"}},{"share":0.197,"node":{"id":"side","group":["application"],"on":"application"}}]}},{"share":0.24,"node":{"id":"right","group":[],"on":null}}]},"floating":[],"auto":[{"window":"explorer","edge":"left"},{"window":"agent","edge":"right"}],"hidden":["scenario"],"was":{"explorer":"left","agent":"right","scenario":"run"},"maxed":null,"next":1},"assembly":{"root":{"id":"main","split":"across","parts":[{"share":0.16,"node":{"id":"left","group":[],"on":null}},{"share":0.6,"node":{"id":"documents","group":["page"],"on":"page"}},{"share":0.24,"node":{"id":"right","group":[],"on":null}}]},"floating":[],"auto":[{"window":"explorer","edge":"left"},{"window":"agent","edge":"right"}],"hidden":["scenario"],"was":{"explorer":"left","agent":"right","scenario":"run"},"maxed":null,"next":1}},"saved":[]},"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"SHOWN","view":"assembly"}}
    #@case {"label":"Back to Rules","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":"rules","press":null},"answers":{"stands":{"code":null,"wrong":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","workspace":"YES","need":null,"served":null},"read":null,"listed":null,"ports":null,"made":null,"sent":null,"arrange":null,"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"SHOWN","view":"rules"}}
    #@case {"label":"Light chosen while a file is edited","given":{"project":"20c15ac4-ebdc-cdc4-5f8b-5f4efdf6b0b1","view":"assembly","press":null},"answers":{"stands":{"code":null,"wrong":null,"project":"20c15ac4-ebdc-cdc4-5f8b-5f4efdf6b0b1","workspace":"YES","need":null,"served":null},"read":null,"listed":null,"ports":null,"made":null,"sent":null,"arrange":null,"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":"20c15ac4-ebdc-cdc4-5f8b-5f4efdf6b0b1","status":"SHOWN","view":"assembly"}}
    #@case {"label":"A window hidden, and kept","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":"assembly","press":"lay:hide:scenario"},"answers":{"stands":{"code":null,"wrong":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","workspace":"YES","need":null,"served":null},"read":null,"listed":null,"ports":null,"made":{"code":null,"commands":[],"sends":"NO"},"sent":null,"arrange":{"code":null,"modes":null,"saved":null},"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"SHOWN","view":"assembly"}}
    #@case {"label":"Agent pressed in the shell","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":"assembly","press":"agent"},"answers":{"stands":{"code":null,"wrong":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","workspace":"YES","need":null,"served":null},"read":null,"listed":null,"ports":null,"made":{"code":null,"commands":[],"sends":"NO"},"sent":null,"arrange":null,"show":{"code":null},"told":null},"outcome":"SHOWN","check":{"code":null,"differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"SHOWN","view":"assembly"}}
    #@case {"label":"Save layout, before its command is published","given":{"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","view":"assembly","press":"lay:save"},"answers":{"stands":{"code":null,"wrong":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","workspace":"YES","need":"keep-layout","served":"NO"},"read":null,"listed":{"code":null,"served":"NO","lacks":["keep-workspace-layout"]},"ports":null,"made":{"code":null,"commands":[],"sends":"NO"},"sent":null,"arrange":{"code":null,"modes":null,"saved":null},"show":{"code":null},"told":null},"outcome":"WAITING","check":{"code":null,"differs":null,"project":"d851ecea-8c5e-da69-67e4-688b5937b4dc","status":"WAITING","view":"assembly"}}
