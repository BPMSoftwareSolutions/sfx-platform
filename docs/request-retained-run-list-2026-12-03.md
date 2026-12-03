# Request: publish a list of retained runs

Dated record, 2026-12-03. Addressed to sfx-api, which owns the API host's
declared interface.

Status, 2026-12-03: live on the staging API host since 20:13 UTC. sfx-api
declared it in `4a9693c` as `list-retained-runs`
(`GET /sfx/v1/retained-runs?capabilityId&before&limit`, `retained-run-list.v1`).
The identity database owner installed
`declarations/29-list-retained-runs.identity.sql`, and sfx-api released it as a
layer over the deployed image (`f58bd20`, image `sha256:dbc28dec…`). The
release record is `docs/azure-test-2026-12-03.md` in sfx-api. Explorer reads
the list through `GET /workspace/retained-runs`. On sidefx-web-staging that
route answered `retained-run-list.v1` with the owner's session. It refused
`limit=0` with 400 `RUN_LIST_QUERY_INVALID` before forwarding the request.
The API host answers out-of-pattern `limit` and `before` values with the
store's bounds, not a refusal.

## What Explorer needs

Explorer's estate home lists runs of every capability and replays any of them
on the capability that run executed (the
[product contract](sla/product-contract.md#invariants-enforcement-and-evidence),
*One observability surface*). The identity database retains every run with its
capability, namespace, admission and completion. The API host's live channel
supplies the runs that happen while the page is open. Runs from before that can
reach the list only through the API host.

## What the API host publishes

The `sidefx-api` interface declaration (1.0.0, `declarations/05-admit-run.sql`
in sfx-api) reads a run by its ID: `read-run` (`GET /sfx/v1/runs/{runId}`) and
`read-retained-run` (`GET /sfx/v1/retained-runs/{runId}`), with their event,
output, delivery and graph views. It declares no operation that lists runs. On
2026-12-03 the staging API host:

- returned `READ` for `GET /sfx/v1/retained-runs/9a0d4a0d-f2a4-474a-a568-360e0b41ce5d`,
  with `capabilityId` `request-capability-from-objective-v3` and `admittedAt`
  `2026-12-03T15:21:20.4644658Z`;
- returned `READ` for `GET /sfx/v1/runs/3bc1d113-208f-4f17-80f2-654d590d4df4`,
  a run the live channel no longer held;
- returned 404 for `GET /sfx/v1/runs` and `GET /sfx/v1/retained-runs`.

The declaration gives user callers `own-runs` visibility, and
`read-retained-run` takes the caller's principal as input.

## Request

Declare a read that lists the runs the identity database retains, newest first:

- across every capability, optionally narrowed to one capability;
- for each run: run ID, capability ID, namespace ID, admitted at, completed at
  and state, as UTC instants;
- paged by time window or cursor, so that older runs can be reached.

Until the read is published, Explorer lists the runs the live channel carries,
says that the retained list could not be read, and opens any retained run by
its ID.
