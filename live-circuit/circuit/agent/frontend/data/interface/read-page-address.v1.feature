@capability:read-page-address.v1
Feature: Open the one thing an address names
  As an engineer
  I want an address to open the one thing it names
  So that a link, a bookmark and Back always bring me to the same place.

  An address can name more than one thing. A view opens first, then a conversation, then a project, then a review request. Every part of the page reads the address here.

  Background:
    Given the input page-address-request.v1
      | field | type   | what it is                                                      | schema                             |
      | query | string | What follows the page in the address, from its question mark on. | {"type":"string","maxLength":8192} |
    When Open the one thing an address names: find what the address names, and which of them opens.
    Then it ends at one of its outcomes in page-address.v1
      | outcome            | classification | what it means                                                                        | decided by |
      | VIEW_NAMED         | success        | A view opens, on what the address names in it.                                       | named.status is "VIEW_NAMED" |
      | CONVERSATION_NAMED | success        | A conversation opens.                                                                | named.status is "CONVERSATION_NAMED" |
      | PROJECT_NAMED      | success        | A new conversation opens on a project.                                               | named.status is "PROJECT_NAMED" |
      | REVIEW_ASKED       | success        | A new conversation opens for the review request the address holds.                    | named.status is "REVIEW_ASKED" |
      | NOTHING_NAMED      | success        | A new conversation opens.                                                            | named.status is "NOTHING_NAMED" |
    And it calls its providers
      | step  | provider                             | kind   | takes                   | spec | what it is asked for |
      | named | sda-authority-transformation-port.v1 | module | page-address-request.v1 | sda-authority-transformation-port.v1 | Work out what the address names, by the rules below. |

  @scenario:name-view @providers:sda-authority-transformation-port.v1
  Scenario: Open the view an address names
    Given an address names a view: a project, the files, the kernel, a file, a document or an inspection
    When I open it
    Then that view opens, on the project, folder, file or document the address names
    And it opens as a view even when the address also names a conversation

    Examples: the fixtures that prove it
      | fixture |
      | A view of a project |
      | A file, opened from a conversation |
      | A folder of the files |

  @scenario:name-conversation @providers:sda-authority-transformation-port.v1
  Scenario: Open the conversation an address names
    Given an address names a conversation and no view
    When I open it
    Then the conversation opens
    And a project the address also names isn’t opened

    Examples: the fixtures that prove it
      | fixture |
      | A conversation |
      | A conversation and a project |

  @scenario:name-project-page @providers:sda-authority-transformation-port.v1
  Scenario: Start a conversation on the project an address names
    Given an address names a project, and no view or conversation
    When I open it
    Then a new conversation opens on that project
    And a review request the address also holds isn’t taken

    Examples: the fixtures that prove it
      | fixture |
      | A project |
      | A project and a review request |

  @scenario:name-review @providers:sda-authority-transformation-port.v1
  Scenario: Take the review request an address holds
    Given an address holds a review request and names nothing else
    When I open it
    Then a new conversation opens for the request

    Examples: the fixtures that prove it
      | fixture |
      | A review request |
      | A review request with empty names |

  @scenario:name-nothing @providers:sda-authority-transformation-port.v1
  Scenario: Start a new conversation when an address names nothing
    Given an address names nothing, leaves its names empty or names a view the page doesn’t have
    When I open it
    Then a new conversation opens

    Examples: the fixtures that prove it
      | fixture |
      | Nothing |
      | Empty names |
      | A view the page doesn’t have |
      | A review request that names no fixture |

  #@rule named.names = map(filter(query-pairs(query),pair,greater-than(length(pair.1),0)),pair,{name:pair.0,value:pair.1})
  #@rule named.asked = lookup(find(names,item,equals(item.name,"frontend")),"value")
  #@rule named.screen = if(includes(["files","kernel","file","doc","inspect"],asked),asked,if(equals(asked,"project"),"ide",null))
  #@rule named.conversation = lookup(find(names,item,equals(item.name,"conversation")),"value")
  #@rule named.project = lookup(find(names,item,equals(item.name,"project")),"value")
  #@rule named.fixture = lookup(find(names,item,equals(item.name,"fixture")),"value")
  #@rule named.viewed = includes(["ide","files","kernel","file","doc","inspect"],screen)
  #@rule named.status = if(viewed,"VIEW_NAMED",if(equals(type(conversation),"string"),"CONVERSATION_NAMED",if(equals(type(project),"string"),"PROJECT_NAMED",if(and(equals(type(fixture),"string"),matches(fixture,"[A-Za-z0-9_.:/-]{1,256}")),"REVIEW_ASKED","NOTHING_NAMED"))))
  #@rule named = {contractId:"page-address.v1",status:status,conversation:conversation,screen:screen,project:if(if(viewed,equals(screen,"ide"),equals(status,"PROJECT_NAMED")),project,null),view:if(viewed,lookup(find(names,item,equals(item.name,"view")),"value"),null),folder:if(viewed,lookup(find(names,item,equals(item.name,"folder")),"value"),null),file:if(viewed,lookup(find(names,item,equals(item.name,"file")),"value"),null),doc:if(viewed,lookup(find(names,item,equals(item.name,"doc")),"value"),null)}
  #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","conversation","screen","project","view","folder","file","doc"],"properties":{"contractId":{"const":"page-address.v1"},"status":{"type":"string","enum":["VIEW_NAMED","CONVERSATION_NAMED","PROJECT_NAMED","REVIEW_ASKED","NOTHING_NAMED"],"description":"Which of the things the address names opens."},"conversation":{"type":["string","null"],"description":"The conversation the address names; beside a view, the one it was opened from."},"screen":{"enum":["ide","files","kernel","file","doc","inspect",null],"description":"The view that opens: ide is a project's workspace; null for the conversation page."},"project":{"type":["string","null"],"description":"The project that opens, in its workspace or for a new conversation."},"view":{"type":["string","null"],"description":"The project's view, where the address names one."},"folder":{"type":["string","null"],"description":"The folder of the files."},"file":{"type":["string","null"],"description":"The file."},"doc":{"type":["string","null"],"description":"The document."}}}
  #@case {"label":"A view of a project","given":{"query":"?frontend=project&project=p-1b7f3c&view=transform"},"outcome":"VIEW_NAMED","check":{"status":"VIEW_NAMED","conversation":null,"screen":"ide","project":"p-1b7f3c","view":"transform","folder":null,"file":null,"doc":null}}
  #@case {"label":"A file, opened from a conversation","given":{"query":"?frontend=file&file=agent%2Fjs%2Fpage.js&conversation=c-0262dcd1cd6a"},"outcome":"VIEW_NAMED","check":{"status":"VIEW_NAMED","conversation":"c-0262dcd1cd6a","screen":"file","project":null,"view":null,"folder":null,"file":"agent/js/page.js","doc":null}}
  #@case {"label":"A folder of the files","given":{"query":"?frontend=files&folder=agent&project=p-1b7f3c"},"outcome":"VIEW_NAMED","check":{"status":"VIEW_NAMED","conversation":null,"screen":"files","project":null,"view":null,"folder":"agent","file":null,"doc":null}}
  #@case {"label":"A conversation","given":{"query":"?conversation=c-0262dcd1cd6a"},"outcome":"CONVERSATION_NAMED","check":{"status":"CONVERSATION_NAMED","conversation":"c-0262dcd1cd6a","screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A conversation and a project","given":{"query":"?project=p-1b7f3c&conversation=c-0262dcd1cd6a"},"outcome":"CONVERSATION_NAMED","check":{"status":"CONVERSATION_NAMED","conversation":"c-0262dcd1cd6a","screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A project","given":{"query":"?project=p-1b7f3c"},"outcome":"PROJECT_NAMED","check":{"status":"PROJECT_NAMED","conversation":null,"screen":null,"project":"p-1b7f3c","view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A project and a review request","given":{"query":"?fixture=compile-gherkin&project=p-1b7f3c"},"outcome":"PROJECT_NAMED","check":{"status":"PROJECT_NAMED","conversation":null,"screen":null,"project":"p-1b7f3c","view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A review request","given":{"query":"?fixture=compile-gherkin"},"outcome":"REVIEW_ASKED","check":{"status":"REVIEW_ASKED","conversation":null,"screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A review request with empty names","given":{"query":"?fixture=compile-gherkin&conversation=&project="},"outcome":"REVIEW_ASKED","check":{"status":"REVIEW_ASKED","conversation":null,"screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"Nothing","given":{"query":""},"outcome":"NOTHING_NAMED","check":{"status":"NOTHING_NAMED","conversation":null,"screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"Empty names","given":{"query":"?conversation=&project="},"outcome":"NOTHING_NAMED","check":{"status":"NOTHING_NAMED","conversation":null,"screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A view the page doesn’t have","given":{"query":"?frontend=estate"},"outcome":"NOTHING_NAMED","check":{"status":"NOTHING_NAMED","conversation":null,"screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
  #@case {"label":"A review request that names no fixture","given":{"query":"?fixture=%3Cb%3E"},"outcome":"NOTHING_NAMED","check":{"status":"NOTHING_NAMED","conversation":null,"screen":null,"project":null,"view":null,"folder":null,"file":null,"doc":null}}
