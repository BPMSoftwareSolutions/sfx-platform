@capability:prove-capability-end-to-end.v1
Feature: Prove a frontend and a backend capability end to end on every kernel
  As an engineer
  I want to build a backend capability and a frontend capability that calls it, and prove them end to end on every kernel
  So that I know my capability runs the same in every language before anything depends on it.

  Both capabilities are built the way Build builds any software, and no model writes any of it. Each circuit’s SEJ is a program the kernels run as written: the program admitter holds every expression to the SEJ program contract and the profile its kernel pins, and refuses at its pointer an operator that profile leaves out. The engineer writes the backend’s database calls as SQL in the port’s recipe, and the adapter generator writes the port in each kernel’s language from the recipe, the port’s contracts and the database’s schema, by rules kept as data, every line credited to its rule. The binder binds each under its kernel, and the project editor shows it in colour. The fixture generator runs each boundary input the conditions and the seed rows give against a fresh database and keeps a fixture for each path, its answers recorded from that run, each named by the engineer. The scenario runner runs every fixture on each kernel the request names, each against a fresh copy of the database the fixture starts from, and keeps the outcome and the rows it left. The kernel comparer compares those runs at every pointer and names the first where two kernels differ. Every kernel runs the same SEJ, so a difference lies in the adapter of the kernel that differs, and it is mended by revising the rule that wrote it, never the file. The frontend’s feature names the backend capability as a provider, and the binder binds the backend’s port to the frontend’s slot, so the backend’s circuit is drawn inside the step that calls it. The frontend runs in the preview through the frontend kernel. An end-to-end run goes from the preview’s form through both circuits to the database and back, once with the backend on each kernel. The proof holds only on the revision it ran on.

  Background:
    Given the input end-to-end-proof-request.v1
      | field    | type   | what it is                                                | schema                                                                                                              |
      | revision | string | The working revision both capabilities are on, by digest. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                 |
      | frontend | string | The frontend capability, by its id.                       | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                                                |
      | backend  | string | The backend capability the frontend calls, by its id.     | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                                                |
      | kernels  | array  | The kernels the backend must run on, each by its name.    | {"type":"array","minItems":1,"uniqueItems":true,"items":{"type":"string","enum":["node","java","csharp","python"]}} |
    When Build a backend capability and a frontend capability that calls it, admit every expression by the SEJ program contract, run every fixture on every kernel named, compare the runs and run the two end to end.
    Then it ends at one of its outcomes in end-to-end-proof-result.v1
      | outcome  | classification | what it means                                                                                                                                                                                   | decided by                   |
      | PROVEN   | success        | Every fixture of both capabilities reaches its outcome on every kernel named, the kernels agree on every outcome and row, and every end-to-end run reaches the frontend’s outcome.              | compare.status is "PROVEN"   |
      | UNPROVEN | failure        | The contract refused a program, a provider has no implementation on a kernel, a fixture missed its outcome, two kernels differ, or an end-to-end run missed its outcome. Name which, and where. | compare.status is "UNPROVEN" |
    And it calls its providers
      | step     | provider               | kind       | takes                                                                                                                                                                                                                           | spec                   | what it is asked for                                                                                                                                         |
      | create   | sej-editor             | module     | sej-source, feature-spec, circuit-selection.v1, scenario-run.v1, debug-pause.v1, expression-projection.v1, program-admission.v1, kernel-comparison.v1, end-to-end-proof-result.v1, adapter-generation.v1, fixture-generation.v1 | sej-editor             | Show each feature, its SEJ, every kernel’s implementation and every kernel’s run side by side, in colour.                                                    |
      | compile  | compile-gherkin        | capability | working-project.v1                                                                                                                                                                                                              | compile-gherkin        | Write each feature’s SEJ scaffold by rule, the frontend’s step for the backend capability included.                                                          |
      | admit    | admit-sej-program      | capability | end-to-end-proof-request.v1, sej-source                                                                                                                                                                                         | admit-sej-program      | Admit every expression by the SEJ program contract and the profile its kernel pins, refusing at the first pointer it can’t.                                  |
      | adapt    | generate-adapters      | capability | sej-source, adapter-recipe.v1                                                                                                                                                                                                   | generate-adapters      | Write each port the project implements in every kernel’s language from its recipe, its contracts and the database’s schema, every line credited to its rule. |
      | bind     | bind-provider-port     | capability | sej-source, adapter-generation.v1                                                                                                                                                                                               | bind-provider-port     | Bind each provider’s implementation under each kernel, and the backend capability’s port to the frontend’s slot.                                             |
      | generate | generate-fixtures      | capability | sej-source, working-project.v1, scenario-run.v1                                                                                                                                                                                 | generate-fixtures      | Run each boundary input the conditions and the seed rows give on a fresh database, and keep a fixture for each path to an outcome.                           |
      | run      | run-scenario-circuit   | platform   | working-project.v1, sej-source, debug-session.v1, end-to-end-proof-request.v1, fixture-generation.v1                                                                                                                            | run-scenario-circuit   | Run every fixture on each kernel named against a fresh copy of its database, and run the two capabilities end to end.                                        |
      | compare  | compare-kernel-runs    | capability | end-to-end-proof-request.v1, scenario-run.v1, scenario-execution-result.v1                                                                                                                                                      | compare-kernel-runs    | Compare each run’s outcome and rows across the kernels and name the first pointer where two differ.                                                          |
      | project  | project-sej-expression | capability | sej-source                                                                                                                                                                                                                      | project-sej-expression | Write the backend’s circuit in each kernel’s language, each expression mapped to its pointer.                                                                |
      | draw     | ide-js                 | module     | sej-source, feature-spec, scenario-run.v1                                                                                                                                                                                       | ide-js                 | Draw each circuit from its SEJ with the kernel above each provider, the backend’s circuit inside the step that calls it.                                     |
      | display  | invocation-join        | module     | scenario-run.v1, run-output.v1, debug-pause.v1                                                                                                                                                                                  | invocation-join        | Show what each kernel answered and what the frontend’s user receives.                                                                                        |

  @scenario:write-backend @providers:sej-editor,compile-gherkin
  Scenario: Write the backend capability’s feature
    Given the project holds no capability yet
    When the engineer types the backend’s feature in the project editor
    Then the Gherkin compiler writes its SEJ, one step per database call

  @scenario:admit-backend @providers:admit-sej-program,sej-editor
  Scenario: Admit the backend’s SEJ by its program contract
    Given the engineer has written each request and condition in SEJ
    When the program admitter checks every expression against the profile the backend’s kernels pin
    Then the project editor marks every expression admitted

  @scenario:refuse-operator @providers:admit-sej-program,sej-editor
  Scenario: Refuse an operator the backend’s profile leaves out
    Given an expression uses an operator only the frontend kernel offers
    When the program admitter reaches that operator
    Then the project editor marks its pointer with the refusal and keeps the SEJ

  @scenario:generate-adapters @providers:generate-adapters,sej-editor
  Scenario: Generate the database calls in every language
    Given each database call is written as a query in the port’s recipe
    When the adapter generator writes the port in every kernel’s language
    Then the project editor shows each file with the rule behind each line

  @scenario:bind-database @providers:bind-provider-port,ide-js
  Scenario: Bind the database under every kernel
    Given the backend’s database steps are unbound
    When the binder binds the database provider’s implementation under each kernel named
    Then the circuit view shows every kernel above the database provider

  @scenario:read-implementation @providers:ide-js,sej-editor
  Scenario: Read the database call in each language
    Given the database provider is bound under every kernel
    When the engineer opens one kernel’s provider in the circuit view
    Then the project editor shows that kernel’s implementation of the call

  @scenario:generate-backend-fixtures @providers:generate-fixtures,sej-editor
  Scenario: Generate the backend’s fixtures from real runs
    Given seed rows fill the database and its port is bound
    When the fixture generator runs each boundary input against a fresh database
    Then the project editor shows one fixture per path, as recorded

  @scenario:run-every-kernel @providers:run-scenario-circuit,invocation-join
  Scenario: Run every fixture on every kernel
    Given each backend outcome has a fixture and the database it starts from
    When the scenario runner runs every fixture on each kernel against a fresh database
    Then the run overlay shows each kernel’s outcome and rows

  @scenario:find-divergence @providers:compare-kernel-runs,sej-editor
  Scenario: Find where two kernels differ
    Given one kernel reaches another outcome on a fixture
    When the kernel comparer compares the runs at every pointer
    Then the project editor shows each kernel’s value at the first pointer where they differ

  @scenario:repair-implementation @providers:generate-adapters,run-scenario-circuit
  Scenario: Repair the adapter rule that differs
    Given the difference comes from one kernel’s adapter rule
    When the engineer revises that rule and the adapter generator writes the adapter again
    Then the scenario runner finds every kernel at one outcome

  @scenario:prove-backend @providers:compare-kernel-runs,sej-editor
  Scenario: Prove the backend on every kernel
    Given every kernel ran every backend fixture
    When the kernel comparer compares their outcomes and rows
    Then the project editor shows every kernel agreeing on every fixture, by digest

  @scenario:prove-projection @providers:project-sej-expression,run-scenario-circuit
  Scenario: Prove the circuit written in each language
    Given every kernel agrees on every backend fixture
    When the language projector writes the circuit per language and the scenario runner runs it natively
    Then each file reads back and matches its kernel

  @scenario:write-frontend @providers:sej-editor,compile-gherkin
  Scenario: Write the frontend capability on the backend
    Given the backend capability is proven on every kernel
    When the engineer types the frontend’s feature in the project editor
    Then the Gherkin compiler writes its SEJ, one step calling the backend

  @scenario:bind-backend @providers:bind-provider-port,ide-js
  Scenario: Bind the backend capability into the frontend
    Given the frontend’s step for the backend is unbound
    When the binder binds the backend’s port to that step’s slot
    Then the circuit view draws the backend’s circuit inside that step with its kernels

  @scenario:run-frontend @providers:run-scenario-circuit,invocation-join
  Scenario: Run the frontend’s fixtures
    Given each frontend outcome has a fixture with the backend’s answer recorded
    When the scenario runner runs each fixture through the frontend kernel
    Then the run overlay shows each frontend outcome reached

  @scenario:run-end-to-end @providers:run-scenario-circuit,invocation-join
  Scenario: Run the two capabilities end to end
    Given the frontend runs in the preview and the backend on one kernel
    When the engineer submits the form in the preview
    Then the scenario runner runs both circuits and the run overlay shows what the user receives

  @scenario:prove-end-to-end @providers:run-scenario-circuit,compare-kernel-runs
  Scenario: Prove the end-to-end run on every kernel
    Given a run from the form to the database reached the frontend’s outcome
    When the scenario runner repeats it on the backend’s other kernels
    Then the kernel comparer finds the same answer and rows on each

  @scenario:proof-savings @providers:sej-editor
  Scenario: See what proving on every kernel saved
    Given the proof kept a record of each step
    When the engineer opens the comparison
    Then the project editor counts the work the rules did that nobody did by hand
