@capability:converse-with-agent.v1
Feature: Work with SideFX's agent in a conversation
  As an engineer
  I want to ask, steer and stop the agent in one conversation, on any device
  So that I can follow its work, open what each line rests on, and pick it up where I left it.

  The Coding agent opens on New conversation. My conversations are its list in the shell. The catalogue keeps each conversation; this device keeps only my screen.

  Background:
    Given the input agent-conversation-press.v1
      | field          | type   | what it is                                                                  | schema                                                                 |
      | conversationId | string | The conversation open, as the catalogue names it; null for a new one.       | {"type":["string","null"],"maxLength":120}                             |
      | project        | string | The project whose page is open; null when none is.                          | {"type":["string","null"],"maxLength":120}                             |
      | text           | string | What the engineer wrote, up to 8000 characters.                             | {"type":"string","maxLength":8000}                                     |
      | attachment     | object | The file attached, by name, size and SHA-256; null when none is.            | {"type":["object","null"],"additionalProperties":false,"required":["name","digest","size"],"properties":{"name":{"type":"string","minLength":1},"digest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"size":{"type":"integer","minimum":0},"type":{"type":["string","null"]}}}                                             |
      | as             | string | Whether the message starts a turn, steers the running one or waits for it.  | {"type":"string","enum":["turn","steer","queue"]}                      |
    When Work with SideFX's agent in a conversation: admit what the engineer presses, and draw the conversation the catalogue keeps.
    Then it ends at one of its outcomes in agent-conversation-view.v1
      | outcome     | classification | what it means                                                                              | decided by |
      | DRAWN       | success        | The conversation shows every turn the catalogue keeps, and what the press changed.         | draw.status is "DRAWN" |
      | NOT_SENT    | failure        | The command was refused. Say why, and put the message back in an empty composer.            | draw.status is "NOT_SENT" |
      | UNCONFIRMED | failure        | The command was admitted and its result is unknown. Name the run, and send nothing again.  | draw.status is "UNCONFIRMED" |
      | UNREAD      | failure        | The conversation or the list could not be read. Say why, and keep the draft.               | draw.status is "UNREAD" |
    And it calls its providers
      | step     | provider                   | kind            | takes                       | spec                       | what it is asked for                                                       |
      | draw     | conversation-js            | module          | agent-conversation-press.v1 | agent/js/app.js            | Draw the conversation and turn each press into its command.                |
      | list     | list-agent-conversations   | capability      | agent-conversation-press.v1 | list-agent-conversations   | List the engineer's conversations and projects.                            |
      | read     | read-agent-conversation    | capability      | agent-conversation-press.v1 | read-agent-conversation    | Read one conversation whole.                                               |
      | follow   | follow-agent-conversations | capability      | agent-conversation-press.v1 | follow-agent-conversations | Send each change after the last one this screen had.                       |
      | keep     | keep-agent-attachment      | capability      | agent-conversation-press.v1 | keep-agent-attachment      | Keep the attached file once its bytes match its digest.                    |
      | send     | send-agent-message         | capability      | agent-conversation-press.v1 | send-agent-message         | Keep the message, and start, steer or queue behind a turn.                 |
      | stop     | stop-agent-turn            | capability      | agent-conversation-press.v1 | stop-agent-turn            | Stop the turn when its current step finishes.                              |
      | resume   | resume-agent-turn          | capability      | agent-conversation-press.v1 | resume-agent-turn          | Take a stopped turn up again.                                              |
      | withdraw | withdraw-agent-message     | capability      | agent-conversation-press.v1 | withdraw-agent-message     | Take a queued message back.                                                |
      | arrange  | arrange-agent-conversation | capability      | agent-conversation-press.v1 | arrange-agent-conversation | Archive, restore or move a conversation, and make a project.               |
      | evidence | run-reads                  | module          | agent-conversation-press.v1 | workbench/js/reads.js      | Read the run or declaration a line names. Reading admits no run.           |
      | declared | estate-circuits | platform | agent-conversation-press.v1 | /workspace/declarations/{digest} | Read the declaration a line names, and the circuits a run stands on. Reading admits no run. |
      | circuit  | sej-editor                 | module          | agent-conversation-press.v1 | sej-editor                 | Draw a run on its circuits, and a program a line names.                    |

  @scenario:open-page @providers:conversation-js,list-agent-conversations
  Scenario: Open the Coding agent
    Given the engineer is signed in
    When the engineer opens the Coding agent
    Then the app's bars, the list's place and the composer stand before anything is read
    And opening, switching and reloading send nothing

  @scenario:agent-panel @providers:conversation-js
  Scenario: Open and close the agent beside a conversation
    Given no project is open in the workspace
    When the engineer presses Agent in the shell
    Then the agent's panel opens beside the page
    And pressing Agent again closes the panel and keeps what was said

  @scenario:draw-conversation @providers:conversation-js,read-agent-conversation
  Scenario: Open a conversation
    Given the engineer has a conversation in the list
    When the engineer opens it
    Then the page shows each turn, what the agent did in it and how it finished
    And a turn still working shows Working and its seconds

  @scenario:name-unread-conversation @providers:conversation-js,list-agent-conversations,read-agent-conversation
  Scenario: See why a conversation could not be read
    Given the API refuses a read, doesn't answer or answers what its contract doesn't allow
    When the page would show the list or the conversation
    Then it names the code instead
    And the draft stays in the composer

  @scenario:conversation-address @providers:conversation-js
  Scenario: Return to a conversation by its address
    Given the first message of a new conversation was kept
    When the catalogue names the conversation
    Then the address names it, and reloading opens the same conversation

  @scenario:send-message @providers:conversation-js,send-agent-message
  Scenario: Send a message
    Given no turn is working
    When the engineer writes a message and presses Send
    Then the message stands as a turn at once, with SideFX working on it

  @scenario:keep-unsent-message @providers:conversation-js,send-agent-message
  Scenario: Keep a message that was not confirmed
    Given the engineer sent a message
    When the catalogue refuses it or its result stays unknown
    Then the page says which, and puts the message back when the composer is empty
    And nothing is sent again until the engineer presses Send

  @scenario:hold-message @providers:conversation-js
  Scenario: Say why a message can't be sent
    Given the engineer wrote more than 8000 characters
    When the engineer presses Send
    Then the page says the message breaks its contract and where
    And the message stays in the composer
    And nothing is sent

  @scenario:command-absent @providers:conversation-js
  Scenario: Say when a command is not published
    Given the catalogue does not publish a command the page calls
    When the engineer presses what needs it
    Then the page says Not available yet and names the command

  @scenario:steer-turn @providers:conversation-js,send-agent-message
  Scenario: Steer the running turn
    Given a turn is working
    When the engineer writes a message and presses Enter
    Then the message waits beside the turn until the agent takes it in when its current step finishes

  @scenario:queue-follow-up @providers:conversation-js,send-agent-message,withdraw-agent-message
  Scenario: Queue a follow-up
    Given a turn is working
    When the engineer presses Queue
    Then the message is listed as queued for after this turn
    And Remove from the queue takes it back

  @scenario:answer-decision @providers:conversation-js,send-agent-message
  Scenario: Answer a decision the agent asks for
    Given the agent finished a turn on a decision
    When the engineer presses the answer it offers
    Then that answer is sent as the engineer's next message

  @scenario:stop-turn @providers:conversation-js,stop-agent-turn
  Scenario: Stop a turn
    Given a turn is working
    When the engineer presses Stop
    Then the turn says it is stopping when the current step finishes
    And the stopped turn offers Resume

  @scenario:resume-turn @providers:conversation-js,resume-agent-turn
  Scenario: Resume a stopped turn
    Given a turn is stopped
    When the engineer presses Resume
    Then the same turn works on from where it stopped

  @scenario:attach-file @providers:conversation-js,keep-agent-attachment,send-agent-message
  Scenario: Attach a file
    Given the engineer chose a file and the composer shows it
    When the engineer presses Send
    Then the file is kept first, by its SHA-256, and the message that names it follows

  @scenario:changed-attachment @providers:conversation-js
  Scenario: Refuse a file that changed after it was chosen
    Given the attached file changed on this computer
    When the engineer presses Send
    Then the page asks the engineer to choose the file again, and sends nothing

  @scenario:follow-live @providers:conversation-js,follow-agent-conversations
  Scenario: See changes from every device
    Given the same person has the conversation open on two devices
    When one of them sends a message
    Then the other shows it without a reload

  @scenario:reconnect @providers:conversation-js,follow-agent-conversations
  Scenario: Reconnect after a dropped connection
    Given the page was following the conversation live
    When the connection drops
    Then the page says Connection lost. Reconnecting… with the time of the last update
    And once it reconnects, it shows what it missed and says how many updates it recovered

  @scenario:read-earlier @providers:conversation-js
  Scenario: Read an earlier line while the agent works
    Given the engineer scrolled up to an earlier line
    When more lines arrive
    Then the line being read stays where it was
    And Latest returns to the end

  @scenario:open-evidence @providers:conversation-js,run-reads,sej-editor,estate-circuits
  Scenario: Open what a line rests on
    Given a line names a program, a declaration or a run's result
    When the engineer opens the line
    Then the page shows it, read from that run or that digest
    And one that can't be read says why

  @scenario:open-run-circuit @providers:conversation-js,run-reads,sej-editor,estate-circuits
  Scenario: Open a turn's run on its circuits
    Given a turn was admitted as a run
    When the engineer opens The run's circuit
    Then the circuit lights each step as the run works, and stands complete when it ends
    And pressing a circuit in it opens that circuit in Maintenance at this run

  @scenario:repair-in-conversation @providers:conversation-js,sej-editor,send-agent-message
  Scenario: Approve a repair of a program in the conversation
    Given the repair agent proved a repair of a program not declared yet
    When the engineer approves it in the Agent dock
    Then the approved edits are sent as the engineer's message, for the next revision

  @scenario:archive-conversations @providers:conversation-js,arrange-agent-conversation
  Scenario: Archive several conversations
    Given the engineer selected conversations in the list
    When the engineer presses Archive
    Then they leave the list at once, and Undo restores them
    And one the catalogue doesn't keep archived returns to its place, with the reason

  @scenario:arrange-conversation @providers:conversation-js,arrange-agent-conversation
  Scenario: Move a conversation to a project
    Given a conversation and a project are in the list
    When the engineer moves the conversation to the project
    Then the project lists it, on every device

  @scenario:keep-place @providers:conversation-js
  Scenario: Return to where I was reading
    Given the engineer left a draft, open lines and a place in a conversation
    When the engineer returns to it on this device
    Then the draft, the open lines and the place are as they were

  @scenario:sign-in-again @providers:conversation-js,list-agent-conversations,read-agent-conversation
  Scenario: Sign in again without losing the draft
    Given the session ended while the engineer was writing
    When the same person signs in again
    Then the draft is still in the composer, and the list and the conversation are read again

  @scenario:export-conversation @providers:conversation-js
  Scenario: Export a conversation
    Given a conversation is open
    When the engineer presses Export this conversation
    Then conversation.md downloads with every turn the page read

  @scenario:take-script-to-project @providers:conversation-js
  Scenario: Take a script to a project's code
    Given the agent wrote a script in the conversation
    When the engineer presses Add to a project's code and chooses the project
    Then the project opens with the script added at the name the engineer gave it

  @scenario:review-fixture @providers:conversation-js,send-agent-message
  Scenario: Ask for a review of a fixture
    Given a circuit's fixtures handed the page a review request
    When the page opens
    Then the composer holds the request, and nothing is sent until the engineer presses Send
    And the draft of the engineer's own new conversation is untouched

  @scenario:review-elsewhere @providers:conversation-js
  Scenario: Open what the address names before a review request
    Given an address holds a review request and also names a conversation, a project or a view
    When the page opens
    Then what the address names opens as this device left it
    And the composer doesn't take the review request
