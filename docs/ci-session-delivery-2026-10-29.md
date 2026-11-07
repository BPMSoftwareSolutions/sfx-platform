# Sign-in launch regression — 40942956791

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

The request was to diagnose the failed release and keep the correction simple
and deterministic. This was a regression introduced by PR #60, not an
intermittent smoke failure.

[The failed job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40942956791/job/123692012253)
ran `eb7d5c9981e0441d09f1fced862731fad358ca06`. Deployment health returned
200; the first sign-in returned **503** after 464 ms. No reader checks or
estate-retention fixture ran. The gate discarded the response body, so the
original artifact cannot establish its disposition. Rollback restored
`composite-19eaca6efe5c-40767996668-1` at 19:57:23.663Z.

PR #60 changed the shared `sfx.config.json` command to resident mode to avoid
Linux's argument-size limit. The pinned identity host also reads that command.
Its `KernelRun.cs` removes only `--stdin-envelope`, then appends `capability
observe ...`. Consequently it passed both `--resident-envelopes` and positional
operands. The exact pinned Linux kernel reproduced exit **2**, `USAGE_ERROR`:

> --resident-envelopes carries the commands; no positional operands are accepted.

The correction preserves the installed one-shot command. Both platform API
entrypoints call one shared `residentKernelDelivery` adapter, selecting stdin
only in the API. No SDA or provider source changes, new release gates, retries,
delays, or rollback changes are involved. The existing sign-in assertion now
retains HTTP status and bounded disposition under the `session` boundary,
without storing the private response or cookie.

Local verification used the release's exact SDA pin and C# kernel manifest on
Linux with Node 24.20.0. The fixed one-shot launch returned the real estate's
`hello-world-greeting.v1` result. The platform machine HTTP handler and resident
API completed all five estate capabilities on the previously authorized 2 MiB
fixture. Read-back returned `traceComplete: true`, cursor 1 and the same material
digest `67355c123ad6113451c07f6f822f52b1117d72f8b011589322039693aa9461b7`.
No host cache or private provider evidence route verified retention.

The existing portable-verification, composite-package, identity-session,
release-policy and release-commands checks passed; both packaged/local API
entrypoint controls passed. The package check covers the three target launch
configurations. This local execution proves the launch boundary and C# estate
round trip; it is not a claim of a full local browser login, three-target live
execution or a deployed acceptance pass. Those remain in the existing release
flow. The temporary encrypted bootstrap was removed after testing.

[Retained evidence](analysis/session-delivery-2026-10-29/manifest.json) links the
original artifacts, exact reproduction and local observed runs; the neighboring
JSON files contain the bounded results and run identities.
