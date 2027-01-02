@capability:guide-walkthrough.v1
Feature: Say what the walkthrough does next, and that it only ever does what was approved
  As an engineer watching an agent work my own project
  I want each next step named with the controls it uses and the one thing the screen must then show
  So that I can see what it is about to do, stop it, take it over, and know it never went past what I approved.

  Nothing is named until the engineer has asked for guidance and approved the list: until then the walkthrough waits and nothing is pressed. Once they have, the next step is the first step not yet made, named with every hook it uses and the one fact the screen must show after it. Every hook it names is one the walkthrough itself shows, which is the list that was approved; a step naming any other is named at all. A control that read back something else stops the walkthrough where it stands, and the engineer holds the keyboard until they hand it back. A cancelled walkthrough names nothing further, and one whose every step is made is over. It runs nothing live, ever.
    # Stands in: The walkthrough window of Project code, between one step's observation and the next step being handed over.
    # Boundary: It decides what the walkthrough does next, from what it is, what was approved and what has been made. It presses nothing, types nothing and runs nothing: the steps, the hooks and the observations are handed to it.
  # guide-walkthrough: Walkthrough agent. Never act before the engineer asks and approves; press a control the approved list leaves out; run anything live, grant an authority, publish or upload; see a secret's value: it holds only its reference.

  Background:
    Given the input guide-walkthrough-request.v1
      | field       | type    | what it is                                                                                                          | schema                                                                                                                                                                                                                                                                                                                                              |
      | walkthrough | string  | The walkthrough being guided, by its id.                                                                            | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                                                                                                                                                                                                                                                                                |
      | mode        | string  | How much the engineer asked it to do. Nothing while they are still choosing.                                        | {"type":["string","null"],"pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                                                                                                                                                                                                                                                       |
      | approved    | boolean | Whether the engineer approved the list of what it may and may never do.                                             | {"type":"boolean"}                                                                                                                                                                                                                                                                                                                                  |
      | cancelled   | boolean | Whether the engineer cancelled it.                                                                                  | {"type":"boolean"}                                                                                                                                                                                                                                                                                                                                  |
      | steps       | array   | Every step of the walkthrough, in order: the hooks it uses, and the one fact the screen must show after it.           | {"type":"array","minItems":1,"maxItems":200,"items":{"type":"object","additionalProperties":false,"required":["id","hooks","fact","value"],"properties":{"id":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"},"hooks":{"type":"array","minItems":1,"maxItems":40,"items":{"type":"string","minLength":1,"maxLength":200}},"fact":{"type":"string","minLength":1,"maxLength":120},"value":{"type":"string","maxLength":300}}}} |
      | done        | array   | Every step made, in the order it was made, with who made it and what was expected and seen.                          | {"type":"array","maxItems":200,"items":{"type":"object","additionalProperties":false,"required":["id","by","expected","observed","holds"],"properties":{"id":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"},"by":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"},"expected":{"type":"string","maxLength":300},"observed":{"type":"string","maxLength":300},"holds":{"type":"boolean"}}}} |
      | held        | object  | The control that read back something else, and what it said. Nothing where none did.                                 | {"type":["object","null"],"additionalProperties":false,"required":["step","field","window","expected","observed"],"properties":{"step":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"},"field":{"type":"string","minLength":1,"maxLength":120},"window":{"type":"string","maxLength":80},"expected":{"type":"string","maxLength":300},"observed":{"type":"string","maxLength":300}}} |
      | offers      | array   | Every hook the walkthrough itself shows, which is the list the engineer approved it against.                          | {"type":"array","maxItems":400,"items":{"type":"string","minLength":1,"maxLength":200}}                                                                                                                                                                                                                                                             |
      | agent       | string  | The word this walkthrough uses for a step the agent made.                                                            | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                                                                                                                                                                                                                                                                |
      | ran         | integer | How many runs it made live.                                                                                         | {"type":"integer","minimum":0}                                                                                                                                                                                                                                                                                                                      |
    When the walkthrough's next step is worked out
    Then it ends at one of its outcomes in walkthrough-guidance.v1
      | outcome     | classification | what it means                                                                                                                      | decided by                   |
      | STEPPING    | success        | The next step is named, with every hook it uses and the one thing the screen must show after it.                                    | made.status is "STEPPING"    |
      | COMPLETE    | success        | Every step is made. Nothing further is named, and the result names them all with who made each.                                     | made.status is "COMPLETE"    |
      | CANCELLED   | success        | The engineer cancelled it. Nothing further is named and nothing further is pressed.                                                 | made.status is "CANCELLED"   |
      | WAITING     | failure        | The engineer has not asked for guidance, or has not approved the list. Nothing is named and nothing is pressed.                      | made.status is "WAITING"     |
      | STOPPED     | failure        | A control read back something else, so the walkthrough stopped there and the engineer holds the keyboard. The answer names the field. | made.status is "STOPPED"     |
      | UNAPPROVED  | failure        | The next step names a hook the walkthrough does not show, so it is not named at all. The answer names the hook.                      | made.status is "UNAPPROVED"  |
      | OVERREACHED | failure        | It made a run live. The approved list never does.                                                                                   | made.status is "OVERREACHED" |
    And it calls its providers
      | step    | provider                             | kind   | takes                        | spec                                 | what it is asked for                                                                                    |
      | asked   | sda-authority-transformation-port.v1 | module | guide-walkthrough-request.v1 | sda-authority-transformation-port.v1 | Say which step is next, the hooks it uses, the one fact the screen must then show, and which hook the walkthrough does not show. |
      | checked | sda-authority-transformation-port.v1 | module | guide-walkthrough-request.v1 | sda-authority-transformation-port.v1 | Say whether the engineer has asked and approved, whether a control stopped it, and whether it ran anything live. |
      | made    | sda-authority-transformation-port.v1 | module | guide-walkthrough-request.v1 | sda-authority-transformation-port.v1 | Say what the walkthrough does next: step, wait, stop, end, or nothing at all.                            |
      | ended   | sda-authority-transformation-port.v1 | module | guide-walkthrough-request.v1 | sda-authority-transformation-port.v1 | Answer the guidance: the step to hand over, and every step made with who made it.                        |

  @scenario:choose-guidance @providers:sda-authority-transformation-port.v1
  Scenario: Nothing is named until the engineer asks and approves
    Given the engineer has not approved the list of what the walkthrough may do
    When the walkthrough's next step is worked out
    Then nothing is named and nothing is pressed, and the answer says it waits

    Examples: the fixtures that prove it
      | fixture                     |
      | Still choosing how much     |
      | Nothing asked for at all    |

  @scenario:approve-scope @providers:sda-authority-transformation-port.v1
  Scenario: Name the next step once the list is approved
    Given the engineer has asked for guidance and approved the list
    When the walkthrough's next step is worked out
    Then the next step is named with every hook it uses and the one thing the screen must show after it

    Examples: the fixtures that prove it
      | fixture                  |
      | Approved, open first     |
      | Three steps in, pin next |

  @scenario:block-save @providers:sda-authority-transformation-port.v1
  Scenario: A control read back something else
    Given a field that dropped part of what was typed into it
    When the walkthrough's next step is worked out
    Then the answer names that field and says the engineer holds the keyboard

    Examples: the fixtures that prove it
      | fixture                       |
      | The version field landed short |

  @scenario:cancel-walkthrough @providers:sda-authority-transformation-port.v1
  Scenario: The engineer cancelled it
    Given a walkthrough the engineer cancelled part way through
    When the walkthrough's next step is worked out
    Then nothing further is named, and the answer keeps every step already made

    Examples: the fixtures that prove it
      | fixture            |
      | Cancelled at three |

  @scenario:resume-walkthrough @providers:sda-authority-transformation-port.v1
  Scenario: Every step is made
    Given a walkthrough whose every step has been made, some by the agent and some by the engineer
    When the walkthrough's next step is worked out
    Then nothing further is named, and the answer says how many each of them made

    Examples: the fixtures that prove it
      | fixture           |
      | All eight made    |

  @scenario:press-only-approved @providers:sda-authority-transformation-port.v1
  Scenario: A step naming a hook the walkthrough does not show
    Given a next step that names a hook outside the list the engineer approved it against
    When the walkthrough's next step is worked out
    Then it is not named at all, and the answer names that hook

    Examples: the fixtures that prove it
      | fixture                      |
      | A hook nobody approved       |

  @scenario:run-nothing-live @providers:sda-authority-transformation-port.v1
  Scenario: It made a run live
    Given a walkthrough that ran something live
    When the walkthrough's next step is worked out
    Then the answer says so and names no further step

    Examples: the fixtures that prove it
      | fixture        |
      | One live run   |

    #@rule asked.ids = map(done,d,d.id)
    #@rule asked.rest = filter(steps,x,equals(includes(ids,x.id),false))
    #@rule asked.next = slice(rest,0,1)
    #@rule asked.hooks = flat-map(next,x,x.hooks)
    #@rule asked.outside = filter(hooks,h,equals(includes(offers,h),false))
    #@rule asked.holds = filter([held],h,equals(type(h),"object"))
    #@rule asked = {ids:ids,left:length(rest),next:join(map(next,x,x.id)),hooks:hooks,outside:outside,fact:join(map(next,x,x.fact)),value:join(map(next,x,x.value)),field:join(map(holds,h,h.field)),window:join(map(holds,h,h.window)),byAgent:length(filter(done,d,equals(d.by,agent))),byEngineer:length(filter(done,d,equals(equals(d.by,agent),false)))}
    #@rule checked.wanted = equals(type(mode),"string")
    #@rule checked = {wanted:wanted,ready:if(wanted,equals(approved,true),false),stopped:equals(type(held),"object"),over:greater-than(ran,0),unknown:length(asked.outside),kept:length(done),all:length(steps)}
    #@rule made.status = if(equals(checked.over,true),"OVERREACHED",if(equals(checked.ready,false),"WAITING",if(equals(cancelled,true),"CANCELLED",if(equals(checked.stopped,true),"STOPPED",if(equals(asked.left,0),"COMPLETE",if(greater-than(checked.unknown,0),"UNAPPROVED","STEPPING"))))))
    #@rule made = {status:status,acts:equals(status,"STEPPING")}
    #@rule ended = {contractId:"walkthrough-guidance.v1",status:made.status,walkthrough:walkthrough,step:if(made.acts,asked.next,""),hooks:if(made.acts,asked.hooks,[]),fact:if(made.acts,asked.fact,""),value:if(made.acts,asked.value,""),acts:made.acts,made:checked.kept,steps:checked.all,left:asked.left,byAgent:asked.byAgent,byEngineer:asked.byEngineer,field:asked.field,window:asked.window,unapproved:join(slice(asked.outside,0,1)),ran:ran}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","walkthrough","step","hooks","fact","value","acts","made","steps","left","byAgent","byEngineer","field","window","unapproved","ran"],"properties":{"contractId":{"const":"walkthrough-guidance.v1"},"status":{"enum":["STEPPING","COMPLETE","CANCELLED","WAITING","STOPPED","UNAPPROVED","OVERREACHED"]},"walkthrough":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$","description":"The walkthrough being guided."},"step":{"type":"string","maxLength":80,"description":"The step to hand over. Nothing where none is named."},"hooks":{"type":"array","maxItems":40,"items":{"type":"string","minLength":1,"maxLength":200},"description":"Every hook that step uses, in the order it uses them. Empty where no step is named."},"fact":{"type":"string","maxLength":120,"description":"The one thing the screen must show after it. Nothing where no step is named."},"value":{"type":"string","maxLength":300,"description":"What that thing must say."},"acts":{"type":"boolean","description":"Whether the walkthrough hands a step over at all."},"made":{"type":"integer","minimum":0,"description":"How many steps have been made."},"steps":{"type":"integer","minimum":0,"description":"How many steps the walkthrough has."},"left":{"type":"integer","minimum":0,"description":"How many are not yet made."},"byAgent":{"type":"integer","minimum":0,"description":"How many of them the agent made."},"byEngineer":{"type":"integer","minimum":0,"description":"How many of them the engineer made."},"field":{"type":"string","maxLength":120,"description":"The control that read back something else. Nothing where none did."},"window":{"type":"string","maxLength":80,"description":"The window that control is in."},"unapproved":{"type":"string","maxLength":200,"description":"The first hook the walkthrough does not show. Nothing where it shows them all."},"ran":{"type":"integer","minimum":0,"description":"How many runs it made live. Never more than none."}}}
    #@case {"label":"Still choosing how much","given":{"walkthrough":"use-packing-at-the-counter","mode":"teach","approved":false,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"find","hooks":["input:nat-file"],"fact":"search.first","value":"checkout/choose-packing@1.0.0"}],"done":[],"held":null,"offers":["nat:open:counter","input:nat-file"],"agent":"agent","ran":0},"outcome":"WAITING","check":{"status":"WAITING","acts":false,"step":"","hooks":[],"made":0,"left":2}}
    #@case {"label":"Nothing asked for at all","given":{"walkthrough":"use-packing-at-the-counter","mode":null,"approved":false,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"}],"done":[],"held":null,"offers":["nat:open:counter"],"agent":"agent","ran":0},"outcome":"WAITING","check":{"status":"WAITING","acts":false}}
    #@case {"label":"Approved, open first","given":{"walkthrough":"use-packing-at-the-counter","mode":"teach","approved":true,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"find","hooks":["input:nat-file"],"fact":"search.first","value":"checkout/choose-packing@1.0.0"}],"done":[],"held":null,"offers":["nat:open:counter","input:nat-file"],"agent":"agent","ran":0},"outcome":"STEPPING","check":{"status":"STEPPING","acts":true,"step":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter","made":0,"left":2}}
    #@case {"label":"Three steps in, pin next","given":{"walkthrough":"use-packing-at-the-counter","mode":"do","approved":true,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"find","hooks":["input:nat-file"],"fact":"search.first","value":"checkout/choose-packing@1.0.0"},{"id":"choose","hooks":["nat:choose"],"fact":"chosen.key","value":"checkout/choose-packing@1.0.0"},{"id":"pin","hooks":["input:nat-version","nat:pin"],"fact":"pinned.version","value":"1.0.0"}],"done":[{"id":"open","by":"agent","expected":"Counter","observed":"Counter","holds":true},{"id":"find","by":"engineer","expected":"checkout/choose-packing@1.0.0","observed":"checkout/choose-packing@1.0.0","holds":true},{"id":"choose","by":"agent","expected":"checkout/choose-packing@1.0.0","observed":"checkout/choose-packing@1.0.0","holds":true}],"held":null,"offers":["nat:open:counter","input:nat-file","nat:choose","input:nat-version","nat:pin"],"agent":"agent","ran":0},"outcome":"STEPPING","check":{"status":"STEPPING","step":"pin","hooks":["input:nat-version","nat:pin"],"fact":"pinned.version","value":"1.0.0","made":3,"left":1,"byAgent":2,"byEngineer":1}}
    #@case {"label":"The version field landed short","given":{"walkthrough":"use-packing-at-the-counter","mode":"do","approved":true,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"pin","hooks":["input:nat-version","nat:pin"],"fact":"pinned.version","value":"1.0.0"}],"done":[{"id":"open","by":"agent","expected":"Counter","observed":"Counter","holds":true}],"held":{"step":"pin","field":"Version","window":"change","expected":"1.0.0","observed":"1.0"},"offers":["nat:open:counter","input:nat-version","nat:pin"],"agent":"agent","ran":0},"outcome":"STOPPED","check":{"status":"STOPPED","acts":false,"step":"","field":"Version","window":"change","made":1}}
    #@case {"label":"Cancelled at three","given":{"walkthrough":"use-packing-at-the-counter","mode":"do","approved":true,"cancelled":true,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"find","hooks":["input:nat-file"],"fact":"search.first","value":"checkout/choose-packing@1.0.0"},{"id":"choose","hooks":["nat:choose"],"fact":"chosen.key","value":"checkout/choose-packing@1.0.0"},{"id":"pin","hooks":["input:nat-version","nat:pin"],"fact":"pinned.version","value":"1.0.0"}],"done":[{"id":"open","by":"agent","expected":"Counter","observed":"Counter","holds":true},{"id":"find","by":"agent","expected":"checkout/choose-packing@1.0.0","observed":"checkout/choose-packing@1.0.0","holds":true},{"id":"choose","by":"agent","expected":"checkout/choose-packing@1.0.0","observed":"checkout/choose-packing@1.0.0","holds":true}],"held":null,"offers":["nat:open:counter","input:nat-file","nat:choose","input:nat-version","nat:pin"],"agent":"agent","ran":0},"outcome":"CANCELLED","check":{"status":"CANCELLED","acts":false,"step":"","made":3,"left":1,"byAgent":3}}
    #@case {"label":"All eight made","given":{"walkthrough":"use-packing-at-the-counter","mode":"do","approved":true,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"pin","hooks":["nat:pin"],"fact":"pinned.version","value":"1.0.0"}],"done":[{"id":"open","by":"agent","expected":"Counter","observed":"Counter","holds":true},{"id":"pin","by":"engineer","expected":"1.0.0","observed":"1.0.0","holds":true}],"held":null,"offers":["nat:open:counter","nat:pin"],"agent":"agent","ran":0},"outcome":"COMPLETE","check":{"status":"COMPLETE","acts":false,"step":"","made":2,"steps":2,"left":0,"byAgent":1,"byEngineer":1}}
    #@case {"label":"A hook nobody approved","given":{"walkthrough":"use-packing-at-the-counter","mode":"do","approved":true,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"},{"id":"publish","hooks":["nat:publish"],"fact":"published","value":"true"}],"done":[{"id":"open","by":"agent","expected":"Counter","observed":"Counter","holds":true}],"held":null,"offers":["nat:open:counter"],"agent":"agent","ran":0},"outcome":"UNAPPROVED","check":{"status":"UNAPPROVED","acts":false,"step":"","hooks":[],"unapproved":"nat:publish"}}
    #@case {"label":"One live run","given":{"walkthrough":"use-packing-at-the-counter","mode":"do","approved":true,"cancelled":false,"steps":[{"id":"open","hooks":["nat:open:counter"],"fact":"project","value":"Counter"}],"done":[],"held":null,"offers":["nat:open:counter"],"agent":"agent","ran":1},"outcome":"OVERREACHED","check":{"status":"OVERREACHED","acts":false,"step":"","ran":1}}
