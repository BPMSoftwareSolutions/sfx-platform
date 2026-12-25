# Repair plan for mp3-editor and future imports

## Three separate decisions

The page reader asks whether the module graph can load. The page policy asks whether each operation can run with the selected browser capabilities. The scenario resolver asks whether a user action owns the behavior and the required cases prove it. Passing one check leaves the other two open. Run all three checks independently so that the first reader error never hides the rest of the work.

## Start with js/state.js

The original entry is `js/main.js`. The prepared candidate has eleven imported modules plus `js/media.js`. Its 251 import bindings match module digests and declared exports. The prepared import graph has no cycle. Two libraries, `js/state.js` and `js/helpers.js`, lack a page controller. The reader checks `controller.module` while linking dependencies and later requires an entry for each port. The candidate therefore stops at `js/state.js` before a full page policy scan.

| What was measured | Result |
| --- | --- |
| `js-state-state / answer` | One generated operation. Its initial object matched all 43 observed leaf values, including empty collections. |
| `js-state-min-segment-seconds / answer` | One generated operation returning 0.15. |
| Direct rejected sites inside the state library | Zero. There are 13 declaration bindings to this library. |
| Rejected uses in consumers | 458 imported reads of `state` and seven of `MIN_SEGMENT_SECONDS`. These 465 sites are part of the 786 rejected `imported` actions. |
| Helpers | Four exports, 15 steps, 11 import bindings and zero direct rejections. Five debug cases matched clamp, time, timecode and escaping results. |

### First repair ticket

1. Reproduce the missing controller and inspect `js/audio.js`, prepared line 20, `js-audio-ensure-audio-context`, `imported-1`. Its `embody` request asks for the imported name `state`. The next step, `read-2`, asks for `audioContext`. These are different policy checks.
2. Resolve the export by source digest, exported name and consuming port. Materialize one project-instance state value. A constant can be an immutable input. A mutable object must retain shared updates and isolation between editor instances. Require declared initialization order and a clear result for missing, stale or cyclic dependencies.
3. Generate a supported representation through the project compiler. Carry the old source, range and operation identity to the new expression or declared port. If the available page target cannot express the required sharing, return the precise missing contract and keep the candidate. Never invent a controller entry or widen a permission to make a gate pass.
4. Exercise two independent readers. Set a selection through the timeline and consume it through Add Clip. Check both sides of 0.15 seconds, an edit followed by save and restore, and a second editor session with clean values. Repeat initial load, including the pure helper library.
5. Re-index the entire revision. Show which of the 465 sites disappeared, remain or changed reason. Check the downstream read independently. Attach original and replacement evidence, rerun the affected scenarios and verify unrelated bindings and operations are unchanged.

**Narrow first success.** After reopening, an engineer can select the exact failed import, see the changed expression and observe that an edit made in one module is visible in another. The next unresolved operation remains visible. A passing initializer alone would miss broken state sharing.

## What the 2,599 count measures

The retained assembly process inspected every generated provider step, including sources the runtime might never call. A site is rejected if its provider differs from `embody` or its request fails the restricted page policy. Checks include action, allowed member or operator and waiting behavior. The inventory contains no waiting-field failures. These are **static sites**, independent of how often an event fires.

| Page check | Sites | Repair approach |
| --- | --- | --- |
| Pure operations | 2,672 | Preserve and compare expression behavior. |
| Provider calls that passed the structural page check | 1,623 | Exercise actual receivers, events, argument shapes and outcomes. |
| Disallowed member or operator | 1,757 | 1,101 reads, 313 writes, 169 methods, 120 statics, 31 operators and 23 globals. Distinguish state expressions from device operations. |
| Action absent from the restricted profile | 822 | 786 imported, 11 create, 11 repeat, six construct, three pattern, three effect, one apply and one predicate. |
| Provider outside the page contract | 20 | 11 timer and nine exchange calls. Resolve timing and asynchronous I/O explicitly. |
| **Total** | **6,894** | **2,599 rejected.** Passing a structural check establishes no execution credit. |

