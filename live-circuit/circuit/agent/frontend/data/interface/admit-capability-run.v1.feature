@capability:admit-capability-run.v1
Feature: Admit one live run, for exactly what was approved
  As an engineer about to call a published capability for real
  I want the run admitted only for the revision and the input I approved, and only once
  So that nothing runs live that I didn't approve, and one approval can never be spent twice.

  A live run is admitted for exactly one capability, at one revision, on one input by digest, under the authority that capability declares. The engineer approves that run and no other: where the revision or the input has moved since they approved, nothing is admitted, and where that approval already admitted a run, it admits no second one. A case run on its recorded answers admits nothing at all. The receipt names the run, the revision, the input and the authority it was approved under, and says whether anything was really run.
    # Stands in: The client's cases in Project code, beside the case the engineer asked about.
    # Boundary: It says whether one live run may be admitted and writes its receipt. It runs nothing, calls nothing and grants no authority.
  # admit-capability-run: Run admission. Never admit a run nobody approved; admit another revision or input under the same approval; admit a second run under one approval; grant authority the capability doesn't declare.

  Background:
    Given the input admit-capability-run-request.v1
      | field      | type         | what it is                                                                                                                   | schema                                                                                                                                                                                                                                                                                                                                                               |
      | project    | string       | The project that makes the call, by its id.                                                                                  | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                                                                                                                                                                                                                                                                                    |
      | capability | string       | The capability it calls, by its identity.                                                                                    | {"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250}                                                                                                                                                                                                                                                                |
      | revision   | string       | The exact revision it calls, by digest.                                                                                      | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                  |
      | fixture    | string       | The case to run, by its name.                                                                                                | {"type":"string","minLength":1,"maxLength":120}                                                                                                                                                                                                                                                                                                                      |
      | input      | string       | The input that case is run on, by digest.                                                                                    | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                  |
      | mode       | string       | On the case's recorded answers, or live.                                                                                      | {"type":"string","enum":["FIXTURE","LIVE"]}                                                                                                                                                                                                                                                                                                                          |
      | approved   | object, null | What the engineer approved, as they saw it: the case, the revision and the input by digest. Nothing where they approved none. | {"type":["object","null"],"additionalProperties":false,"required":["fixture","revision","input"],"properties":{"fixture":{"type":"string","minLength":1,"maxLength":120},"revision":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"input":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}}}                                                                  |
      | scope      | string       | The authority the capability declares, which the run goes under.                                                             | {"type":"string","pattern":"^[a-z][a-z-]*:[a-z][a-z-]*$"}                                                                                                                                                                                                                                                                                                            |
      | admitted   | array        | Every live run already admitted: the run, the capability, the revision and the input, each by digest.                        | {"type":"array","maxItems":200,"items":{"type":"object","additionalProperties":false,"required":["run","capability","revision","input"],"properties":{"run":{"type":"string","pattern":"^(run\|live)-[0-9]{4}$"},"capability":{"type":"string","maxLength":250},"revision":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"input":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}}}} |
      | run        | string       | The run this would be, by its id.                                                                                            | {"type":"string","pattern":"^(run\|live)-[0-9]{4}$"}                                                                                                                                                                                                                                                                                                                 |
      | simulated  | boolean      | Whether nothing is actually run. True in this design, where the product's own admission is POST /runs.                        | {"type":"boolean"}                                                                                                                                                                                                                                                                                                                                                   |
    When the engineer approves one live run
    Then it ends at one of its outcomes in run-admission-reading.v1
      | outcome    | classification | what it means                                                                                                      | decided by                   |
      | ADMITTED   | success        | The run is admitted, once, for exactly that revision and that input, under the capability's own authority.          | made.status is "ADMITTED"    |
      | UNAPPROVED | failure        | Nobody approved this run. Nothing is admitted and the receipt names no run.                                         | made.status is "UNAPPROVED"  |
      | ELSEWHERE  | failure        | The approval was for another revision or another input. Nothing is admitted.                                        | made.status is "ELSEWHERE"   |
      | ALREADY    | failure        | This revision and input were already admitted. One approval admits no second run.                                   | made.status is "ALREADY"     |
      | NOT_LIVE   | failure        | The case runs on its recorded answers, so nothing live is admitted.                                                 | made.status is "NOT_LIVE"    |
    And it calls its providers
      | step  | provider                             | kind   | takes                              | spec                                 | what it is asked for                                                                         |
      | asked | sda-authority-transformation-port.v1 | module | admit-capability-run-request.v1    | sda-authority-transformation-port.v1 | Say whether this run was approved, and whether it is the run that was approved.               |
      | held  | sda-authority-transformation-port.v1 | module | admit-capability-run-request.v1    | sda-authority-transformation-port.v1 | Say whether this revision and input were already admitted, and name the run that took them.   |
      | made  | sda-authority-transformation-port.v1 | module | admit-capability-run-request.v1    | sda-authority-transformation-port.v1 | Say whether the run is admitted, and why it isn't in one sentence.                            |
      | ended | sda-authority-transformation-port.v1 | module | admit-capability-run-request.v1    | sda-authority-transformation-port.v1 | Write the receipt: the run, the capability, the revision, the input and the authority.        |

  @scenario:admit-live @providers:sda-authority-transformation-port.v1
  Scenario: Admit the run the engineer approved
    Given the engineer approved one case of one revision, on the input they saw
    When the engineer approves one live run
    Then the run is admitted, under the authority the capability itself declares
    And the receipt names the run, the revision, the input and that authority

    Examples: the fixtures that prove it
      | fixture                |
      | The approved live run  |

  @scenario:request-live @providers:sda-authority-transformation-port.v1
  Scenario: Nothing is admitted before the engineer approves it
    Given the engineer has asked about a case and approved nothing
    When the engineer approves one live run
    Then nothing is admitted, the receipt names no run, and it says nobody approved it

    Examples: the fixtures that prove it
      | fixture                      |
      | Asked about, not approved    |

  @scenario:admit-once @providers:sda-authority-transformation-port.v1
  Scenario: One approval admits one run
    Given that revision was already run live on that input
    When the engineer approves one live run
    Then no second run is admitted, and the receipt says that one was already

    Examples: the fixtures that prove it
      | fixture                    |
      | Approved again, unchanged  |

  @scenario:another-revision @providers:sda-authority-transformation-port.v1
  Scenario: The revision moved after it was approved
    Given the project was built again after the engineer approved the run
    When the engineer approves one live run
    Then nothing is admitted, because the approval was for the revision they saw

    Examples: the fixtures that prove it
      | fixture                    |
      | Built again after approval |

  @scenario:another-input @providers:sda-authority-transformation-port.v1
  Scenario: The input changed after it was approved
    Given the case's input was edited after the engineer approved the run
    When the engineer approves one live run
    Then nothing is admitted, because the approval was for the input they saw

    Examples: the fixtures that prove it
      | fixture                     |
      | Input edited after approval |

  @scenario:recorded-answers @providers:sda-authority-transformation-port.v1
  Scenario: A case on its recorded answers admits nothing
    Given a case the engineer runs on its recorded answers
    When the engineer approves one live run
    Then nothing live is admitted, and the receipt says the case runs on what was recorded

    Examples: the fixtures that prove it
      | fixture                |
      | On recorded answers    |

    #@rule asked.has = equals(type(approved),"object")
    #@rule asked.same = if(has,and(equals(approved.revision,revision),and(equals(approved.input,input),equals(approved.fixture,fixture))),false)
    #@rule asked = {has:has,same:same,live:equals(mode,"LIVE")}
    #@rule held.again = filter(admitted,a,and(equals(a.capability,capability),and(equals(a.revision,revision),equals(a.input,input))))
    #@rule held = {count:length(again),first:join(map(slice(again,0,1),a,a.run))}
    #@rule made.status = if(equals(asked.live,false),"NOT_LIVE",if(equals(asked.has,false),"UNAPPROVED",if(equals(asked.same,false),"ELSEWHERE",if(greater-than(held.count,0),"ALREADY","ADMITTED"))))
    #@rule made = {status:status,says:if(equals(status,"ADMITTED"),"",if(equals(status,"NOT_LIVE"),"This case runs on the answers recorded with it, so no live run is admitted.",if(equals(status,"UNAPPROVED"),"Nobody approved this run, so nothing is admitted.",if(equals(status,"ELSEWHERE"),"The approval was for another revision or another input, so nothing is admitted.",concat("This revision and input were already admitted as ",concat(held.first,", and one approval admits no second run."))))))}
    #@rule ended = {contractId:"run-admission-reading.v1",status:made.status,run:if(equals(made.status,"ADMITTED"),run,null),capability:capability,revision:revision,input:input,scope:scope,simulated:if(equals(made.status,"ADMITTED"),simulated,false),says:made.says}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","run","capability","revision","input","scope","simulated","says"],"properties":{"contractId":{"const":"run-admission-reading.v1"},"status":{"enum":["ADMITTED","UNAPPROVED","ELSEWHERE","ALREADY","NOT_LIVE"]},"run":{"type":["string","null"],"pattern":"^(run|live)-[0-9]{4}$","description":"The run admitted. Nothing where none was."},"capability":{"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250,"description":"The capability, by its identity."},"revision":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$","description":"The exact revision, by digest."},"input":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$","description":"The input, by digest."},"scope":{"type":"string","pattern":"^[a-z][a-z-]*:[a-z][a-z-]*$","description":"The authority the run goes under, as the capability declares it."},"simulated":{"type":"boolean","description":"Whether nothing was actually run. False where nothing was admitted at all."},"says":{"type":"string","maxLength":300,"description":"Why nothing was admitted, in one sentence. Nothing where the run was admitted."}}}
    #@case {"label":"The approved live run","given":{"project":"checkout","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","fixture":"One shirt","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","mode":"LIVE","approved":{"fixture":"One shirt","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f"},"scope":"orders:place","admitted":[],"run":"live-0004","simulated":true},"outcome":"ADMITTED","check":{"status":"ADMITTED","run":"live-0004","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","scope":"orders:place","simulated":true,"says":""}}
    #@case {"label":"Asked about, not approved","given":{"project":"checkout","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","fixture":"One shirt","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","mode":"LIVE","approved":null,"scope":"orders:place","admitted":[],"run":"live-0004","simulated":true},"outcome":"UNAPPROVED","check":{"status":"UNAPPROVED","run":null,"capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","scope":"orders:place","simulated":false,"says":"Nobody approved this run, so nothing is admitted."}}
    #@case {"label":"Approved again, unchanged","given":{"project":"checkout","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","fixture":"One shirt","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","mode":"LIVE","approved":{"fixture":"One shirt","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f"},"scope":"orders:place","admitted":[{"run":"live-0004","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f"}],"run":"live-0005","simulated":true},"outcome":"ALREADY","check":{"status":"ALREADY","run":null,"capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","scope":"orders:place","simulated":false,"says":"This revision and input were already admitted as live-0004, and one approval admits no second run."}}
    #@case {"label":"Built again after approval","given":{"project":"checkout","capability":"shop/place-order","revision":"sha256:9f1d0d4e4cf3a4a8c3a0a33e4f6b2f0d5ad5b4d2b5ee9b7dcb3f1a44a1a0c2e7","fixture":"One shirt","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","mode":"LIVE","approved":{"fixture":"One shirt","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f"},"scope":"orders:place","admitted":[],"run":"live-0004","simulated":true},"outcome":"ELSEWHERE","check":{"status":"ELSEWHERE","run":null,"capability":"shop/place-order","revision":"sha256:9f1d0d4e4cf3a4a8c3a0a33e4f6b2f0d5ad5b4d2b5ee9b7dcb3f1a44a1a0c2e7","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","scope":"orders:place","simulated":false,"says":"The approval was for another revision or another input, so nothing is admitted."}}
    #@case {"label":"Input edited after approval","given":{"project":"checkout","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","fixture":"One shirt","input":"sha256:3c6b1f0f4a37ce2b8f4a6e6f3c6b7a1f2d0e9c8b7a6f5e4d3c2b1a09f8e7d6c5","mode":"LIVE","approved":{"fixture":"One shirt","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f"},"scope":"orders:place","admitted":[],"run":"live-0004","simulated":true},"outcome":"ELSEWHERE","check":{"status":"ELSEWHERE","run":null,"capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:3c6b1f0f4a37ce2b8f4a6e6f3c6b7a1f2d0e9c8b7a6f5e4d3c2b1a09f8e7d6c5","scope":"orders:place","simulated":false,"says":"The approval was for another revision or another input, so nothing is admitted."}}
    #@case {"label":"On recorded answers","given":{"project":"checkout","capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","fixture":"Pens past the limit","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","mode":"FIXTURE","approved":null,"scope":"orders:place","admitted":[],"run":"run-0003","simulated":true},"outcome":"NOT_LIVE","check":{"status":"NOT_LIVE","run":null,"capability":"shop/place-order","revision":"sha256:02798f2bc2cb360e0873e2666242570ab588c4c94629413c36b693802ff0be1d","input":"sha256:fc7f2fee411f492a7f8a61c0bc8b5e37a0aea35a01ffefb2c6f566b0fcaea65f","scope":"orders:place","simulated":false,"says":"This case runs on the answers recorded with it, so no live run is admitted."}}
