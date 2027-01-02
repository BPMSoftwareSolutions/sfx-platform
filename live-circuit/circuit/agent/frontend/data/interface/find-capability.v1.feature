@capability:find-capability.v1
Feature: Find a capability by what I need
  As an engineer
  I want to type what I need and see every capability that does it
  So that I call the one that exists instead of writing it again.

  Four sources are read together: this project, my other projects, the API catalogue and the estate. Each answer comes from a published read, so searching starts no run.
  A source that can’t be read is named. Nothing is said of a capability that no read says.
    # Stands in: The capability finder of a project in my own language, in Project code.
    # Boundary: It reads and lists. It never starts a run, and it never chooses for the engineer.
    # ide-js: Code workspace. Never search for words its request refuses.
    # feature-reader: Feature reader, answers project-circuits.v1. Never say what a feature doesn’t.
    # read-agent-project: Saved project, answers other-project-circuits.v1. Never write to a project; leave out one that couldn’t be read without naming it.
    # host-catalog-index: API catalogue, answers listed-capabilities.v1. Never start what it lists.
    # search-catalogue: Estate search, answers estate-matches.v1. Never answer a run.
    # estate-circuits: Estate reads, answers read-capabilities.v1. Never guess a contract the estate didn’t answer.

  Background:
    Given the input find-capability-request.v1
      | field   | type   | what it is                                                                       | schema                                                                                                                                                                                                                                                  |
      | words   | string | What I typed, in plain words.                                                    | {"type":"string","minLength":1,"maxLength":200}                                                                                                                                                                                                         |
      | project | string | The project I am in.                                                             | {"type":"string","pattern":"^[A-Za-z0-9-]{1,120}$"}                                                                                                                                                                                                     |
      | files   | array  | The features it holds, each at its digest.                                       | {"type":"array","items":{"type":"object","additionalProperties":false,"required":["path","digest"],"properties":{"path":{"type":"string","minLength":1,"maxLength":400},"digest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}}},"maxItems":2000} |
      | others  | array  | My other projects, without the archived ones, the latest change first.           | {"type":"array","items":{"type":"object","additionalProperties":false,"required":["id","name"],"properties":{"id":{"type":"string","minLength":1,"maxLength":120},"name":{"type":"string","maxLength":200}}},"maxItems":2000}                           |
      | opened  | array  | The matches I opened, whose contracts are read whatever their place in the list. | {"type":"array","items":{"type":"string","minLength":1,"maxLength":250},"maxItems":25}                                                                                                                                                                  |
    When I type what I need, or open a match
    Then it ends at one of its outcomes in found-capabilities.v1
      | outcome   | classification | what it means                                                        | decided by                  |
      | FOUND     | success        | Every source was read, and I see each match.                         | ended.status is "FOUND"     |
      | PARTLY    | success        | I see the matches, and which source couldn’t be read.                | ended.status is "PARTLY"    |
      | NONE      | success        | Every source was read, and none holds my words.                      | ended.status is "NONE"      |
      | NOT_READ  | failure        | Nothing was found where I could look, and a source couldn’t be read. | ended.status is "NOT_READ"  |
      | NOT_ASKED | failure        | What I typed can’t be searched for. I see why.                       | ended.status is "NOT_ASKED" |
    And it calls its providers
      | step   | provider                             | kind       | takes                      | spec                                 | what it is asked for                                                                                        |
      | form   | ide-js                               | module     | asked                      | ide-js                               | Check the request against its contract.                                                                     |
      | plan   | sda-authority-transformation-port.v1 | module     | find-capability-request.v1 | sda-authority-transformation-port.v1 | Say whether there is a word to search for, which words count, and which other projects are named with them. |
      | here   | feature-reader                       | module     | files                      | feature-reader                       | Only when plan.goes is "YES", read each feature of this project into its parts.                             |
      | mine   | read-agent-project                   | capability | projects                   | read-agent-project                   | Only when plan.reads is "YES", read each feature of those projects into its parts.                          |
      | listed | host-catalog-index                   | platform   | words                      | /workspace/host-catalog/index        | Only when plan.goes is "YES", list the capabilities the catalogue publishes. Reading starts none of them.   |
      | found  | search-catalogue                     | platform   | text                       | /workspace/catalogue/search          | Only when plan.goes is "YES", find the capabilities of the estate that hold the words.                      |
      | picks  | sda-authority-transformation-port.v1 | module     | find-capability-request.v1 | sda-authority-transformation-port.v1 | Put the matches in order, once each, and choose whose contracts are read.                                   |
      | read   | estate-circuits                      | platform   | capabilities               | /workspace/circuits                  | Only when picks.asks is "YES", read what each takes, how it ends and what it calls.                         |
      | ended  | sda-authority-transformation-port.v1 | module     | find-capability-request.v1 | sda-authority-transformation-port.v1 | List each match with its contract, and name what couldn’t be read.                                          |

  @scenario:find-estate @providers:ide-js,feature-reader,host-catalog-index,search-catalogue,estate-circuits
  Scenario: Find one the estate holds
    Given a capability of the estate has my words in its name or in what it’s for
    When I type what I need
    Then I see it with what it’s for, what it takes and how it ends
    And its revision is the one its contract was read at
    And no run starts

  @scenario:find-catalogue @providers:ide-js,feature-reader,host-catalog-index,search-catalogue,estate-circuits
  Scenario: Find one the API catalogue publishes
    Given the API catalogue publishes a capability with my words in its name
    When I type what I need
    Then it is listed as the catalogue’s, once

  @scenario:find-here @providers:ide-js,feature-reader,host-catalog-index,search-catalogue
  Scenario: Find one this project holds
    Given a circuit in this project has my words in its feature
    When I type what I need
    Then it is listed as this project’s own
    And it says it isn’t in the estate yet

    Examples: the fixtures that prove it
      | fixture                                    |
      | Signed out, and a circuit of mine has them |

  @scenario:find-in-projects @providers:ide-js,feature-reader,host-catalog-index,search-catalogue,read-agent-project
  Scenario: Find one in another project of mine
    Given another project of mine is named with my words
    When I type what I need
    Then each of its circuits that has them is listed with the project’s name

  @scenario:tell-apart @providers:ide-js,feature-reader,host-catalog-index,search-catalogue,estate-circuits
  Scenario: Tell two with one name apart
    Given this project and the estate each hold one with the same name
    When I type its name
    Then each is listed with where it stands and its own revision
    And the one I can call comes first

  @scenario:open-match @providers:ide-js,feature-reader,host-catalog-index,search-catalogue,estate-circuits
  Scenario: Open a match further down
    Given there are more matches than contracts read at once
    When I open one further down
    Then its contract is read and shown

  @scenario:contract-unread @providers:ide-js,feature-reader,host-catalog-index,search-catalogue,estate-circuits
  Scenario: See that a contract can’t be read
    Given the estate doesn’t answer for the contract of a match
    When I type what I need
    Then the match is listed and says why
    And I can’t choose it until its contract is read

  @scenario:source-unread @providers:ide-js,feature-reader,host-catalog-index,search-catalogue
  Scenario: See which source couldn’t be read
    Given one of the sources doesn’t answer
    When I type what I need
    Then what the others hold is listed
    And the one that didn’t answer is named, with why

    Examples: the fixtures that prove it
      | fixture                                    |
      | Signed out, and a circuit of mine has them |

  @scenario:nothing-read @providers:ide-js,feature-reader,host-catalog-index,search-catalogue
  Scenario: See that the answer isn’t whole
    Given a source doesn’t answer and the others hold nothing for my words
    When I type what I need
    Then I don’t read that there is none
    And the source that didn’t answer is named, with why

    Examples: the fixtures that prove it
      | fixture                                  |
      | Signed out, and nothing of mine has them |

  @scenario:none-found @providers:ide-js,feature-reader,host-catalog-index,search-catalogue
  Scenario: Hear that there is none
    Given every source answers and none holds my words
    When I type what I need
    Then I see that nothing was found, and what I typed stays

  @scenario:not-asked @providers:ide-js
  Scenario: Type something that can’t be searched for
    Given what I typed holds fewer than two letters or numbers
    When it is searched for
    Then nothing is read, and I see why

    Examples: the fixtures that prove it
      | fixture              |
      | Marks without a word |

    #@map form.asked = {contractId:"find-capability-request.v1",words:words,project:project,files:files,others:others,opened:opened}
    #@rule plan.said = map(matches-all(lower-case(words),"[a-z0-9]+"),m,m.match)
    #@rule plan.main = filter(said,s,equals(includes(["a","an","and","for","of","the","to"],s),false))
    #@rule plan.asks = unique(if(greater-than(length(main),0),main,said))
    #@rule plan.known = map(others,p,merge(p,{hay:join(map(matches-all(lower-case(concat(p.name)),"[a-z0-9]+"),t,concat(" ",t.match)))}))
    #@rule plan.named = slice(filter(known,p,greater-than(add(length(filter(asks,w,includes(p.hay,concat(" ",w)))),length(filter(asks,w,includes(p.hay,concat(" ",w))))),length(asks))),0,8)
    #@rule plan.goes = and(equals(form.holds,true),matches(lower-case(words),"[a-z0-9].*[a-z0-9]"))
    #@rule plan = {goes:if(goes,"YES","NO"),asks:asks,exact:join(map(said,s,concat("-",s))),reads:if(and(goes,greater-than(length(named),0)),"YES","NO"),projects:map(named,p,{id:p.id,name:p.name})}
    #@map here.files = map(files,f,f.path)
    #@map mine.projects = plan.projects
    #@map listed.words = plan.asks
    #@map found.text = trim(words)
    #@rule picks.served = if(equals(type(listed.listed),"array"),listed.listed,[])
    #@rule picks.held = map(if(equals(type(found.matches),"array"),found.matches,[]),m,{id:m.id,namespace:m.namespace})
    #@rule picks.more = map(served,i,{id:i,hay:join(map(matches-all(lower-case(concat(i)),"[a-z0-9]+"),t,concat(" ",t.match)))})
    #@rule picks.named = map(filter(more,c,and(greater-than(add(length(filter(plan.asks,w,includes(c.hay,concat(" ",w)))),length(filter(plan.asks,w,includes(c.hay,concat(" ",w))))),length(plan.asks)),equals(some(held,h,and(equals(h.id,c.id),equals(h.namespace,"sidefx:capabilities"))),false))),c,{id:c.id,namespace:"sidefx:capabilities"})
    #@rule picks.all = flat-map([held,named],l,l)
    #@rule picks.ranked = flat-map([filter(all,c,equals(concat("-",c.id),plan.exact)),filter(all,c,equals(equals(concat("-",c.id),plan.exact),false))],l,l)
    #@rule picks.rows = map(slice(ranked,0,25),c,{identity:concat(c.namespace,"/",c.id),id:c.id,namespace:c.namespace,source:if(and(equals(c.namespace,"sidefx:capabilities"),includes(served,c.id)),"catalogue","estate")})
    #@rule picks.reads = flat-map([slice(rows,0,5),filter(slice(rows,5,25),c,includes(opened,c.identity))],l,l)
    #@rule picks = {asks:if(greater-than(length(reads),0),"YES","NO"),capabilities:map(reads,c,{identity:c.identity,id:c.id,namespace:c.namespace}),rows:rows,more:or(greater-than(length(all),25),equals(found.more,true))}
    #@map read.capabilities = picks.capabilities
    #@rule ended.parts = map(if(equals(type(read.circuits),"array"),read.circuits,[]),c,c)
    #@rule ended.kept = flat-map([map(if(equals(type(here.circuits),"array"),here.circuits,[]),c,{source:"local",from:null,part:c}),map(if(equals(type(mine.circuits),"array"),mine.circuits,[]),c,{source:"projects",from:{id:c.project,name:c.name},part:c})],l,l)
    #@rule ended.named = map(kept,x,merge(x,{hay:concat(join(map(matches-all(lower-case(concat(x.part.id," ",x.part.title," ",x.part.purpose)),"[a-z0-9]+"),t,concat(" ",t.match))),if(equals(type(x.from),"object"),join(map(matches-all(lower-case(concat(x.from.name)),"[a-z0-9]+"),t,concat(" ",t.match))),""))}))
    #@rule ended.own = map(filter(named,x,greater-than(add(length(filter(plan.asks,w,includes(x.hay,concat(" ",w)))),length(filter(plan.asks,w,includes(x.hay,concat(" ",w))))),length(plan.asks))),x,{id:x.part.id,identity:concat("unpublished/",x.part.id),source:x.source,from:x.from,published:false,part:x.part})
    #@rule ended.estate = map(picks.rows,r,{id:r.id,identity:r.identity,source:r.source,from:null,published:true,part:find(parts,c,equals(c.identity,r.identity))})
    #@rule ended.both = flat-map([estate,own],l,l)
    #@rule ended.ranked = flat-map([filter(both,x,equals(concat("-",x.id),plan.exact)),filter(both,x,equals(equals(concat("-",x.id),plan.exact),false))],l,l)
    #@rule ended.seen = map(ranked,x,merge(x,{told:equals(type(x.part),"object"),whole:equals(type(x.part.input),"object")}))
    #@rule ended.ends = map(seen,x,merge(x,{says:if(x.whole,find(x.part.answer,a,and(equals(type(a.values),"array"),greater-than(length(x.part.ends),0),every(x.part.ends,e,and(includes(if(equals(type(a.values),"array"),a.values,[]),e.id),matches(e.id,"[A-Z][A-Z0-9_]*"))))),null)}))
    #@rule ended.entries = map(ends,x,{key:if(x.published,x.identity,concat(x.identity,"@",slice(x.part.digest,7,17))),identity:x.identity,version:null,revision:if(x.told,x.part.digest,null),source:x.source,from:x.from,title:if(x.told,x.part.title,null),purpose:if(x.told,if(equals(type(x.part.purpose),"string"),join(map(matches-all(concat(x.part.purpose),"^[^.]+[.]?"),m,m.match)),null),null),published:x.published,calls:if(x.told,x.part.calls,null),contract:if(x.whole,{identity:x.identity,version:null,revision:x.part.digest,purpose:concat(x.part.title,"."),published:x.published,access:{scope:null,held:null},input:x.part.input,outcomes:if(equals(type(x.says),"object"),map(x.part.ends,e,{id:e.id,classification:e.classification}),[{id:"COMPLETED",classification:"success"}]),answer:if(equals(type(x.says),"object"),{says:x.says.name,fields:map(filter(x.part.answer,a,and(equals(equals(a.name,x.says.name),false),equals(equals(a.name,"contractId"),false))),a,{name:a.name,type:a.type,items:a.items,required:a.required})},{says:null,fields:[]})},null),code:if(x.told,x.part.code,null)})
    #@rule ended.sources = [{source:"local",name:null,code:here.code},{source:"projects",name:null,code:mine.code},{source:"catalogue",name:null,code:listed.code},{source:"estate",name:null,code:found.code}]
    #@rule ended.unread = flat-map([filter(sources,s,equals(type(s.code),"string")),map(if(equals(type(mine.unread),"array"),mine.unread,[]),p,{source:"projects",name:p.name,code:p.code})],l,l)
    #@rule ended.status = if(equals(plan.goes,"NO"),"NOT_ASKED",if(greater-than(length(entries),0),if(greater-than(length(unread),0),"PARTLY","FOUND"),if(greater-than(length(unread),0),"NOT_READ","NONE")))
    #@rule ended = {contractId:"found-capabilities.v1",status:status,words:words,entries:entries,unread:unread,more:picks.more,code:if(equals(type(form.says),"string"),form.says,form.code)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","words","entries","unread","more","code"],"properties":{"contractId":{"const":"found-capabilities.v1"},"status":{"enum":["FOUND","PARTLY","NONE","NOT_READ","NOT_ASKED"]},"words":{"type":"string"},"entries":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["key","identity","version","revision","source","from","title","purpose","published","calls","contract","code"],"properties":{"key":{"type":"string"},"identity":{"type":"string"},"version":{"type":["string","null"]},"revision":{"type":["string","null"]},"source":{"enum":["local","projects","catalogue","estate"]},"from":{"type":["object","null"],"additionalProperties":false,"required":["id","name"],"properties":{"id":{"type":"string"},"name":{"type":"string"}}},"title":{"type":["string","null"]},"purpose":{"type":["string","null"]},"published":{"type":"boolean"},"calls":{"type":["array","null"],"items":{"type":"string"}},"contract":{"type":["object","null"],"additionalProperties":false,"required":["identity","version","revision","purpose","published","access","input","outcomes","answer"],"properties":{"identity":{"type":"string"},"version":{"type":["string","null"]},"revision":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"purpose":{"type":"string"},"published":{"type":"boolean"},"access":{"type":"object","additionalProperties":false,"required":["scope","held"],"properties":{"scope":{"type":["string","null"]},"held":{"type":["boolean","null"]}}},"input":{"type":"object","additionalProperties":false,"required":["contract","wrapped","fields"],"properties":{"contract":{"type":["string","null"]},"wrapped":{"type":"boolean"},"fields":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["name","type","items","required"],"properties":{"name":{"type":"string"},"type":{"type":"array","items":{"type":"string"},"minItems":1},"items":{"type":["string","null"]},"required":{"type":"boolean"},"fixed":{"type":["string","number","boolean","null"]}}}}}},"outcomes":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["id","classification"],"properties":{"id":{"type":"string"},"classification":{"type":["string","null"]}}},"minItems":1},"answer":{"type":"object","additionalProperties":false,"required":["says","fields"],"properties":{"says":{"type":["string","null"]},"fields":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["name","type","items","required"],"properties":{"name":{"type":"string"},"type":{"type":"array","items":{"type":"string"},"minItems":1},"items":{"type":["string","null"]},"required":{"type":"boolean"},"fixed":{"type":["string","number","boolean","null"]}}}}}}}},"code":{"type":["string","null"]}}}},"unread":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["source","name","code"],"properties":{"source":{"enum":["local","projects","catalogue","estate"]},"name":{"type":["string","null"]},"code":{"type":"string"}}}},"more":{"type":"boolean"},"code":{"type":["string","null"]}}}
    #@case {"label":"Marks without a word","given":{"words":"!!","project":"5c29a2a8-96dc-4b6b-a1e6-aa71a0de0000","files":[],"others":[],"opened":[]},"answers":{"form":{"code":null,"holds":true,"says":null},"here":null,"mine":null,"listed":null,"found":null,"read":null},"outcome":"NOT_ASKED","check":{"code":null,"more":false,"status":"NOT_ASKED","words":"!!"}}
    #@case {"label":"Signed out, and nothing of mine has them","given":{"words":"provider bindings","project":"5c29a2a8-96dc-4b6b-a1e6-aa71a0de0000","files":[],"others":[],"opened":[]},"answers":{"form":{"code":null,"holds":true,"says":null},"here":{"code":null,"circuits":[]},"mine":null,"listed":{"code":"SIGN_IN_REQUIRED"},"found":{"code":"SIGN_IN_REQUIRED"},"read":null},"outcome":"NOT_READ","check":{"code":null,"more":false,"status":"NOT_READ","words":"provider bindings"}}
    #@case {"label":"Signed out, and a circuit of mine has them","given":{"words":"contract uses","project":"5c29a2a8-96dc-4b6b-a1e6-aa71a0de0000","files":[{"path":"features/find-contract-uses.feature","digest":"sha256:eb7ef908be86f476fbd5079de9417259dcc859e02272ac1404792b0ee0fc32f4"}],"others":[],"opened":[]},"answers":{"form":{"code":null,"holds":true,"says":null},"here":{"code":null,"circuits":[{"id":"find-contract-uses","title":"Find what uses a contract in my projects","purpose":"Each project is read at the version it stands at. A use names the file, its digest and the place that says so. A project whose uses aren't kept with that version is named as not known, so it can be read as it is saved instead. How much each project's own files leave open is said too. Nothing is guessed. The person is whoever runs this. Nobody can name someone else.","digest":"sha256:eb7ef908be86f476fbd5079de9417259dcc859e02272ac1404792b0ee0fc32f4","calls":["sfx-mongodb-project-caller-port.v1","sfx-mongodb-project-uses-port.v1"],"input":{"contract":"find-contract-uses-request.v1","wrapped":false,"fields":[{"name":"contract","type":["string"],"items":null,"required":true},{"name":"branch","type":["string"],"items":null,"required":true},{"name":"without","type":["string","null"],"items":null,"required":true}]},"ends":[{"id":"FOUND","classification":"success"},{"id":"NOT_USED","classification":"success"},{"id":"REFUSED","classification":"failure"},{"id":"UNAVAILABLE","classification":"failure"}],"answer":[{"name":"contractId","type":["object"],"items":null,"required":true,"fixed":"find-contract-uses-result.v1","values":null},{"name":"status","type":["string"],"items":null,"required":true,"values":["FOUND","NOT_USED","REFUSED","UNAVAILABLE"]},{"name":"code","type":["string","null"],"items":null,"required":true,"values":null},{"name":"contract","type":["string"],"items":null,"required":true,"values":null},{"name":"projects","type":["array","null"],"items":"object","required":true,"values":null},{"name":"more","type":["boolean"],"items":null,"required":true,"values":null}],"code":null}]},"mine":null,"listed":{"code":"SIGN_IN_REQUIRED"},"found":{"code":"SIGN_IN_REQUIRED"},"read":null},"outcome":"PARTLY","check":{"code":null,"more":false,"status":"PARTLY","words":"contract uses"}}
