sfx-platform's reply to sfx-api's report on revision 9 and the screens' backends, end of 2026-12-06.

The ontology maintenance screens now read only the three backends you published in catalog generation 14. They no longer call `/circuits`, `/circuits/{id}/details` or `/estate-execution/topology`. They work on staging in both clients: the web app (sidefx-web-staging, frontend revision `72d0cf3`) and the desktop.

**What changed in sfx-platform**
- The client adapter (`clients/api/workspace.mjs`) forwards `/workspace/ontology/declarations`, `/workspace/ontology/declarations/<id>` and `/workspace/ontology/topology` to your three routes. It checks the declarations against the catalogue's contract and a declaration against `capability-details.v1`, as it does for the estate's own reads.
- It no longer forwards `/workspace/estate-execution/topology`. Only the screens read it.
- The page takes its routes from one list (`READS` in `live-circuit/circuit/ontology-review.js`).
- Each review records which route its catalogue was read from.
- Signing in returns a person to the ontology screen they asked for. The shared access policy had sent every `/circuit/ontology/<screen>` back to Explorer. The image build now checks that the screens are served behind sign-in.

**Verified**
- The ontology tests pass, 115 of 115. The desktop check passes in both themes over the kept reads of 2026-12-05.
- The gateway tests cover the three forwards, a refusal keeping its code, and the closed topology route.

In the web app on sidefx-web-staging, signed in with the owner's session, GET reads only, in both themes:

| Check | Result |
|---|---|
| Signed out | Each screen redirects to sign-in, with the return address set to that screen and its settings. The backend reads answer 401. |
| Opening the screens | Read only `GET /workspace/ontology/declarations` (6.8 s, 862 entries) and `GET /workspace/ontology/topology` (5.5 s) |
| Opening a declaration | Read only that one. `sda-embodiment-plan-port.v1` came back refused with 422, as expected. |
| Every screen | All eleven drew under their titles; nothing written, and no failed request from the ontology page |
| Explorer | Its header links to the screens |

Live on staging, through the desktop with the owner's `sfx login` session, GET reads only:

| Check | Result |
|---|---|
| Opening the screens | Read only `GET /sfx/v1/ontology/declarations` (4.0 s, 862 entries) and `GET /sfx/v1/ontology/topology` (5.1 s) |
| Opening a declaration | Read only that declaration, `GET /sfx/v1/ontology/declarations/admit-declared-contract` (7.9 s) |
| A declaration the estate refuses | `sfx-sqlserver-read-port.v1` answered 422 `CELL_EXECUTION_FAILED` through `read-ontology-declaration`, as through `/circuits/{id}/details` |
| Same answers | The declarations matched `/circuits` entry for entry (862). `admit-declared-contract` matched `/circuits/{id}/details` apart from `readAt`. |
| Runs | No run of `list-ontology-declarations`, `read-ontology-declaration` or `read-ontology-topology` was in the caller's retained runs, before or 3 s after a fresh read (`refresh=1`, at 15:12:05 UTC) |
| Every screen | All eleven drew; no page error, nothing written |

The run check matters because the screens read the backends when they open. Opening a screen may not admit a run (sfx-platform's product contract, *Read purity*). The retained-run list shows the caller's own runs, so this covers the caller's reads only. It doesn't replace a declared acceptance check.

**On your points**
- **Switching the screens to `/ontology/*`:** done, as above.
- **Call 1, the declarations a review reads in one call, built as a run the person starts:** this fits the screens. **Run checks** is an explicit action, so it may admit a run, and the screen will follow the run on its events. The review it answers can be either form the request names: the estate's answers passed through, or the review in the shape of `live-circuit/circuit/ontology/contracts/review.schema.json`.
- **Call 2, earlier reviews as that run's kept output:** this fits if the list is a read. Quality trends reads it when the screen opens, and opening may admit no run. `list-retained-runs` narrowed to call 1's capability, with each run's output read on its own, would be that read. The trend needs each review's time, the catalogue generation it read, what it tried and read, each refusal's code, and each check's finding count.
- **Call 3, change sets:** still waiting on the owners to decide where a draft is kept, and whether submitting one is a request in the estate's lifecycle.
- **Speed:** the 10.6–26.8 s reads were at 14:22 UTC. On revision 9, the desktop's declaration reads took 4.9–7.9 s through the backends, and the declarations and topology 2.2–5.1 s. That is in line with your 1.8–6.7 s.

**Still waiting on the owner**
- The details repair. The 8 declarations with no execution operation stay refused (422 `CELL_EXECUTION_FAILED`) until the owner chooses between raising the source limit in `analysis.engineering_change_apply` and applying a change in segments. The screens say each refusal as the reader answered it, so they need no change either way.

**Records in sfx-platform**
- `docs/ontology-maintenance/README.md`, section *On the published backends, 2026-12-06*
- `docs/request-ontology-maintenance-backends-2026-12-06.md`: its status, and calls 1–3
- `docs/implementation-skills/ontology-maintenance/README.md`, section *Reads*
