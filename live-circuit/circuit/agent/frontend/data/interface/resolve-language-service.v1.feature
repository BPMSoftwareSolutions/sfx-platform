@capability:resolve-language-service.v1
Feature: Read a file by its own language
  As an engineer
  I want the file I have open read by the rules of the language it is written in
  So that I see what it declares, what it brings in and what my project depends on, and I can go to where a name is defined.

  A language is a row of words, never code: the word a namespace is declared with, the words an import begins with, the words a definition begins with, and the block its manifest keeps its dependencies in. The file is read as it stands, with the edit nobody saved yet. Nothing is written, and the answer names every file it read by one digest.
    # Stands in: The file open in a project of the engineer’s own language, in Project code.
    # Boundary: It reads the files it is handed and answers what they say. It writes nothing, calls nothing and starts no run.
  # resolve-language-service: Language service. Never change a file; guess a symbol nothing defines; read a file the project doesn’t hold.

  Background:
    Given the input resolve-language-service-request.v1
      | field     | type         | what it is                                                                                            | schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
      | project   | string       | The project read, by its id.                                                                          | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | language  | string       | The language its source is written in.                                                                | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
      | namespace | string       | The namespace the project declares, which stands where its files declare none.                        | {"type":"string","minLength":1,"maxLength":200}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
      | manifest  | string       | The file that declares what the project depends on, by its path.                                      | {"type":"string","minLength":1,"maxLength":300}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
      | file      | string       | The file to read, by its path in the project.                                                         | {"type":"string","minLength":1,"maxLength":300}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
      | symbol    | string, null | The name to follow to where it is defined. Nothing where the file itself is read.                     | {"type":["string","null"],"pattern":"^[A-Za-z_][A-Za-z0-9_]{0,119}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | files     | array        | Every file of the project as it stands, the edits nobody saved included: its path and its text.       | {"type":"array","minItems":1,"maxItems":2000,"items":{"type":"object","additionalProperties":false,"required":["path","text"],"properties":{"path":{"type":"string","minLength":1,"maxLength":300},"text":{"type":"string"}}}}                                                                                                                                                                                                                                                                                                                                           |
      | rules     | object       | That language’s own words: its namespace, its imports, its definitions and where its manifest keeps them. | {"type":"object","additionalProperties":false,"required":["namespace","imports","quoted","defines","manifest"],"properties":{"namespace":{"type":["string","null"],"maxLength":40},"imports":{"type":"array","maxItems":8,"items":{"type":"string","minLength":1,"maxLength":40}},"quoted":{"type":"boolean"},"defines":{"type":"array","maxItems":12,"items":{"type":"string","minLength":1,"maxLength":40}},"manifest":{"type":"object","additionalProperties":false,"required":["opens","closes","begins"],"properties":{"opens":{"type":"string","minLength":1,"maxLength":80},"closes":{"type":"string","minLength":1,"maxLength":80},"begins":{"type":"string","minLength":1,"maxLength":80}}}}} |
    When the file open is read, or a name in it is followed
    Then it ends at one of its outcomes in source-context-reading.v1
      | outcome    | classification | what it means                                                                  | decided by                   |
      | READ       | success        | The file was read: what it declares, what it brings in and what it depends on. | ended.status is "READ"       |
      | FOLLOWED   | success        | The name was followed to the file and the line that define it.                 | ended.status is "FOLLOWED"   |
      | UNRESOLVED | failure        | Nothing in the project defines that name. The answer says so and names no file. | ended.status is "UNRESOLVED" |
      | UNREAD     | failure        | The project holds no such file. The answer names it and why.                   | ended.status is "UNREAD"     |
    And it calls its providers
      | step  | provider                             | kind   | takes                               | spec                                 | what it is asked for                                                                                  |
      | held  | sda-authority-transformation-port.v1 | module | resolve-language-service-request.v1 | sda-authority-transformation-port.v1 | Say whether the project holds the file asked for, and whether a name is being followed.               |
      | read  | sda-authority-transformation-port.v1 | module | resolve-language-service-request.v1 | sda-authority-transformation-port.v1 | Read the namespace the file declares and everything it brings in, by the words its language uses.      |
      | needs | sda-authority-transformation-port.v1 | module | resolve-language-service-request.v1 | sda-authority-transformation-port.v1 | Read what the manifest declares the project depends on, inside the block its language keeps them in.   |
      | found | sda-authority-transformation-port.v1 | module | resolve-language-service-request.v1 | sda-authority-transformation-port.v1 | Follow the name to the file and the line that define it.                                              |
      | ended | sda-authority-transformation-port.v1 | module | resolve-language-service-request.v1 | sda-authority-transformation-port.v1 | Name what was read, with every file it read by one digest.                                            |

  @scenario:read-file @providers:sda-authority-transformation-port.v1
  Scenario: Read what the file says
    Given a file of the project is open
    When the file open is read
    Then I see the namespace it declares, everything it brings in and what the project depends on
    And each one is read by the words its own language declares them with

    Examples: the fixtures that prove it
      | fixture       |
      | A Java file   |
      | A C# file     |
      | A Node file   |
      | A Python file |

  @scenario:own-namespace @providers:sda-authority-transformation-port.v1
  Scenario: A language whose files declare no namespace
    Given the language has no word a file declares its namespace with
    When the file open is read
    Then the namespace the project declares stands as its own

    Examples: the fixtures that prove it
      | fixture       |
      | A Node file   |
      | A Python file |

  @scenario:unsaved-edit @providers:sda-authority-transformation-port.v1
  Scenario: Read the edit nobody saved
    Given the file holds an import the engineer typed and hasn’t saved
    When the file open is read
    Then that import is read with the rest

    Examples: the fixtures that prove it
      | fixture              |
      | An edit nobody saved |

  @scenario:by-digest @providers:sda-authority-transformation-port.v1
  Scenario: Name what was read
    Given the project holds more than one file
    When the file open is read
    Then the answer names every file it read by one digest

    Examples: the fixtures that prove it
      | fixture     |
      | A Java file |

  @scenario:leave-files @providers:sda-authority-transformation-port.v1
  Scenario: Leave every file as it was
    Given the files are read
    When the file open is read
    Then the answer holds the text of no file

    Examples: the fixtures that prove it
      | fixture     |
      | A Java file |

  @scenario:follow-name @providers:sda-authority-transformation-port.v1
  Scenario: Go to where a name is defined
    Given a name in the file is defined in another file of the project
    When the name is followed
    Then I see the file that defines it and the line it stands on

    Examples: the fixtures that prove it
      | fixture                       |
      | A name a class defines        |
      | A name another file defines   |

  @scenario:unresolved-name @providers:sda-authority-transformation-port.v1
  Scenario: A name nothing defines
    Given no file of the project defines the name
    When the name is followed
    Then I am told it can’t be resolved, and no file is named

    Examples: the fixtures that prove it
      | fixture                |
      | A name nothing defines |

  @scenario:unread-file @providers:sda-authority-transformation-port.v1
  Scenario: A file the project doesn’t hold
    Given the file asked for is in no project of mine
    When the file open is read
    Then I am told the project holds no such file

    Examples: the fixtures that prove it
      | fixture                      |
      | A file the project lacks     |

    #@rule held.here = find(files,f,equals(f.path,file))
    #@rule held.book = find(files,f,equals(f.path,manifest))
    #@rule held = {holds:if(equals(type(here),"object"),"YES","NO"),asks:if(equals(type(symbol),"string"),"FOLLOW","READ"),text:if(equals(type(here),"object"),here.text,""),manifest:if(equals(type(book),"object"),book.text,"")}
    #@rule read.rows = map(matches-all(held.text,"[^\n]*\n|[^\n]+$"),m,{i:mIndex,t:trim(m.match)})
    #@rule read.word = if(equals(type(rules.namespace),"string"),concat(rules.namespace," "),"")
    #@rule read.declared = if(equals(type(rules.namespace),"string"),filter(rows,r,equals(slice(r.t,0,length(word)),word)),[])
    #@rule read.said = flat-map(slice(declared,0,1),d,map(slice(matches-all(trim(slice(d.t,length(word),length(d.t))),"[A-Za-z0-9_@./-]+"),0,1),m,m.match))
    #@rule read.brought = flat-map(rules.imports,w,map(filter(rows,r,equals(slice(r.t,0,add(length(w),1)),concat(w," "))),r,{t:r.t,rest:trim(slice(r.t,add(length(w),1),length(r.t)))}))
    #@rule read.quoted = flat-map(brought,b,map(slice(matches-all(b.t,"['\"][^'\"]+['\"]"),0,1),q,slice(q.match,1,subtract(length(q.match),1))))
    #@rule read.plain = flat-map(brought,b,map(slice(matches-all(b.rest,"[A-Za-z0-9_@./-]+"),0,1),p,p.match))
    #@rule read = {namespace:if(greater-than(length(said),0),said.0,namespace),imports:unique(if(equals(rules.quoted,true),quoted,plain))}
    #@rule needs.rows = map(matches-all(held.manifest,"[^\n]*\n|[^\n]+$"),m,{i:mIndex,t:trim(m.match)})
    #@rule needs.opened = find(rows,r,equals(r.t,rules.manifest.opens))
    #@rule needs.above = if(equals(type(opened),"object"),opened.i,-1)
    #@rule needs.shut = find(rows,r,and(equals(r.t,rules.manifest.closes),greater-than(r.i,above)))
    #@rule needs.below = if(equals(type(shut),"object"),shut.i,-1)
    #@rule needs.inside = if(and(greater-than(above,-1),greater-than(below,above)),filter(rows,r,and(greater-than(r.i,above),greater-than(below,r.i))),[])
    #@rule needs.named = filter(inside,r,equals(slice(r.t,0,length(rules.manifest.begins)),rules.manifest.begins))
    #@rule needs = {dependencies:unique(flat-map(named,r,map(slice(matches-all(slice(r.t,length(rules.manifest.begins),length(r.t)),"[A-Za-z0-9_@./-]+"),0,1),m,m.match)))}
    #@rule found.name = if(equals(type(symbol),"string"),symbol,"")
    #@rule found.hits = if(equals(held.asks,"FOLLOW"),flat-map(files,g,flat-map(map(matches-all(g.text,"[^\n]*\n|[^\n]+$"),ln,{i:lnIndex,toks:map(matches-all(trim(ln.match),"[^ \t]+"),tk,tk.match)}),row,map(filter(map(row.toks,one,{word:join(map(slice(matches-all(one,"[A-Za-z_][A-Za-z0-9_]*"),0,1),x,x.match)),next:join(map(slice(row.toks,add(oneIndex,1),add(oneIndex,2)),nx,join(map(slice(matches-all(nx,"[A-Za-z_][A-Za-z0-9_]*"),0,1),y,y.match))))}),hit,and(includes(rules.defines,hit.word),equals(hit.next,name))),hit,{path:g.path,line:row.i}))),[])
    #@rule found = {path:if(greater-than(length(hits),0),hits.0.path,null),line:if(greater-than(length(hits),0),hits.0.line,null)}
    #@rule ended.digest = concat("sha256:",sha256(json-canonical(map(files,g,{path:g.path,digest:concat("sha256:",sha256(g.text))}))))
    #@rule ended.status = if(equals(held.holds,"NO"),"UNREAD",if(equals(held.asks,"FOLLOW"),if(equals(type(found.path),"string"),"FOLLOWED","UNRESOLVED"),"READ"))
    #@rule ended = {contractId:"source-context-reading.v1",status:status,project:project,language:language,files:digest,file:file,definition:found.path,namespace:read.namespace,imports:read.imports,dependencies:needs.dependencies,symbol:symbol,line:found.line,code:if(equals(status,"UNREAD"),"FILE_NOT_IN_PROJECT",if(equals(status,"UNRESOLVED"),"NAME_NOT_DEFINED",null))}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","project","language","files","file","definition","namespace","imports","dependencies","symbol","line","code"],"properties":{"contractId":{"const":"source-context-reading.v1"},"status":{"enum":["READ","FOLLOWED","UNRESOLVED","UNREAD"]},"project":{"type":"string","maxLength":80},"language":{"type":"string","maxLength":40},"files":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"file":{"type":"string","minLength":1,"maxLength":300},"definition":{"type":["string","null"],"maxLength":300},"namespace":{"type":"string","minLength":1,"maxLength":200},"imports":{"type":"array","maxItems":2000,"items":{"type":"string","minLength":1,"maxLength":200}},"dependencies":{"type":"array","maxItems":2000,"items":{"type":"string","minLength":1,"maxLength":200}},"symbol":{"type":["string","null"],"maxLength":120},"line":{"type":["integer","null"],"minimum":0},"code":{"type":["string","null"],"pattern":"^[A-Z][A-Z_]*$","maxLength":80}}}
    #@case {"label":"A Java file","given":{"project":"checkout","language":"java","namespace":"com.example.checkout","manifest":"pom.xml","file":"src/main/java/com/example/checkout/Checkout.java","symbol":null,"files":[{"path":"pom.xml","text":"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<project xmlns=\"http://maven.apache.org/POM/4.0.0\">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.example</groupId>\n  <artifactId>checkout</artifactId>\n  <version>1.0.0</version>\n  <properties>\n    <maven.compiler.release>21</maven.compiler.release>\n  </properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter</artifactId>\n      <version>3.4.1</version>\n    </dependency>\n    <dependency>\n      <groupId>com.fasterxml.jackson.core</groupId>\n      <artifactId>jackson-databind</artifactId>\n      <version>2.18.2</version>\n    </dependency>\n  </dependencies>\n</project>\n"},{"path":"src/main/java/com/example/checkout/Checkout.java","text":"package com.example.checkout;\n\nimport com.example.checkout.capabilities.PlaceOrder;\n\npublic class Checkout {\n    public record Message(String text) {}\n\n    public String handle(Message message) {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"}],"rules":{"namespace":"package","imports":["import"],"quoted":false,"defines":["class","interface","record","enum"],"manifest":{"opens":"<dependencies>","closes":"</dependencies>","begins":"<artifactId>"}}},"outcome":"READ","check":{"status":"READ","file":"src/main/java/com/example/checkout/Checkout.java","definition":null,"namespace":"com.example.checkout","imports":["com.example.checkout.capabilities.PlaceOrder"],"dependencies":["spring-boot-starter","jackson-databind"],"files":"sha256:6ddc4c24ae2dbe0b7e3fdd4ef9b86a2768268cf78ebb685ae5c90d84118581fb","code":null}}
    #@case {"label":"A C# file","given":{"project":"checkout","language":"csharp","namespace":"Checkout","manifest":"Checkout.csproj","file":"CheckoutService.cs","symbol":null,"files":[{"path":"Checkout.csproj","text":"<Project Sdk=\"Microsoft.NET.Sdk\">\n  <PropertyGroup>\n    <TargetFramework>net8.0</TargetFramework>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <Nullable>enable</Nullable>\n  </PropertyGroup>\n  <ItemGroup>\n    <PackageReference Include=\"System.Text.Json\" Version=\"9.0.0\" />\n  </ItemGroup>\n</Project>\n"},{"path":"CheckoutService.cs","text":"using Checkout.Capabilities;\nnamespace Checkout;\n\npublic record Message(string Text);\n\npublic sealed class CheckoutService()\n{\n    public string Handle(Message message)\n    {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"}],"rules":{"namespace":"namespace","imports":["using"],"quoted":false,"defines":["class","interface","record","struct","enum"],"manifest":{"opens":"<ItemGroup>","closes":"</ItemGroup>","begins":"<PackageReference Include=\""}}},"outcome":"READ","check":{"status":"READ","namespace":"Checkout","imports":["Checkout.Capabilities"],"dependencies":["System.Text.Json"],"code":null}}
    #@case {"label":"A Node file","given":{"project":"counter","language":"node","namespace":"counter","manifest":"package.json","file":"src/counter.js","symbol":null,"files":[{"path":"package.json","text":"{\n  \"name\": \"counter\",\n  \"version\": \"1.0.0\",\n  \"type\": \"module\",\n  \"dependencies\": {\n    \"@sidefx/client\": \"^1.0.0\"\n  }\n}\n"},{"path":"src/counter.js","text":"import { placeOrder } from './capabilities/place-order.js';\n\n/** Handle a message. */\nexport async function handle(message) {\n  // Call a capability here.\n  return 'Nothing was done.';\n}\n"}],"rules":{"namespace":null,"imports":["import"],"quoted":true,"defines":["function","class","const"],"manifest":{"opens":"\"dependencies\": {","closes":"}","begins":"\""}}},"outcome":"READ","check":{"status":"READ","namespace":"counter","imports":["./capabilities/place-order.js"],"dependencies":["@sidefx/client"],"code":null}}
    #@case {"label":"A Python file","given":{"project":"counter","language":"python","namespace":"counter","manifest":"pyproject.toml","file":"src/counter/main.py","symbol":null,"files":[{"path":"pyproject.toml","text":"[project]\nname = \"counter\"\nversion = \"1.0.0\"\nrequires-python = \">=3.12\"\ndependencies = [\n  \"fastapi>=0.115\",\n]\n"},{"path":"src/counter/main.py","text":"\"\"\"What happens to a message.\"\"\"\nfrom dataclasses import dataclass\n\nfrom counter.capabilities import place_order\n\n\n@dataclass(frozen=True)\nclass Message:\n    text: str\n\n\ndef handle(message: Message) -> str:\n    # Call a capability here.\n    return \"Nothing was done.\"\n"}],"rules":{"namespace":null,"imports":["import","from"],"quoted":false,"defines":["def","class"],"manifest":{"opens":"dependencies = [","closes":"]","begins":"\""}}},"outcome":"READ","check":{"status":"READ","namespace":"counter","imports":["dataclasses","counter.capabilities"],"dependencies":["fastapi"],"code":null}}
    #@case {"label":"An edit nobody saved","given":{"project":"checkout","language":"java","namespace":"com.example.checkout","manifest":"pom.xml","file":"src/main/java/com/example/checkout/Checkout.java","symbol":null,"files":[{"path":"pom.xml","text":"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<project xmlns=\"http://maven.apache.org/POM/4.0.0\">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.example</groupId>\n  <artifactId>checkout</artifactId>\n  <version>1.0.0</version>\n  <properties>\n    <maven.compiler.release>21</maven.compiler.release>\n  </properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter</artifactId>\n      <version>3.4.1</version>\n    </dependency>\n  </dependencies>\n</project>\n"},{"path":"src/main/java/com/example/checkout/Checkout.java","text":"package com.example.checkout;\n\nimport com.example.checkout.capabilities.PlaceOrder;\n\npublic class Checkout {\n    public record Message(String text) {}\n\n    public String handle(Message message) {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"}],"rules":{"namespace":"package","imports":["import"],"quoted":false,"defines":["class","interface","record","enum"],"manifest":{"opens":"<dependencies>","closes":"</dependencies>","begins":"<artifactId>"}}},"outcome":"READ","check":{"status":"READ","imports":["com.example.checkout.capabilities.PlaceOrder"],"code":null}}
    #@case {"label":"A name a class defines","given":{"project":"checkout","language":"java","namespace":"com.example.checkout","manifest":"pom.xml","file":"src/main/java/com/example/checkout/Checkout.java","symbol":"Checkout","files":[{"path":"pom.xml","text":"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<project xmlns=\"http://maven.apache.org/POM/4.0.0\">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.example</groupId>\n  <artifactId>checkout</artifactId>\n  <version>1.0.0</version>\n  <properties>\n    <maven.compiler.release>21</maven.compiler.release>\n  </properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter</artifactId>\n      <version>3.4.1</version>\n    </dependency>\n  </dependencies>\n</project>\n"},{"path":"src/main/java/com/example/checkout/Checkout.java","text":"package com.example.checkout;\n\npublic class Checkout {\n    public record Message(String text) {}\n\n    public String handle(Message message) {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"}],"rules":{"namespace":"package","imports":["import"],"quoted":false,"defines":["class","interface","record","enum"],"manifest":{"opens":"<dependencies>","closes":"</dependencies>","begins":"<artifactId>"}}},"outcome":"FOLLOWED","check":{"status":"FOLLOWED","symbol":"Checkout","file":"src/main/java/com/example/checkout/Checkout.java","definition":"src/main/java/com/example/checkout/Checkout.java","line":2,"code":null}}
    #@case {"label":"A name another file defines","given":{"project":"checkout","language":"java","namespace":"com.example.checkout","manifest":"pom.xml","file":"src/main/java/com/example/checkout/Checkout.java","symbol":"Cart","files":[{"path":"pom.xml","text":"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<project xmlns=\"http://maven.apache.org/POM/4.0.0\">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.example</groupId>\n  <artifactId>checkout</artifactId>\n  <version>1.0.0</version>\n  <properties>\n    <maven.compiler.release>21</maven.compiler.release>\n  </properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter</artifactId>\n      <version>3.4.1</version>\n    </dependency>\n  </dependencies>\n</project>\n"},{"path":"src/main/java/com/example/checkout/Checkout.java","text":"package com.example.checkout;\n\npublic class Checkout {\n    public record Message(String text) {}\n\n    public String handle(Message message) {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"},{"path":"src/main/java/com/example/checkout/Cart.java","text":"package com.example.checkout;\n\n/** What is in the basket. */\npublic class Cart {\n}\n"}],"rules":{"namespace":"package","imports":["import"],"quoted":false,"defines":["class","interface","record","enum"],"manifest":{"opens":"<dependencies>","closes":"</dependencies>","begins":"<artifactId>"}}},"outcome":"FOLLOWED","check":{"status":"FOLLOWED","symbol":"Cart","file":"src/main/java/com/example/checkout/Checkout.java","definition":"src/main/java/com/example/checkout/Cart.java","line":3,"code":null}}
    #@case {"label":"A name nothing defines","given":{"project":"checkout","language":"java","namespace":"com.example.checkout","manifest":"pom.xml","file":"src/main/java/com/example/checkout/Checkout.java","symbol":"PlaceOrderClient","files":[{"path":"pom.xml","text":"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<project xmlns=\"http://maven.apache.org/POM/4.0.0\">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.example</groupId>\n  <artifactId>checkout</artifactId>\n  <version>1.0.0</version>\n  <properties>\n    <maven.compiler.release>21</maven.compiler.release>\n  </properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter</artifactId>\n      <version>3.4.1</version>\n    </dependency>\n  </dependencies>\n</project>\n"},{"path":"src/main/java/com/example/checkout/Checkout.java","text":"package com.example.checkout;\n\npublic class Checkout {\n    public record Message(String text) {}\n\n    public String handle(Message message) {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"}],"rules":{"namespace":"package","imports":["import"],"quoted":false,"defines":["class","interface","record","enum"],"manifest":{"opens":"<dependencies>","closes":"</dependencies>","begins":"<artifactId>"}}},"outcome":"UNRESOLVED","check":{"status":"UNRESOLVED","symbol":"PlaceOrderClient","definition":null,"line":null,"code":"NAME_NOT_DEFINED"}}
    #@case {"label":"A file the project lacks","given":{"project":"checkout","language":"java","namespace":"com.example.checkout","manifest":"pom.xml","file":"src/main/java/com/example/checkout/Missing.java","symbol":null,"files":[{"path":"pom.xml","text":"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<project xmlns=\"http://maven.apache.org/POM/4.0.0\">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.example</groupId>\n  <artifactId>checkout</artifactId>\n  <version>1.0.0</version>\n  <properties>\n    <maven.compiler.release>21</maven.compiler.release>\n  </properties>\n  <dependencies>\n    <dependency>\n      <groupId>org.springframework.boot</groupId>\n      <artifactId>spring-boot-starter</artifactId>\n      <version>3.4.1</version>\n    </dependency>\n  </dependencies>\n</project>\n"},{"path":"src/main/java/com/example/checkout/Checkout.java","text":"package com.example.checkout;\n\npublic class Checkout {\n    public record Message(String text) {}\n\n    public String handle(Message message) {\n        // Call a capability here.\n        return \"Nothing was done.\";\n    }\n}\n"}],"rules":{"namespace":"package","imports":["import"],"quoted":false,"defines":["class","interface","record","enum"],"manifest":{"opens":"<dependencies>","closes":"</dependencies>","begins":"<artifactId>"}}},"outcome":"UNREAD","check":{"status":"UNREAD","file":"src/main/java/com/example/checkout/Missing.java","code":"FILE_NOT_IN_PROJECT"}}
