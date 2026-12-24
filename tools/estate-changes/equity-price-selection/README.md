# A resolved binding decides the equity price

Status: dated record, 2026-12-24, subordinate to `docs/sla/`.

`resolve-equity-market-price-evidence` asks three bindings for a price, in turn. Its select steps are step 10
(`select-equity-price-route`) and step 15 (`select-finance15-price-route`). Each one read its own binding's answer
whenever that binding's exchange completed. When the answer lacked a required field, the step answered
`NATIVE_MARKET_PRICE_TESTIMONY_REJECTED`, even if the evidence before it had resolved. In run `46ebb529`, real-time1 had
resolved AAPL at $345.02, but finance15's answer lacked one field. The person was told there was no quote.

## The rule

Where a select step answers its own rejection, it now answers the evidence before it if that evidence resolved.
Otherwise it answers its rejection. Nothing else changes:
- a binding that resolves still decides;
- a step whose exchange did not complete still passes on the evidence before it.

Every answer that resolved before the change resolves the same way after it. `selection.mjs` applies the rule to the
served configuration. Nothing in it is written by hand.

`resolve-equity-market-price-evidence-v2` served the same two select steps, so it gets the same revision. Its exchange
builders skip a binding once the evidence before it has resolved. A later binding there is asked only when nothing
before it resolved, so on `-v2` the guard changes no reachable answer today. The revision makes `-v2`'s select steps hold
the rule themselves, identical to v1's again.

## Evidence

- **Cases.** `selection.test.mjs` runs both capabilities' select steps through the shared SEJ engine. The inputs are the
  ones the kernel hands over, and the evidence comes from runs `46ebb529`, `ff0e76bd` and `c5141825`.
  - Run with `node --import ./tools/frontend-kernel/register.mjs --test tools/estate-changes/equity-price-selection/selection.test.mjs`.
  - With `SELECTION=served`, the three cases a rejection used to decide fail, and the other seven pass.
  - The passing cases reproduce the retained runs' answers exactly.
- **Applied.** Each change was applied from Maintenance's Run it on `apply-declared-change`, as `model-replace-port-configuration`
  in the capability's namespace. Each one ended `COMMITTED` with `port_configuration_replaced`:

  | Capability | Port | Run | Port version |
  | --- | --- | --- | --- |
  | v1 | `select-equity-price-route` | `f1788d7d` | 19044 → 22283 |
  | v1 | `select-finance15-price-route` | `461807fb` | 19048 → 22284 |
  | `-v2` | `select-equity-price-route` | `31adba18` | 19032 → 22285 |
  | `-v2` | `select-finance15-price-route` | `c7a48417` | 19036 → 22286 |

- **Read back.** After each change, `read-capability-operations` was read through Maintenance.
  - It served exactly the revised configuration: `sha256:a9791af4…` for step 10 and `sha256:05aa2b14…` for step 15,
    each over its JSON text.
  - The other 13 ports of each capability were unchanged.
  - Both capabilities' digests (`d7962ce1…` and `5b1685a8…`) did not move.
- **Kernel.** Project code's Stock Price page ran `-v2` for MSFT (`3b81a96c`, $466.63) and AAPL (`f45595dd`, $345.67).
  Both ended `PRICE_SHOWN`. In each run, the execution graph the kernel captured holds the guard in both select steps.
  - No v1 run followed the revision. Maintenance's Run it draws v1 as taking no input, and the Stock Price page now
    calls `-v2`.
  - That v1's kernel runs its revision is inferred from the same writer reaching the kernel for `-v2`. No v1 run has
    shown it.
- **Not checked through a kernel.** No kernel run has executed the original failure: a completed exchange with an
  incomplete answer after a resolved one. Live providers can't produce it on demand. The engine cases are its evidence
  until a Maintenance fixture with the exchanges mocked runs it.

## Restore

`node tools/estate-changes/equity-price-selection/selection.mjs tools/estate-changes/equity-price-selection/served.json <dir>`
writes each port's `apply` change and its `restore` change. A `restore` change returns the served configuration through
the same Run it.
