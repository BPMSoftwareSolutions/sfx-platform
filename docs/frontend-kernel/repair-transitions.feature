Feature: Repair an incomplete SEJ reading from retained rule evidence
  Scenario: An earlier failure teaches a shared rule
    Given a saved failed or partial reading and its first unmet condition
    When the profile declares the condition and the measured inputs again match
    Then compile the whole module with typed operations, checking the imported bindings
    And compare it with the original reading and run an independent success fixture for each circuit
    And save both reading identities, the rule, the policy digest and the evidence together
    And a new session must reject an altered rule, missing source or changed proof
  Scenario: Another module needs the same operation
    Given a passing example and a second measured file
    When their import graph, receiver, call or lifetime differs
    Then resolve the new binding from that file alone
    And require a fresh success before recording a transfer
  Scenario: Browser and language boundaries hold
    Then classes keep their receiver and generators suspend, delegate and resume in order
    And import cycles with an unconditional recursive call or an eager uninitialized value remain unresolved
    And a storage key, markup operation, code loader or frame outside its declared boundary is refused
