@capability:open-native-project.v1
Feature: Open a project in the engineer’s own language
  As an engineer
  I want to open and edit a project in the language I already use
  So that I can start from my own code and know which files are mine to change.

  A native project holds the engineer’s own source in Java, C#, Node or Python. The project opener opens one they have or writes a new one from a template. The language service reads each file by its language’s rules: its namespace, its imports and what the project depends on. An edit stays in the file until the engineer saves it, whichever project they look at in between. A circuit written in a language is a projection: it is read-only here and is edited as a circuit, never as source.

  Background:
    Given the input native-project-request.v1
      | field    | type   | what it is                             | schema                                                            |
      | project  | string | The project to open, by its id.        | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80} |
      | language | string | The language its source is written in. | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}              |
    When Open the engineer’s project in its own language and read what each file depends on.
    Then it ends at one of its outcomes in native-project-result.v1
      | outcome  | classification | what it means                                                                 | decided by                |
      | OPENED   | success        | The project is open and every edit the engineer made is as they left it.      | open.status is "OPENED"   |
      | UNOPENED | failure        | The project or its language can’t be read. The answer names the file and why. | open.status is "UNOPENED" |
    And it calls its providers
      | step    | provider                 | kind       | takes                                                                        | spec                     | what it is asked for                                                         |
      | open    | open-native-project      | capability | native-project-request.v1, native-source-context.v1                          | open-native-project      | Open the project, or write a new one from its language’s template.           |
      | read    | resolve-language-service | capability | native-project-request.v1                                                    | resolve-language-service | Read the file’s namespace, imports and dependencies by its language’s rules. |
      | project | project-sej-expression   | capability | native-source-context.v1                                                     | project-sej-expression   | Write a circuit in the project’s language, read-only.                        |
      | edit    | native-project-js        | module     | native-source-context.v1, native-project-result.v1, expression-projection.v1 | native-project-js        | Show each file, keep every edit until it’s saved and mark what’s read-only.  |

  @scenario:open-existing @providers:open-native-project,native-project-js
  Scenario: Open a project
    Given the engineer has projects in more than one language
    When the project opener opens the one they pick
    Then the code workspace shows its main file, ready to edit

  @scenario:read-context @providers:resolve-language-service,native-project-js
  Scenario: Read what a file depends on
    Given a source file is open
    When the language service reads it
    Then the code workspace shows its namespace and imports and what the project depends on

  @scenario:edit-source @providers:native-project-js
  Scenario: Edit your own source
    Given the file belongs to the engineer’s own project
    When they type in it
    Then the code workspace keeps the edit and marks the file unsaved

  @scenario:create-project @providers:open-native-project,native-project-js
  Scenario: Write a new project
    Given the engineer wants a project in another language
    When the project opener writes one from that language’s template
    Then the code workspace opens its main file

  @scenario:switch-language @providers:resolve-language-service,native-project-js
  Scenario: Look at other languages
    Given two more projects are in other languages
    When the language service reads each one the engineer switches to
    Then the code workspace shows the imports and packages that language uses

  @scenario:return-unsaved @providers:native-project-js
  Scenario: Come back to an unsaved edit
    Given a file was left with an edit nobody saved
    When the engineer goes back to its project
    Then the code workspace shows the edit as they left it

  @scenario:compare-projection @providers:project-sej-expression,native-project-js
  Scenario: Tell source from a projection
    Given a circuit can be read in the engineer’s language too
    When the language projector writes it
    Then the code workspace opens it read-only, apart from the source they edit

  @scenario:open-savings @providers:native-project-js
  Scenario: See what opening it this way saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
