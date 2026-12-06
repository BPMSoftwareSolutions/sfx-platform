# Ontology maintenance: integration status

Status note, end of 2026-12-06. It says where the integration stands and what each open item
waits on. [The dated record](README.md) holds the evidence. The
[implementation guide](../implementation-skills/ontology-maintenance/README.md) describes the screens.

## Where it stands

- **Built in both clients.** The eleven screens are at `/circuit/ontology/<screen>` in the browser
  and the desktop. The owner committed them in `29211bb`.
- **On their published backends.** The screens read only the three host capabilities sfx-api
  published for them (catalog generation 14, sfx-api `13ada6c`):
  - `GET /sfx/v1/ontology/declarations`;
  - `GET /sfx/v1/ontology/declarations/{id}`;
  - `GET /sfx/v1/ontology/topology`.

  The change that moves them there is in the working tree, for the owner to commit.
- **Verified.** The ontology suites and the desktop check pass over the kept reads. On staging,
  opening the screens read only the declarations and the topology. Opening a declaration read just
  that one, and a refused declaration kept its 422 and code. The backends answered the estate's own
  answers entry for entry. No page error was raised, and nothing was written.

## Open items

| Item | Waits on | State |
|---|---|---|
| The 8 declarations the details reading refuses | The owner's decision | The repair is written (sfx-embody `e20b676`, retained candidate `8a9358b4…`). The estate's change step refuses a source over 131,072 characters, and the repaired procedure is 286,292. Either raise the limit in `analysis.engineering_change_apply`, or add a way to apply a change in segments. |
| Reading the whole catalogue in one call ([call 1](../request-ontology-maintenance-backends-2026-12-06.md#1-the-declarations-a-review-reads-in-one-call)) | sfx-api | Offered: a run the person starts with **Run checks**. Today the checks read a sample of 68. |
| Earlier reviews for Quality trends ([call 2](../request-ontology-maintenance-backends-2026-12-06.md#2-earlier-reviews)) | sfx-api | Offered: call 1's run output, kept and listed. The trend reads the list when it opens, so the list must be a read. |
| Change sets ([call 3](../request-ontology-maintenance-backends-2026-12-06.md#3-change-sets)) | The owners, then sfx-api | Open: where a draft is kept, and whether submitting one is a request in the estate's lifecycle. |
| Moving the screens to the backends | The owner | In the working tree: the adapter, the controller, the engine's `READS`, the kept-read loader, the surface's words and the tests. |

## Notes

- **Speed.** A declaration read took 10.6–26.8 s alone earlier on 2026-12-06. On revision 9 the
  desktop's declaration reads took 4.9–8.0 s. sfx-api measured 1.8–6.7 s for its three backends.
- **Unrelated failure.** `experience-stream.test.mjs`, *the estate subscription displays the final
  output even while its summary read is pending*, fails with or without these changes.
