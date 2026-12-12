@capability:run-language-port @status:proposed-for-review
Feature: The host runs a file's function in the file's own language on each request, with no network
  As a capability that has to run code it was handed
  I want each request run on a kernel of the file's language, sandboxed
  So that what the code returned or raised comes back as data, and nothing it calls reaches outside

  The kernels' language port. Each request names the language, the module and its export, the digest the module is held to, the arguments and the answer every outside call gives; the port answers the runtime that ran it and what each request returned, raised or whether it timed out.

  Background:
    Given the input sfx-api-run-language-port.v1
      | field     | type   | what it is                                        | schema |
      | language  | string | The kernel language to run it in                  |        |
      | entry     | object | The module and the function it exports            |        |
      | digest    | string | The module's digest, which the kernel holds it to |        |
      | arguments | object | What the function is called with                  |        |
      | network   | string | none: nothing it calls leaves the sandbox         |        |
      | answers   | object | The answer each outside call gives                |        |
    When the module is run on a kernel of its language, sandboxed
    Then it ends at one of its outcomes in sfx-api-run-language-port-result.v1
      | outcome  | classification | what it means                                                                   | decided by |
      | ANSWERED | success        | The runtime that ran it and what each request returned, raised or timed out on. |            |
