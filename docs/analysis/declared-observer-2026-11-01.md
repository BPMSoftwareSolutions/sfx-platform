# Signed-in observer acceptance, November 1, 2026

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](../sla/product-contract.md) and [platform SLA](../sla/product-sla.md) govern current behavior.

Response to the [API team's platform inventory](https://github.com/BPMSoftwareSolutions/sfx-api/blob/12f0cfc/docs/sfx-platform-improvements.md)
and its [A1–A6 protocol](https://github.com/BPMSoftwareSolutions/sfx-api/blob/12f0cfc/docs/request-sfx-platform-live-observation.md).
This was a one-time diagnostic on the published staging web and API. The frontend served
`6d4092f08eb41c599d48c418e4d012d96ded56fb`. The native observer was the source
Electron app with a verified user session. The CLI ran under Linux Node inside an
Ubuntu WSL2 VM with its own HTTPS connection, using a separate acceptance-account
session. Both operating systems ran on one physical Windows PC. Two physical devices
and app-only machine authentication were outside this check.

All three subscribers reported `x-observer-instance: 2d290f9e-b6ea-431c-96ed-eabf0649d340`.
R1 was `ec577b9d-76e0-ef37-3494-54f02ea6970f`. R2 was
`5f6bd214-405e-9c8d-0a7f-eb56e3c4c2be`. Both invoked the requested
`verify-password-derivation` capability and returned `MATCHES`.

| Step | Observation |
| --- | --- |
| A1 | Signed-out `GET /events` returned 401 `SIGN_IN_REQUIRED`. |
| A2 | Signed-in Edge Explorer opened `GET /events` on its own and received HTTP 200, `text/event-stream` and the instance above. |
| A3 | With Explorer already connected, the Linux CLI admitted R1. Explorer received 43 records including `run-start` at sequence 126, `graph:verify-password-derivation` and `run-end` at 167. Its displayed run matched R1, exit 0, 14 cell and 13 edge observations. |
| A4 | In a fresh Explorer view with no run ID, **Replay latest run** opened `/events?run=current&graphId=graph%3Averify-password-derivation`. Its 42 records were exclusively R1, sequences 126–167. Explorer finished 1.253 seconds of replay. The separate `run.admitted` record precedes the selected start. |
| A5 | The Linux CLI admitted R2 with Estate already connected. Estate showed `verify-password-derivation`, R2 and `Outcome returned`; the channel reached cursor 210. Observer pages submitted zero runs. |
| A6 | Desktop Explorer received all 43 records of R1 and displayed the same cell/edge counts. Replay opened the selected stream and entered the 1.253-second replay with exactly the 42 R1 records. |

For the isolation check, a separate signed-in selected subscription stayed open across
R2. After the unrestricted subscriber received R2's end and the selected subscription
sent another keepalive, it still contained only the 42 records for R1. Its run, event
and channel keys matched the declared run ID, cursor, observer instance and sequence.
Both temporary sessions were revoked. These observations establish delivery and
selection. They do not measure the delay from execution to on-screen activity.

The updated CLI evidence check, run-event stream check and independent delivery check
all passed for R1. Earlier signed-in operational evidence includes OV3 replay of
`afe6db89-b6c1-dc13-08de-edafca5a31ba` and the four execution traces of
`08040e33-768b-4622-ada4-efe1591d585f` on the Estate canvas.

The corrected desktop MSFT acceptance independently observed run
`1f5ab2b6-46bb-3ebc-775a-8ea1b71cf8bf` through its authenticated loopback gateway.
It retained 120 events and failed at the execution boundary on the recorded exit 1.
The first captured cell failure was `read-vault-credential.open` (cursor 72).
The successful equity-child scenario remains unqualified.

## Inventory corrections and remaining work

P2/P4/P7: live acceptance and normal fixtures use current event IDs. Observer delivery
matches the bare `api.runId`; retained-flight channel records use `sfx-api:<run>`.
Historical readers still accept previously stored event IDs. P3: the old evidence
reader and durable-restart helper had no tracked callers. The Estate/browser tools
cited in the inventory import the active acceptance module and remain in use.

P5/P6: signed-in provider-by-ID inspection for `ScenarioKernel.NodePlatform` returned
200 `provider-inspection.v1`, status `READ`. The proposed bound selection and
project snapshot paths both returned 404 `OPERATION_NOT_DECLARED`. The platform
requirements are in [the requested read contracts](../declared-workspace-reads.md).