| Module | Circuits | Steps | Rejected sites | Async entries |
| --- | --- | --- | --- | --- |
| js/measures.js | 74 | 1,708 | 742 | 0 |
| js/main.js | 71 | 1,578 | 470 | 2 |
| js/audio.js | 33 | 868 | 435 | 4 |
| js/segments.js | 16 | 467 | 194 | 0 |
| js/project.js | 20 | 497 | 184 | 1 |
| js/timeline.js | 11 | 367 | 168 | 0 |
| js/waveform.js | 21 | 437 | 151 | 0 |
| js/metadata.js | 22 | 410 | 142 | 0 |
| js/elements.js | 100 | 498 | 98 | 0 |
| js/media.js | 7 | 47 | 15 | 0 |
| js/helpers.js | 4 | 15 | 0 | 0 |
| js/state.js | 2 | 2 | 0 | 0 |
| **Total** | 381 | 6,894 | 2,599 | 7 |

The largest concentrations are `js-audio-load-file` with 115 sites, `js-elements-initialize` with 98 and `js-measures-render-measure-draft-panel` with 97. Fix reusable rules and rescan all consumers. Site counts describe scope, not promised reductions.

## Repair the next families

| Work | Candidate transformation | Evidence required |
| --- | --- | --- |
| Import and pure computation | Replace compatible constant reads, library calls and data transformations with rule-generated expressions. Preserve nulls, numeric behavior and evaluation order. | Missing export, stale digest and changed value refuse reuse. Original and SEJ agree on boundary cases. |
| State, DOM and controls | Route state reads and updates through declared data contracts. Treat DOM handles separately. Express supported view changes as declarative updates. | Verify selection, focus, event order, text escaping, labels and redraws. A permitted method name can still fail for the actual receiver. |
| Async and timers | Separate starting an action, observing its completion and rendering success, cancellation or failure. Correlate events to the initiating project and call. | Complete in reverse order, cancel while decoding, reload after failure, discard stale completions and stop orphan timers. |
| Browser and media effects | Inspect compatible declared access to files, audio, waveform drawing, clipboard and encoding. Bind only reviewed contracts. Keep binary payloads behind authorized references. | Real permitted access, denial, unavailable encoder, cleanup, output bytes, channel order, waveform comparison and long recordings. |

**Additional reader gate.** Seven controller entries are asynchronous. They are `audio.load-file`, `audio.play-source`, `audio.export-arrangement-as-mp3`, `audio.preview-arrangement`, `main.on-line-202`, `main.on-line-221` and `project.parse-project-file`. They overlap the same source set. Do not add seven to 2,599. The page reader also checks authority, source identities, imports and entry shape. Keep each diagnostic separately.

**Feasibility boundary.** The restricted project profile and the broader controller used for an earlier local comparison have different permissions. A backend declaration cannot itself grant browser device access. If no existing declared surface can perform the required effect, record the missing request, result and execution target. Preserve working steps and leave the affected scenario open. Do not use arbitrary JavaScript, a permissive controller, an implicit network call or a fake successful fixture.

## Recognize the correct handoff

The outer `transform-agent` reads the project, invokes `transform-propose-project-scenarios` and answers. The command has eight declared operations. Some operations prepare calls. The trace can contain more than eight events.

| Operation | Evidence to inspect before moving on |
| --- | --- |
| derive | Input revision, entry, files, SEJ ports and source identities agree with the verified reading. |
| observe | Derived project events carry actual triggers, reachability and guards. |
| bind | A requested obligation links to a current action and content-bound ranges. |
| resolve | The child returns a checked binding or a named rejection. The observed partial path bound initialize. |
| infer | Reviewed declarations, discriminating cases and retained choices support each action. Missing evidence remains explicit. |
| account | Compare chosen obligations with every step using the checked resolutions. The observed partial branch returned 0 claimed and 6,894 remaining. |
| word | Preserve feature wording, identity, evidence and explicit gaps. |
| answer | Retain a partial checkpoint or issue the full proposal. The parent separately validates the revision, digests and result contract. |

The home for project-specific files is the project. The shared Transform Agent must load a reviewed plan by verified references. It cannot treat a caller's self-reported totals, a success flag or a model recommendation as proof. Require scope, current ranges, trigger facts, decisions, resolved cases and a complete relationship to the emitted assembly. No hidden project-name switch is acceptable.
