# The frontend kernel: the record of its adoption

Dated record, from 2026-12-12. It is kept up to date as each step lands. The current guide is
[the frontend kernel skill](../implementation-skills/frontend-kernel/README.md), and the
[product contract](../sla/product-contract.md) governs through its row *Frontend kernel*.

The frontend kernel is adopted from the sfx-website frontend kernel design as it stood on 2026-12-12. Each adoption
commit's message names the design commit it was read at, and no file does. The design was read once, as the
specification, and written into sfx-platform's own source. From then on those files belong to sfx-platform and are
changed in place. Nothing in sfx-platform reads, imports, links or pins sfx-website.

The frontend kernel, `node-page`, is part of the SFX platform. It is not the SDA kernel. It follows the SDA kernel's Node
law by design, and never runs on, asks anything of or changes the SDA kernel.

[The request](../request-frontend-kernel-backends-2026-12-12.md) says where each need lands. Only `read-by-rule` is
another owner's.

## The steps

| Step | What | State |
| --- | --- | --- |
| 1 | The governing documents: the product contract's row *Frontend kernel*, `AGENTS.md`, the skill and its index row, the request and this record | Done, 2026-12-12 |
| 2 | The kernel and the two files' sources: `kernel.js`, the hosts embody, clock and timer, the operators, `node-page` in `kernels.json`, the thirteen sources from the kept scenes, parity and fixtures on sfx-platform's own files. Tests 1, 2 and 5 | |
| 3 | Frontend kernel, the view, from the kept evidence: Files, a file and Kernel, the words and look, the five panels, the dock's conversation lines, and the replay of both scenes. Tests 3, 4 and 8 | |
| 4 | `read-by-rule`, made from the Consumers view and activated with its fixtures passing; then the live verification of the reading | |
| 5 | The loop, live, with `ask-model` rounds held to `frontend-turn`; then the live verification of the conversion | |
| 6 | The replacement: `standIn`, the manifest, `boot.js`, both files removed, `circuit-runtime.js` through the stand-ins. Tests 6 and 9; then the live verification of the console | |
| 7 | The owner's local proof, then one push on the owner's word | |

## The two files, as sfx-platform holds them

The design read both files at these digests. sfx-platform's own files hold the same digests on 2026-12-12, so parity
runs on exactly the code the design converted:

| File | Digest |
| --- | --- |
| `live-circuit/circuit/navigation.js` | `sha256:a4906fcf06124cf93d609eb24b9192c682c46c8f15a83497b560e2436a877c2e` |
| `live-circuit/circuit/playback-clock.js` | `sha256:c3d0997c76ccd0cdd0e6f2a7965a7f53797e1f1f6dabb05c3cd3778b6f2a313b` |

## Mends parity asked for

Each mend is a revision of a file's SEJ, made where parity in the browser showed a difference. The design brought two:

- navigation's `entries` keeps the order the data declares;
- the clock's fraction operators keep floating time.

sfx-platform's files equal the design's, so parity has asked for no mend of its own yet.

## The kernels in every circuit

`sej/data/kernels.json` gains `node-page` and a profile for each of the thirteen hosts. It keeps the kernels it already
holds, Node, C# and Python. The design's set also has Java. sfx-platform's kernels document does not, and
`node-page` doesn't need it.
