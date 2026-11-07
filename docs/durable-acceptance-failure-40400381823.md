# Durable acceptance failure 40400381823

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

**Gate fix deployed and verified:** PR #49 was accepted in
[run 40406245924](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40406245924).
The fresh browser run retained 2,514 events, 13 graphs and its output across a
confirmed restart, with identical digests, no browser errors and zero new
admissions. All eight critical gates passed.
[Final accepted receipt](evidence/three-kernel-accepted-40406245924.json).
The history endpoint issue remains separately open as X15.

The three-kernel acceptance passed in
[run 40400381823](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40400381823):
C#, Python, Node `SATISFIED`, and Node `NOT_SATISFIED`, all with completed
injected-provider testimony. The release later failed the durable gate and
rolled back successfully.

## Exact failing condition

`verify-durable-restart.mjs:41` expected HTTP 200 from
`GET /api/circuit/v1/session/runs` and received 503. This is the owner's complete
history list, not the saved run's state, events, graph, or output.

Before that assertion, the browser had successfully signed in after restart,
returned to the original run URL, and displayed that run as completed. Before
restart its persisted snapshot contained 2,514 events and 13 graphs.
The failing test did not reach its full byte-comparison step.

## Reproduction and evidence

[Durable evidence](evidence/durable-acceptance-40400381823.json) retains the
kernel receipt, failed gate/process diagnostics, rollback, authenticated read
reproduction, and successful point-read/browser proofs. Credentials were
supplied in memory and were not retained.

The same reads against the restored, previously accepted release returned:

| Read | Result | Elapsed |
| --- | --- | --- |
| Same owner's full history | 503 `EVIDENCE_UNAVAILABLE` | 10,249 ms |
| Exact saved run | 200, completed, persistence complete | 367 ms |
| Exact run's complete event/graph/output snapshot | Identical to before restart | 1,914 ms |

The history failure therefore also occurs on the previous accepted image; it
is not evidence of a three-kernel regression or lost capture.

The platform evidence transport has a 10,000 ms timeout. The observed duration
is consistent with that bound, but the route discards the underlying transport
error. Neither the original response body nor a SQL execution plan was retained,
so the exact SQL wait or execution cause is not established.

The authoritative DAL migration `identity/sql/migrations/002-run-evidence.commit.sql`
defines `evidence.list_runs` as all rows for the principal, ordered by admission
time, joined to completion status. It has no paging or row limit. The checked-in
indexes do not establish a principal-leading history access path. This is a
concrete scaling concern, not proof of the production query plan.

## Platform correction

Durability acceptance now checks the exact known run using the existing
session-authorized retained-run routes. It retains the changed-boot assertion,
real browser sign-in/return, complete capture, every event/graph/output digest,
rendered evidence, default view, no browser errors, and zero new admissions.

The full-history query is removed from this release transaction because its
cost grows independently of the one execution being accepted. No retry, longer
timeout, authorization bypass, or fallback to current-process admissions was
added. The public history endpoint still reports its failure.

The corrected complete browser verifier passed against the actual retained run
after rollback. This used local Playwright 1.62.1 / Chromium revision 1234 against
restored Azure, not a local full stack or a new candidate acceptance. Focused
portable verification, identity/session, and evidence-transport checks passed.
A fresh deployment remains required for the final release receipt.

## Separate request: bounded history

X15 tracks the product history endpoint. The owning DAL/provider work should
establish the production query/wait cause, implement a bounded paginated history
contract and appropriate access path through a migration pair plus regeneration,
and expose safe timeout diagnostics. The platform can then consume that contract.
This request does not authorize editing generated DAL or live SQL from the
platform repository.
