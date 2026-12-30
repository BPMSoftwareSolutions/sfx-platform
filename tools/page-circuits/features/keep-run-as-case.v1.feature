@capability:keep-run-as-case.v1
Feature: Keep a run as a case of its feature
  As an engineer
  I want a run I have just seen kept as a case
  So that every later change to the circuit is held to what really happened.

  A case is a run's own input, what each provider answered, and the outcome it reached. Nobody types any of them. The run is played again on the kernel before it is kept, and the scenario it proves names it.

  Background:
    Given the input case-request.v1
      | field    | type   | what it is                                         | schema                                                                                                                                                                                                                                                                                                                                                                                |
      | feature  | string | The feature the run belongs to, by its capability. | {"type":"string","pattern":"^[a-z0-9-]+[.]v[0-9]+$","maxLength":120}                                                                                                                                                                                                                                                                                                                  |
      | scenario | string | The scenario the run proves.                       | {"type":"string","pattern":"^[a-z0-9-]+$","maxLength":120}                                                                                                                                                                                                                                                                                                                            |
      | label    | string | What the case is called.                           | {"type":"string","minLength":1,"maxLength":160}                                                                                                                                                                                                                                                                                                                                       |
      | ran      | object | The run as the kernel recorded it.                 | {"type":"object","additionalProperties":false,"required":["given","answers","outcome","result"],"properties":{"given":{"type":"object"},"answers":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["step","answer"],"properties":{"step":{"type":"string"},"answer":{}}}},"outcome":{"type":["string","null"]},"result":{"type":["object","null"]}}} |
    When the engineer keeps a run as a case
    Then it ends at one of its outcomes in kept-case.v1
      | outcome  | classification | what it means                                         | decided by                 |
      | KEPT     | success        | The feature holds the case and its scenario names it. | ended.status is "KEPT"     |
      | NOT_KEPT | failure        | Nothing changed, and the engineer sees why.           | ended.status is "NOT_KEPT" |
    And it calls its providers
      | step   | provider                             | kind     | takes                         | spec                                 | what it is asked for                                                             |
      | open   | files                                | module   | asks, feature                 | files                                | Read the feature's scenarios, steps, outcomes and the cases it holds.            |
      | row    | sda-authority-transformation-port.v1 | module   | case-request.v1               | sda-authority-transformation-port.v1 | Decide whether the run can be a case, and write the case from it.                |
      | replay | run-scenario-circuit                 | platform | feature, case                 | run-scenario-circuit                 | Only when row.starts is "YES", play the case on the kernel.                      |
      | agreed | sda-authority-transformation-port.v1 | module   | case-request.v1               | sda-authority-transformation-port.v1 | Decide whether it ended as the run did.                                          |
      | keep   | files                                | module   | asks, feature, scenario, case | files                                | Only when agreed.starts is "YES", write the case and name it under its scenario. |
      | ended  | sda-authority-transformation-port.v1 | module   | case-request.v1               | sda-authority-transformation-port.v1 | Say what was kept, or why nothing was.                                           |

  @scenario:keep-run @providers:files,run-scenario-circuit
  Scenario: Keep the run I have just seen
    Given a run ended at one of the feature's outcomes
    When the engineer names the scenario it proves and keeps it
    Then the feature holds a case with the run's input, answers and outcome
    And the scenario names the case

    Examples: the fixtures that prove it
      | fixture                  |
      | A run of the map is kept |

  @scenario:kept-already @providers:files
  Scenario: Keep each run once
    Given the feature already holds a case with the same input and answers, or the same name
    When the engineer keeps the run
    Then nothing changes and the case it matches is named

    Examples: the fixtures that prove it
      | fixture                         |
      | The same run under another name |

  @scenario:no-outcome @providers:files
  Scenario: Leave out a run that reached no outcome
    Given the run stopped before one of the feature's outcomes
    When the engineer keeps it
    Then nothing changes and the reason is shown

    Examples: the fixtures that prove it
      | fixture              |
      | A run that broke off |

  @scenario:wrong-scenario @providers:files
  Scenario: Name a scenario or feature that isn't there
    Given the feature or the scenario named doesn't exist
    When the engineer keeps the run
    Then nothing changes and the missing name is shown

    Examples: the fixtures that prove it
      | fixture                     |
      | A scenario that isn’t there |

  @scenario:holds-secret @providers:files
  Scenario: Keep no credential in a case
    Given a value in the run is held under a credential's name
    When the engineer keeps the run
    Then nothing changes and the name is shown without its value

  @scenario:ends-otherwise @providers:files,run-scenario-circuit
  Scenario: Leave out a run the circuit no longer repeats
    Given the circuit has changed since the run
    When the engineer keeps the run
    Then playing it again ends otherwise
    And nothing changes and both outcomes are shown

    Examples: the fixtures that prove it
      | fixture                             |
      | A run from before the words changed |

    #@const open.asks = "cases"
    #@map open.feature = feature
    #@rule row.case = {label:label,given:ran.given,answers:object-from-entries(map(ran.answers,a,{key:a.step,value:a.answer})),outcome:ran.outcome,check:object-from-entries(filter(object-entries(if(equals(type(ran.result),"object"),ran.result,{})),e,and(equals(equals(e.key,"contractId"),false),equals(includes(["object","array"],type(e.value)),false))))}
    #@rule row.same = concat("sha256:",sha256(json-canonical({given:case.given,answers:case.answers})))
    #@rule row.held = find(open.cases,c,or(equals(c.label,label),equals(c.digest,same)))
    #@rule row.secret = find(["password","secret","token","apiKey","api_key","authorization","cookie","connectionString"],k,includes(lower-case(json-stringify(ran)),concat("\"",lower-case(k),"\":")))
    #@rule row.stray = find(ran.answers,a,equals(some(open.asks,s,equals(s,a.step)),false))
    #@rule row.says = if(equals(open.known,false),concat("No feature is called ",feature,"."),if(equals(some(open.scenarios,s,equals(s,scenario)),false),concat(feature," has no scenario ",scenario,"."),if(equals(some(open.outcomes,o,equals(o,ran.outcome)),false),"The run reached none of the feature’s outcomes, so it proves nothing.",if(equals(type(stray),"object"),concat("The feature has no step ",stray.step," that a provider answers."),if(equals(type(secret),"string"),concat("The run holds a value named ",secret,". A case never holds a credential."),if(equals(type(held),"object"),concat("The feature already holds this run as “",held.label,"”."),null))))))
    #@rule row = {says:says,starts:if(equals(type(says),"null"),"YES","NO"),case:case}
    #@map replay.feature = feature
    #@map replay.case = row.case
    #@rule agreed.off = if(equals(row.starts,"YES"),find(object-entries(row.case.check),e,equals(structural-equals(lookup(replay.result,e.key),e.value),false)),null)
    #@rule agreed.says = if(equals(row.starts,"NO"),row.says,if(equals(equals(replay.outcome,ran.outcome),false),concat("Played again it ends at ",if(equals(type(replay.outcome),"string"),replay.outcome,"no outcome"),", and the run ended at ",ran.outcome,"."),if(equals(type(off),"object"),concat("Played again, “",off.key,"” comes out different."),null)))
    #@rule agreed = {says:says,starts:if(equals(type(says),"null"),"YES","NO")}
    #@const keep.asks = "write-case"
    #@map keep.feature = feature
    #@map keep.scenario = scenario
    #@map keep.case = row.case
    #@rule ended = {contractId:"kept-case.v1",status:if(equals(agreed.starts,"YES"),"KEPT","NOT_KEPT"),feature:feature,scenario:scenario,label:label,says:agreed.says,cases:if(equals(agreed.starts,"YES"),keep.cases,null),unproven:if(equals(agreed.starts,"YES"),keep.unproven,null)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","feature","scenario","label","says","cases","unproven"],"properties":{"contractId":{"const":"kept-case.v1"},"status":{"type":"string","enum":["KEPT","NOT_KEPT"]},"feature":{"type":"string"},"scenario":{"type":"string"},"label":{"type":"string"},"says":{"type":["string","null"]},"cases":{"type":["integer","null"]},"unproven":{"type":["integer","null"]}}}
    #@case {"label":"A run of the map is kept","given":{"feature":"map-feature-code.v1","scenario":"not-on-page","label":"A feature the page has no code for","ran":{"given":{"feature":"map-feature-code.v1"},"answers":[{"step":"open","answer":{"scenarios":[],"functions":[],"values":[],"ranges":[],"others":[]}}],"outcome":"UNMAPPED","result":{"contractId":"feature-code.v1","status":"UNMAPPED","feature":"map-feature-code.v1","says":"The page has no code for map-feature-code.v1.","alone":[],"shared":[],"asks":[],"values":[],"unproven":[],"unserved":[]}}},"answers":{"open":{"known":true,"scenarios":["serves-alone","shared-code","asks-outside","unproven","not-on-page"],"outcomes":["MAPPED","UNMAPPED"],"asks":["open"],"cases":[]},"replay":{"outcome":"UNMAPPED","result":{"contractId":"feature-code.v1","status":"UNMAPPED","feature":"map-feature-code.v1","says":"The page has no code for map-feature-code.v1.","alone":[],"shared":[],"asks":[],"values":[],"unproven":[],"unserved":[]}},"keep":{"cases":1,"unproven":4}},"outcome":"KEPT","check":{"cases":1,"feature":"map-feature-code.v1","label":"A feature the page has no code for","says":null,"scenario":"not-on-page","status":"KEPT","unproven":4}}
    #@case {"label":"The same run under another name","given":{"feature":"map-feature-code.v1","scenario":"not-on-page","label":"The same feature again","ran":{"given":{"feature":"map-feature-code.v1"},"answers":[{"step":"open","answer":{"scenarios":[],"functions":[],"values":[],"ranges":[],"others":[]}}],"outcome":"UNMAPPED","result":{"contractId":"feature-code.v1","status":"UNMAPPED","feature":"map-feature-code.v1","says":"The page has no code for map-feature-code.v1.","alone":[],"shared":[],"asks":[],"values":[],"unproven":[],"unserved":[]}}},"answers":{"open":{"known":true,"scenarios":["serves-alone","shared-code","asks-outside","unproven","not-on-page"],"outcomes":["MAPPED","UNMAPPED"],"asks":["open"],"cases":[{"label":"A feature the page has no code for","digest":"sha256:9f5de8ade533297e5462bf1b55b4885f93574615cd3299ce06523aec5a78ae94"}]},"replay":null,"keep":null},"outcome":"NOT_KEPT","check":{"cases":null,"feature":"map-feature-code.v1","label":"The same feature again","says":"The feature already holds this run as “A feature the page has no code for”.","scenario":"not-on-page","status":"NOT_KEPT","unproven":null}}
    #@case {"label":"A run that broke off","given":{"feature":"keep-run-as-case.v1","scenario":"keep-run","label":"A run that broke off","ran":{"given":{"feature":"map-feature-code.v1","scenario":"serves-alone","label":"x","ran":{"given":{},"outcome":"MAPPED","result":null}},"answers":[{"step":"open","answer":{"known":true,"scenarios":["serves-alone","shared-code","asks-outside","unproven","not-on-page"],"outcomes":["MAPPED","UNMAPPED"],"asks":["open"],"cases":[]}}],"outcome":null,"result":null}},"answers":{"open":{"known":true,"scenarios":["keep-run","kept-already","no-outcome","wrong-scenario","holds-secret","ends-otherwise"],"outcomes":["KEPT","NOT_KEPT"],"asks":["open","replay","keep"],"cases":[]},"replay":null,"keep":null},"outcome":"NOT_KEPT","check":{"cases":null,"feature":"keep-run-as-case.v1","label":"A run that broke off","says":"The run reached none of the feature’s outcomes, so it proves nothing.","scenario":"keep-run","status":"NOT_KEPT","unproven":null}}
    #@case {"label":"A scenario that isn’t there","given":{"feature":"map-feature-code.v1","scenario":"no-such-scenario","label":"A scenario that isn’t there","ran":{"given":{"feature":"map-feature-code.v1"},"answers":[{"step":"open","answer":{"scenarios":[],"functions":[],"values":[],"ranges":[],"others":[]}}],"outcome":"UNMAPPED","result":{"contractId":"feature-code.v1","status":"UNMAPPED","feature":"map-feature-code.v1","says":"The page has no code for map-feature-code.v1.","alone":[],"shared":[],"asks":[],"values":[],"unproven":[],"unserved":[]}}},"answers":{"open":{"known":true,"scenarios":["serves-alone","shared-code","asks-outside","unproven","not-on-page"],"outcomes":["MAPPED","UNMAPPED"],"asks":["open"],"cases":[{"label":"A feature the page has no code for","digest":"sha256:9f5de8ade533297e5462bf1b55b4885f93574615cd3299ce06523aec5a78ae94"}]},"replay":null,"keep":null},"outcome":"NOT_KEPT","check":{"cases":null,"feature":"map-feature-code.v1","label":"A scenario that isn’t there","says":"map-feature-code.v1 has no scenario no-such-scenario.","scenario":"no-such-scenario","status":"NOT_KEPT","unproven":null}}
    #@case {"label":"A run from before the words changed","given":{"feature":"map-feature-code.v1","scenario":"not-on-page","label":"Nothing named","ran":{"given":{"feature":null},"answers":[{"step":"open","answer":{"scenarios":[],"functions":[],"values":[],"ranges":[],"others":[]}}],"outcome":"UNMAPPED","result":{"contractId":"feature-code.v1","status":"UNMAPPED","feature":null,"says":"No line of the page serves .","alone":[],"shared":[],"asks":[],"values":[],"unproven":[],"unserved":[]}}},"answers":{"open":{"known":true,"scenarios":["serves-alone","shared-code","asks-outside","unproven","not-on-page"],"outcomes":["MAPPED","UNMAPPED"],"asks":["open"],"cases":[{"label":"A feature the page has no code for","digest":"sha256:9f5de8ade533297e5462bf1b55b4885f93574615cd3299ce06523aec5a78ae94"},{"label":"What Execute has to itself","digest":"sha256:939d37f8898136270a78e8c0f75ba0c3369d5aa6e19b2a1fb646272341ba84b6"},{"label":"The page's address is read by code others use","digest":"sha256:b882453fd39be78eb1af481747219e796396b5597c9ce41ec9fcbdcfa7fc8988"},{"label":"What Edit asks for","digest":"sha256:61bef4d48a9c1d29c6d7e80db7c156ca34cd25d93800f326733f30a28611a19a"},{"label":"What Arrange still has to prove","digest":"sha256:49d57c4cd9ccdaf3ee3afb052a97a60fbd3a3951b3d8bfd09f241145b13491bb"}]},"replay":{"outcome":"UNMAPPED","result":{"contractId":"feature-code.v1","status":"UNMAPPED","feature":null,"says":"The page has no code for .","alone":[],"shared":[],"asks":[],"values":[],"unproven":[],"unserved":[]}},"keep":null},"outcome":"NOT_KEPT","check":{"cases":null,"feature":"map-feature-code.v1","label":"Nothing named","says":"Played again, “says” comes out different.","scenario":"not-on-page","status":"NOT_KEPT","unproven":null}}
