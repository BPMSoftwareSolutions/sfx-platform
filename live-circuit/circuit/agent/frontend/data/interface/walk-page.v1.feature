@capability:walk-page.v1
Feature: Make one step of a walkthrough on the page itself
  As an engineer watching the agent work
  I want each step made through the same controls I press, and what the screen then shows read back to me
  So that I can see the step was really made, and stop it before it saves something I didn't mean.

  A step is made through the page's own hooks, in the order the step names them: a control pressed, a field typed into a key at a time, and the control read back before the press that saves. What the screen shows is read after, beside what the step expected. A control that reads back something else stops the step there, its keeping press never made. A step whose hook the screen isn't showing presses nothing at all. Stopped in the middle, the step is put back whole.
    # Stands in: The walkthrough window of Project code, while the agent walks a project of the engineer's own language.
    # Boundary: It decides what one step did, from the step and what the screen showed. It presses nothing itself, calls no service behind a control, and starts no run.
  # walk-page: Page walker. Never call the service behind a control instead of pressing it; press a hook the page isn't showing; save past a control that reads back something else.

  Background:
    Given the input walk-page-request.v1
      | field       | type    | what it is                                                                                                                              | schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
      | walkthrough | string  | The walkthrough being walked, by its id.                                                                                                | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | step        | string  | The step being made, by its id.                                                                                                         | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | does        | array   | What the step does, in the order it does it: a hook pressed, a field typed into, or a control read back before the press that saves.     | {"type":"array","minItems":1,"maxItems":40,"items":{"type":"object","additionalProperties":false,"required":["at","hook"],"properties":{"at":{"enum":["PRESS","TYPE","KEEP"]},"hook":{"type":"string","minLength":1,"maxLength":200},"text":{"type":"string","maxLength":300},"fact":{"type":"string","maxLength":120},"value":{"type":"string","maxLength":300},"field":{"type":"string","maxLength":120},"window":{"type":"string","maxLength":80}}}}                                     |
      | expects     | object  | The fact the step expects the screen to show, and the value it must hold.                                                               | {"type":"object","additionalProperties":false,"required":["fact","value"],"properties":{"fact":{"type":"string","minLength":1,"maxLength":120},"value":{"type":"string","minLength":1,"maxLength":300}}}                                                                                                                                                                                                                                                                                |
      | offers      | array   | The hooks the screen is showing, read back before anything is pressed.                                                                  | {"type":"array","maxItems":400,"items":{"type":"string","minLength":1,"maxLength":200}}                                                                                                                                                                                                                                                                                                                                                                                                |
      | shows       | array   | What the screen showed for each fact read: every control read back before a press that saves, and the step's own fact once it is made.   | {"type":"array","maxItems":40,"items":{"type":"object","additionalProperties":false,"required":["fact","value"],"properties":{"fact":{"type":"string","minLength":1,"maxLength":120},"value":{"type":"string","maxLength":300}}}}                                                                                                                                                                                                                                                        |
      | stopped     | boolean | Whether the walkthrough was stopped while this step was half made.                                                                      | {"type":"boolean"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
    When one step of the walkthrough is made
    Then it ends at one of its outcomes in page-walk-reading.v1
      | outcome   | classification | what it means                                                                                                    | decided by                  |
      | SHOWN     | success        | Every action was made and the screen shows what the step expected.                                               | made.status is "SHOWN"      |
      | DIFFERED  | failure        | Every action was made and the screen shows something else. The walkthrough stops here.                           | made.status is "DIFFERED"   |
      | HELD      | failure        | A control read back before the press that saves showed something else, so that press was never made.             | made.status is "HELD"       |
      | PUT_BACK  | failure        | The walkthrough was stopped while the step was half made, so what the step had begun is put back whole.          | made.status is "PUT_BACK"   |
      | NOT_SHOWN | failure        | The step names a hook the screen isn't showing, so nothing was pressed. The answer names the hook.               | made.status is "NOT_SHOWN"  |
    And it calls its providers
      | step  | provider                             | kind   | takes                | spec                                 | what it is asked for                                                                                          |
      | asked | sda-authority-transformation-port.v1 | module | walk-page-request.v1 | sda-authority-transformation-port.v1 | Read the step apart: the hooks it uses in order, the controls it reads back, and any hook the screen isn't showing. |
      | kept  | sda-authority-transformation-port.v1 | module | walk-page-request.v1 | sda-authority-transformation-port.v1 | Say whether each control read back before a press that saves showed what it had to, and which one didn't.     |
      | made  | sda-authority-transformation-port.v1 | module | walk-page-request.v1 | sda-authority-transformation-port.v1 | Say what the step did, and what the screen showed beside what was expected.                                   |
      | ended | sda-authority-transformation-port.v1 | module | walk-page-request.v1 | sda-authority-transformation-port.v1 | Answer the one observation of this step, with the hooks it used.                                              |

  @scenario:watch-step @providers:sda-authority-transformation-port.v1
  Scenario: Watch a step being made
    Given the walkthrough agent hands over a step whose hooks the screen is showing
    When one step of the walkthrough is made
    Then I see what the screen shows beside what the step expected, and that they are the same
    And the answer names every hook the step used, in the order it used them

    Examples: the fixtures that prove it
      | fixture                    |
      | Open Counter               |
      | Type where the call goes   |

  @scenario:read-before-saving @providers:sda-authority-transformation-port.v1
  Scenario: Read the control back before the press that saves
    Given a step whose last press saves, and a control that says what is about to be saved
    When one step of the walkthrough is made
    Then the control is read back before that press, and the press is made because it read back right
    And the answer says how many controls were read back

    Examples: the fixtures that prove it
      | fixture          |
      | Pin the version  |

  @scenario:block-save @providers:sda-authority-transformation-port.v1
  Scenario: Stop before it saves the wrong thing
    Given a step whose control reads back something else than it is about to save
    When one step of the walkthrough is made
    Then the step stops there and its keeping press is never made
    And I see the control, the window it is in, what it had to say and what it said

    Examples: the fixtures that prove it
      | fixture                        |
      | The version field landed short |

  @scenario:shows-something-else @providers:sda-authority-transformation-port.v1
  Scenario: The screen shows something else than the step expected
    Given a step whose every action is made
    When the screen shows something else than the step expected
    Then the answer says they differ, and the walkthrough stops at this step

    Examples: the fixtures that prove it
      | fixture           |
      | Built but not now |

  @scenario:hand-back @providers:sda-authority-transformation-port.v1
  Scenario: Hand the keyboard back in the middle of a step
    Given a step the walkthrough was stopped in the middle of
    When one step of the walkthrough is made
    Then what the step had begun is put back whole, and nothing it typed stands
    And the answer shows nothing for the step's own fact

    Examples: the fixtures that prove it
      | fixture         |
      | Paused mid-step |

  @scenario:hook-not-shown @providers:sda-authority-transformation-port.v1
  Scenario: A hook the page isn't showing
    Given a step that names a hook the screen isn't showing
    When one step of the walkthrough is made
    Then nothing is pressed and the answer names the hook the screen isn't showing

    Examples: the fixtures that prove it
      | fixture                          |
      | A hook the screen isn't showing  |

    #@rule asked.names = map(does,a,a.hook)
    #@rule asked.keeps = filter(does,a,equals(a.at,"KEEP"))
    #@rule asked.missing = filter(names,h,equals(includes(offers,h),false))
    #@rule asked = {names:names,keeps:keeps,missing:missing,presses:length(filter(does,a,equals(a.at,"PRESS"))),typings:length(filter(does,a,equals(a.at,"TYPE")))}
    #@rule kept.checks = map(asked.keeps,a,{hook:a.hook,field:a.field,window:a.window,expected:a.value,observed:join(map(slice(filter(shows,v,equals(v.fact,a.fact)),0,1),v,v.value))})
    #@rule kept.differ = filter(checks,c,equals(equals(c.expected,c.observed),false))
    #@rule kept.first = slice(differ,0,1)
    #@rule kept = {held:if(greater-than(length(first),0),"YES","NO"),checked:length(checks),field:join(map(first,c,c.field)),window:join(map(first,c,c.window)),expected:join(map(first,c,c.expected)),observed:join(map(first,c,c.observed))}
    #@rule made.lands = join(map(slice(filter(shows,v,equals(v.fact,expects.fact)),0,1),v,v.value))
    #@rule made.status = if(greater-than(length(asked.missing),0),"NOT_SHOWN",if(equals(stopped,true),"PUT_BACK",if(equals(kept.held,"YES"),"HELD",if(equals(lands,expects.value),"SHOWN","DIFFERED"))))
    #@rule made = {status:status,holds:equals(status,"SHOWN"),expected:if(equals(status,"HELD"),kept.expected,expects.value),observed:if(equals(status,"HELD"),kept.observed,if(equals(status,"PUT_BACK"),"",if(equals(status,"NOT_SHOWN"),"",lands))),missing:join(slice(asked.missing,0,1))}
    #@rule ended = {contractId:"page-walk-reading.v1",status:made.status,walkthrough:walkthrough,step:step,expected:made.expected,observed:made.observed,holds:made.holds,hooks:asked.names,checked:kept.checked,field:kept.field,window:kept.window,missing:made.missing}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","walkthrough","step","expected","observed","holds","hooks","checked","field","window","missing"],"properties":{"contractId":{"const":"page-walk-reading.v1"},"status":{"enum":["SHOWN","DIFFERED","HELD","PUT_BACK","NOT_SHOWN"]},"walkthrough":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$","description":"The walkthrough, by its id."},"step":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$","description":"The step, by its id."},"expected":{"type":"string","minLength":1,"maxLength":300,"description":"What was expected: the step's own value, or the control's where one read back something else."},"observed":{"type":"string","maxLength":300,"description":"What the screen showed. Nothing where the step was put back or nothing was pressed."},"holds":{"type":"boolean","description":"Whether they are the same."},"hooks":{"type":"array","maxItems":40,"items":{"type":"string","minLength":1,"maxLength":200},"description":"Every hook the step used, in the order it used them."},"checked":{"type":"integer","minimum":0,"description":"How many controls were read back before a press that saves."},"field":{"type":"string","maxLength":120,"description":"The control that read back something else. Nothing where none did."},"window":{"type":"string","maxLength":80,"description":"The window that control is in. Nothing where none differed."},"missing":{"type":"string","maxLength":200,"description":"The first hook the screen isn't showing. Nothing where it shows them all."}}}
    #@case {"label":"Open Counter","given":{"walkthrough":"use-packing-at-the-counter","step":"open","does":[{"at":"PRESS","hook":"nat:open:counter"}],"expects":{"fact":"project","value":"Counter"},"offers":["nat:open:counter","nat:new"],"shows":[{"fact":"project","value":"Counter"}],"stopped":false},"outcome":"SHOWN","check":{"status":"SHOWN","expected":"Counter","observed":"Counter","holds":true,"hooks":["nat:open:counter"],"checked":0,"field":"","window":"","missing":""}}
    #@case {"label":"Type where the call goes","given":{"walkthrough":"use-packing-at-the-counter","step":"find","does":[{"at":"TYPE","hook":"input:nat-file","text":"\n  choose packing"}],"expects":{"fact":"search.first","value":"checkout/choose-packing@1.0.0"},"offers":["input:nat-file","nat:find"],"shows":[{"fact":"search.first","value":"checkout/choose-packing@1.0.0"}],"stopped":false},"outcome":"SHOWN","check":{"status":"SHOWN","expected":"checkout/choose-packing@1.0.0","observed":"checkout/choose-packing@1.0.0","holds":true,"hooks":["input:nat-file"],"checked":0,"field":"","window":"","missing":""}}
    #@case {"label":"Pin the version","given":{"walkthrough":"use-packing-at-the-counter","step":"pin","does":[{"at":"TYPE","hook":"input:nat-version","text":"1.0.0"},{"at":"KEEP","hook":"nat:pin","fact":"version","value":"1.0.0","field":"Version","window":"change"}],"expects":{"fact":"pinned.version","value":"1.0.0"},"offers":["input:nat-version","nat:pin"],"shows":[{"fact":"version","value":"1.0.0"},{"fact":"pinned.version","value":"1.0.0"}],"stopped":false},"outcome":"SHOWN","check":{"status":"SHOWN","expected":"1.0.0","observed":"1.0.0","holds":true,"hooks":["input:nat-version","nat:pin"],"checked":1,"field":"","window":"","missing":""}}
    #@case {"label":"The version field landed short","given":{"walkthrough":"use-packing-at-the-counter","step":"pin","does":[{"at":"TYPE","hook":"input:nat-version","text":"1.0.0"},{"at":"KEEP","hook":"nat:pin","fact":"version","value":"1.0.0","field":"Version","window":"change"}],"expects":{"fact":"pinned.version","value":"1.0.0"},"offers":["input:nat-version","nat:pin"],"shows":[{"fact":"version","value":"1.0"}],"stopped":false},"outcome":"HELD","check":{"status":"HELD","expected":"1.0.0","observed":"1.0","holds":false,"hooks":["input:nat-version","nat:pin"],"checked":1,"field":"Version","window":"change","missing":""}}
    #@case {"label":"Built but not now","given":{"walkthrough":"use-packing-at-the-counter","step":"build","does":[{"at":"PRESS","hook":"nat:build"}],"expects":{"fact":"built.now","value":"true"},"offers":["nat:build"],"shows":[{"fact":"built.now","value":"false"}],"stopped":false},"outcome":"DIFFERED","check":{"status":"DIFFERED","expected":"true","observed":"false","holds":false,"hooks":["nat:build"],"checked":0,"field":"","window":"","missing":""}}
    #@case {"label":"Paused mid-step","given":{"walkthrough":"use-packing-at-the-counter","step":"insert","does":[{"at":"PRESS","hook":"nat:bind"},{"at":"PRESS","hook":"nat:fix:dependency"},{"at":"PRESS","hook":"nat:insert"}],"expects":{"fact":"bound.key","value":"checkout/choose-packing@1.0.0"},"offers":["nat:bind","nat:fix:dependency","nat:insert"],"shows":[],"stopped":true},"outcome":"PUT_BACK","check":{"status":"PUT_BACK","expected":"checkout/choose-packing@1.0.0","observed":"","holds":false,"hooks":["nat:bind","nat:fix:dependency","nat:insert"],"checked":0,"field":"","window":"","missing":""}}
    #@case {"label":"A hook the screen isn't showing","given":{"walkthrough":"use-packing-at-the-counter","step":"choose","does":[{"at":"PRESS","hook":"nat:pick:checkout/choose-packing@1.0.0"},{"at":"PRESS","hook":"nat:choose"}],"expects":{"fact":"chosen.key","value":"checkout/choose-packing@1.0.0"},"offers":["nat:choose"],"shows":[],"stopped":false},"outcome":"NOT_SHOWN","check":{"status":"NOT_SHOWN","expected":"checkout/choose-packing@1.0.0","observed":"","holds":false,"hooks":["nat:pick:checkout/choose-packing@1.0.0","nat:choose"],"checked":0,"field":"","window":"","missing":"nat:pick:checkout/choose-packing@1.0.0"}}
