# Remove the added state revalidation

Owner decision, 2026-11-09: remove the additional per-phase state revalidation;
do not tune its query or replace it with another runtime check.

In estate database **sidefx**, execute:

1. [01-remove-state-revalidation.sql](01-remove-state-revalidation.sql)
2. [02-readback.sql](02-readback.sql)

The first file removes two calls to `analysis.objective_loop_state_assert_v1`
and the validation key-list construction from the installed outcome-contract
controller. It adds no runtime code. It records the amended source using the
existing installation records and updates the existing profile's description.
Its revision comparison runs once during installation, not during requests.

Stored state, prior results, the reader/writer, model roles and capability
execution remain unchanged. The unused historical assertion procedure is left
in place; nothing invokes it from this controller. No new governance record,
workflow, provider, API or consumer change is introduced.

Expected readback: `EXACT_READBACK_PASSED_NATIVE_LATENCY_PENDING`, with
`contains_state_assertion_call = 0`. Do not rerun earlier installation packets.
Installation replay returns `ALREADY_APPLIED` without another effect.

The [two native runs and SQL plan](../../../docs/sla/agent-loop-verifications/2026-11-09-msft-latency/README.md)
identify the removed work. They remain failed observations against the owner's
under-15-second latency target. Source comparison proves the narrow removal;
it does not establish the new online latency.

The retained resume input identifies the original completed request. Resuming it
must preserve its result and time. A fresh online request is separately needed
to measure the full selection → arguments → capability → reply path; returning
an old result is not a fresh provider/latency test.

Offline maintenance: `node --import ./tools/frontend-kernel/register.mjs tools/estate-engineering/remove-state-revalidation/build.mjs`
and `node --test tools/estate-engineering/remove-state-revalidation/package.test.mjs`. The build runs as SEJ on the
frontend kernel, which the resolver starts.
