@capability:read-native-rule.v1
Feature: Say what was read of the engineer's method, and what is left of it
  As an engineer turning a rule I wrote into a capability
  I want every branch of my method read into its outcome's condition, and every line I wrote accounted for
  So that I can see exactly what became SEJ, exactly what didn't, and that my method was left alone.

  A method is read branch by branch: a branch that answers an outcome becomes that outcome's condition in SEJ, named by the line it is on and the pointer it became. A branch the language's profile can't read is left where it is, at the exact columns it stops at, with the code that says why, and it is counted. Every other line of the method is either a statement that stays in it or nothing at all, and the two together with the branches account for every line between the method's first and its last. A branch that is neither read nor left at an exact range is an approximation, and there are none.
    # Stands in: The code workspace of Project code, while the engineer extracts a rule from their own method or reads it again after an edit.
    # Boundary: It decides what the reading says, from what the reader found. It reads no file, rewrites no method and calls nothing: the branch texts, their pointers and their refusals are handed to it.
  # read-native-rule: Rule reader. Never change the engineer's method; approximate what it can't read; call a model: it reads by rule.

  Background:
    Given the input read-native-rule-request.v1
      | field      | type    | what it is                                                                                                                    | schema                                                                                                                                                                                                                                                                                                                                                              |
      | capability | string  | The capability the rule is being read for, by its identity.                                                                   | {"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250}                                                                                                                                                                                                                                                              |
      | file       | string  | The file that holds the method, by its path in the project.                                                                   | {"type":"string","minLength":1,"maxLength":300}                                                                                                                                                                                                                                                                                                                     |
      | language   | string  | The language the method is written in.                                                                                        | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                                                                                                                                                                                                                                                                                |
      | native     | string  | The method as it stands, by digest.                                                                                           | {"type":"string","pattern":"^[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                        |
      | revision   | string  | The circuit the reading became, by digest.                                                                                    | {"type":"string","pattern":"^[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                        |
      | from       | integer | The line the method opens on.                                                                                                 | {"type":"integer","minimum":1}                                                                                                                                                                                                                                                                                                                                      |
      | to         | integer | The line it closes on.                                                                                                        | {"type":"integer","minimum":1}                                                                                                                                                                                                                                                                                                                                      |
      | branches   | array   | Each branch of the method: the outcome it answers, and either the pointer it became or the exact range it stops at and why.    | {"type":"array","maxItems":200,"items":{"type":"object","additionalProperties":false,"required":["line","outcome"],"properties":{"line":{"type":"integer","minimum":1},"outcome":{"type":"string","minLength":1,"maxLength":80},"pointer":{"type":"string","pattern":"^/","maxLength":200},"code":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"},"from":{"type":"integer","minimum":0},"to":{"type":"integer","minimum":0}}}} |
      | stays      | array   | Each line that decides nothing and stays in the method.                                                                        | {"type":"array","maxItems":400,"items":{"type":"integer","minimum":1}}                                                                                                                                                                                                                                                                                               |
      | nothing    | array   | Each line the language counts as nothing at all: blank, a comment of its own, or the answer the method falls through to.        | {"type":"array","maxItems":400,"items":{"type":"integer","minimum":1}}                                                                                                                                                                                                                                                                                               |
    When the method's branches are read into SEJ and every line of it accounted for
    Then it ends at one of its outcomes in native-rule-reading.v1
      | outcome       | classification | what it means                                                                                                                      | decided by                    |
      | READ          | success        | Every branch is a condition in SEJ at its line and pointer, and every line of the method is accounted for exactly once.             | made.status is "READ"         |
      | UNREAD        | failure        | A branch the profile can't read is left at its exact range with why, and counted. The answer names each one.                        | made.status is "UNREAD"       |
      | UNACCOUNTED   | failure        | A line between the method's first and its last is neither a branch, a statement that stays nor nothing at all, or is counted twice. | made.status is "UNACCOUNTED"  |
      | APPROXIMATED  | failure        | A branch was neither read into a condition nor left at an exact range with why, so something stands in its place.                   | made.status is "APPROXIMATED" |
    And it calls its providers
      | step    | provider                             | kind   | takes                        | spec                                 | what it is asked for                                                                                   |
      | asked   | sda-authority-transformation-port.v1 | module | read-native-rule-request.v1  | sda-authority-transformation-port.v1 | Read the branches apart: the ones read into a condition, and the ones left at a range with why.         |
      | checked | sda-authority-transformation-port.v1 | module | read-native-rule-request.v1  | sda-authority-transformation-port.v1 | Account for every line between the method's first and its last, and say which is counted twice or not at all. |
      | made    | sda-authority-transformation-port.v1 | module | read-native-rule-request.v1  | sda-authority-transformation-port.v1 | Say what the reading is: read whole, a branch left unread, a line unaccounted for, or an approximation. |
      | ended   | sda-authority-transformation-port.v1 | module | read-native-rule-request.v1  | sda-authority-transformation-port.v1 | Answer the reading, naming the method it holds for and the circuit it became.                           |

  @scenario:extract-rule @providers:sda-authority-transformation-port.v1
  Scenario: Read the method whole
    Given a method every branch of which the language's profile can read
    When the method's branches are read into SEJ and every line of it accounted for
    Then each branch is a condition at its line and its pointer, and none is left unread
    And every line between the method's first and its last is accounted for

    Examples: the fixtures that prove it
      | fixture              |
      | Packing read whole   |
      | A rule of one branch |

  @scenario:rewrite-branch @providers:sda-authority-transformation-port.v1
  Scenario: Read it again after the engineer rewrites a branch
    Given a branch the engineer has written another way
    When the method's branches are read into SEJ and every line of it accounted for
    Then every branch is in SEJ, and the answer names the method and the circuit it now holds for

    Examples: the fixtures that prove it
      | fixture                 |
      | The branch was rewritten |

  @scenario:find-unread @providers:sda-authority-transformation-port.v1
  Scenario: A branch the profile can't read
    Given a branch that uses something the language's profile doesn't name
    When the method's branches are read into SEJ and every line of it accounted for
    Then it is left at the exact columns it stops at, with the code that says why
    And the answer counts it, and the branches read stand as they were

    Examples: the fixtures that prove it
      | fixture                        |
      | The operator isn't in the profile |

  @scenario:keep-native @providers:sda-authority-transformation-port.v1
  Scenario: A line of the method is accounted for nowhere
    Given a method with a line that is neither a branch, a statement that stays nor nothing at all
    When the method's branches are read into SEJ and every line of it accounted for
    Then the answer says the method is not accounted for, and how many lines it told of

    Examples: the fixtures that prove it
      | fixture                |
      | A statement was dropped |

  @scenario:count-twice @providers:sda-authority-transformation-port.v1
  Scenario: A line counted twice
    Given a line counted both as a branch and as a statement that stays
    When the method's branches are read into SEJ and every line of it accounted for
    Then the answer says the method is not accounted for

    Examples: the fixtures that prove it
      | fixture                    |
      | The same line counted twice |

  @scenario:leave-nothing-behind @providers:sda-authority-transformation-port.v1
  Scenario: Nothing stands in place of what couldn't be read
    Given a branch left unread with no range to point at
    When the method's branches are read into SEJ and every line of it accounted for
    Then the answer says it was approximated, and no condition stands in its place

    Examples: the fixtures that prove it
      | fixture                   |
      | Unread with nowhere to go |
      | Read and refused at once  |

    #@rule asked.read = filter(branches,b,equals(type(b.pointer),"string"))
    #@rule asked.left = filter(branches,b,equals(type(b.code),"string"))
    #@rule asked.loose = filter(branches,b,equals(equals(type(b.pointer),"string"),equals(type(b.code),"string")))
    #@rule asked.at = map(branches,b,b.line)
    #@rule asked = {read:map(read,b,{line:b.line,pointer:b.pointer}),left:map(left,b,{line:b.line,from:b.from,to:b.to,code:b.code}),loose:loose,at:at,count:length(branches)}
    #@rule checked.body = subtract(subtract(to,from),1)
    #@rule checked.told = add(add(length(branches),length(stays)),length(nothing))
    #@rule checked.twice = filter(asked.at,l,includes(stays,l))
    #@rule checked.over = filter(asked.at,l,includes(nothing,l))
    #@rule checked.early = filter(asked.at,l,equals(greater-than(l,from),false))
    #@rule checked.late = filter(asked.at,l,equals(greater-than(to,l),false))
    #@rule checked.vague = filter(asked.left,b,equals(greater-than(b.to,b.from),false))
    #@rule checked = {body:body,told:told,accounted:equals(told,body),doubled:add(length(twice),length(over)),outside:add(length(early),length(late)),vague:length(vague)}
    #@rule made.status = if(greater-than(length(asked.loose),0),"APPROXIMATED",if(greater-than(checked.vague,0),"APPROXIMATED",if(equals(checked.accounted,false),"UNACCOUNTED",if(greater-than(checked.doubled,0),"UNACCOUNTED",if(greater-than(checked.outside,0),"UNACCOUNTED",if(greater-than(length(asked.left),0),"UNREAD","READ"))))))
    #@rule made = {status:status,whole:equals(length(asked.read),length(branches)),counted:length(asked.left)}
    #@rule ended = {contractId:"native-rule-reading.v1",status:made.status,file:file,capability:capability,native:native,revision:revision,read:asked.read,unread:asked.left,stays:stays,counted:made.counted,whole:made.whole,told:checked.told,lines:checked.body}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","file","capability","native","revision","read","unread","stays","counted","whole","told","lines"],"properties":{"contractId":{"const":"native-rule-reading.v1"},"status":{"enum":["READ","UNREAD","UNACCOUNTED","APPROXIMATED"]},"file":{"type":"string","minLength":1,"maxLength":300,"description":"The file that holds the method."},"capability":{"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250,"description":"The capability the rule is for."},"native":{"type":"string","pattern":"^[0-9a-f]{64}$","description":"The method this reading holds for, by digest."},"revision":{"type":"string","pattern":"^[0-9a-f]{64}$","description":"The circuit it became, by digest."},"read":{"type":"array","maxItems":200,"items":{"type":"object","additionalProperties":false,"required":["line","pointer"],"properties":{"line":{"type":"integer","minimum":1},"pointer":{"type":"string","pattern":"^/","maxLength":200}}},"description":"Each branch read into a condition, at its line and pointer."},"unread":{"type":"array","maxItems":200,"items":{"type":"object","additionalProperties":false,"required":["line","from","to","code"],"properties":{"line":{"type":"integer","minimum":1},"from":{"type":"integer","minimum":0},"to":{"type":"integer","minimum":0},"code":{"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}}},"description":"Each branch left unread, at the exact columns it stops at, with why."},"stays":{"type":"array","maxItems":400,"items":{"type":"integer","minimum":1},"description":"Each line that stays in the method."},"counted":{"type":"integer","minimum":0,"description":"How many branches were left unread."},"whole":{"type":"boolean","description":"Whether every branch was read."},"told":{"type":"integer","minimum":0,"description":"How many lines the reading told of."},"lines":{"type":"integer","description":"How many lines there are between the method's first and its last."}}}
    #@case {"label":"Packing read whole","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"468b8d45dffeaa54ef174d935fae5034ebaac1618eed317e1ddb179dcdffcb83","revision":"9be5c4cce1d64ca4bb4990b3d3aa45eb427b85f1da88afaa88acddeca1ee6df5","from":13,"to":19,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM","pointer":"/outcomes/MULTI_ITEM/when"}],"stays":[15],"nothing":[14,18]},"outcome":"READ","check":{"status":"READ","counted":0,"whole":true,"told":5,"lines":5,"unread":[]}}
    #@case {"label":"A rule of one branch","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"468b8d45dffeaa54ef174d935fae5034ebaac1618eed317e1ddb179dcdffcb83","revision":"9be5c4cce1d64ca4bb4990b3d3aa45eb427b85f1da88afaa88acddeca1ee6df5","from":13,"to":17,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"}],"stays":[15],"nothing":[14]},"outcome":"READ","check":{"status":"READ","counted":0,"whole":true,"told":3,"lines":3}}
    #@case {"label":"The branch was rewritten","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"468b8d45dffeaa54ef174d935fae5034ebaac1618eed317e1ddb179dcdffcb83","revision":"9be5c4cce1d64ca4bb4990b3d3aa45eb427b85f1da88afaa88acddeca1ee6df5","from":13,"to":19,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM","pointer":"/outcomes/MULTI_ITEM/when"}],"stays":[15],"nothing":[14,18]},"outcome":"READ","check":{"status":"READ","native":"468b8d45dffeaa54ef174d935fae5034ebaac1618eed317e1ddb179dcdffcb83","revision":"9be5c4cce1d64ca4bb4990b3d3aa45eb427b85f1da88afaa88acddeca1ee6df5","read":[{"line":16,"pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"pointer":"/outcomes/MULTI_ITEM/when"}]}}
    #@case {"label":"The operator isn't in the profile","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"8f97a48afd5862530f3f5068f792ae6fc9b12dc0c6035536e04d5cd9bb7dd5de","revision":"71e9e9a393b70569615bf31a8cf1940a0437b1fdc95fbc7f99c133bf09f5d128","from":13,"to":19,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM","code":"unsupported","from":32,"to":33}],"stays":[15],"nothing":[14,18]},"outcome":"UNREAD","check":{"status":"UNREAD","counted":1,"whole":false,"told":5,"lines":5,"unread":[{"line":17,"from":32,"to":33,"code":"unsupported"}],"read":[{"line":16,"pointer":"/outcomes/SINGLE_ITEM/when"}]}}
    #@case {"label":"A statement was dropped","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"468b8d45dffeaa54ef174d935fae5034ebaac1618eed317e1ddb179dcdffcb83","revision":"9be5c4cce1d64ca4bb4990b3d3aa45eb427b85f1da88afaa88acddeca1ee6df5","from":13,"to":19,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM","pointer":"/outcomes/MULTI_ITEM/when"}],"stays":[],"nothing":[14,18]},"outcome":"UNACCOUNTED","check":{"status":"UNACCOUNTED","told":4,"lines":5,"whole":true}}
    #@case {"label":"The same line counted twice","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"468b8d45dffeaa54ef174d935fae5034ebaac1618eed317e1ddb179dcdffcb83","revision":"9be5c4cce1d64ca4bb4990b3d3aa45eb427b85f1da88afaa88acddeca1ee6df5","from":13,"to":20,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM","pointer":"/outcomes/MULTI_ITEM/when"}],"stays":[15,17],"nothing":[14,18]},"outcome":"UNACCOUNTED","check":{"status":"UNACCOUNTED","told":6,"lines":6}}
    #@case {"label":"Unread with nowhere to go","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"8f97a48afd5862530f3f5068f792ae6fc9b12dc0c6035536e04d5cd9bb7dd5de","revision":"71e9e9a393b70569615bf31a8cf1940a0437b1fdc95fbc7f99c133bf09f5d128","from":13,"to":19,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM"}],"stays":[15],"nothing":[14,18]},"outcome":"APPROXIMATED","check":{"status":"APPROXIMATED","whole":false,"counted":0}}
    #@case {"label":"Read and refused at once","given":{"capability":"checkout/choose-packing","file":"src/main/java/com/example/checkout/PackingRule.java","language":"java","native":"8f97a48afd5862530f3f5068f792ae6fc9b12dc0c6035536e04d5cd9bb7dd5de","revision":"71e9e9a393b70569615bf31a8cf1940a0437b1fdc95fbc7f99c133bf09f5d128","from":13,"to":19,"branches":[{"line":16,"outcome":"SINGLE_ITEM","pointer":"/outcomes/SINGLE_ITEM/when"},{"line":17,"outcome":"MULTI_ITEM","pointer":"/outcomes/MULTI_ITEM/when","code":"unsupported","from":32,"to":33}],"stays":[15],"nothing":[14,18]},"outcome":"APPROXIMATED","check":{"status":"APPROXIMATED"}}
