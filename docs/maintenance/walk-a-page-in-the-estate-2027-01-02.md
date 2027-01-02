# Walk A Page, decided by its feature and walked in the estate

**2 January 2027 · in progress**

Walk A Page opens any page, makes each step it is given in order and reads back what the screen showed. Every rule it applies is in two
canonical features. No module decides anything for it.

| What | Where |
| --- | --- |
| The walk: what it may be asked, its steps, and what it answers | [walk-a-page.feature](../../tools/page-circuits/features/walk-a-page.feature) |
| One step: what the screen offers, which control a name means, whether the step was made, and when to stop | [walk-one-step.feature](../../tools/page-circuits/features/walk-one-step.feature) |
| The provider behind the hosted browser | [hosted-browser-provider.feature](../../tools/page-circuits/features/hosted-browser-provider.feature) |
| The browser it drives on staging | [template.json](../../deploy/hosted-browser/template.json) |

[The earlier record](walk-a-page-2027-01-01.md) is history. It describes `walking.js`, which is gone, and a port that could not walk a page.

## How it works

The walk asks for one step at a time. Each step asks the browser for its primitives through one port, `sfx-browser-port.v1`: open, list,
press, type, read, photograph and close. The browser says what is on the page and does what it is asked. The step's rules choose the
control and say whether the step was made. A step that was not made closes the page, so nothing after it is pressed.

The same two circuits run in three places. Only what answers the port differs.

| Where | What answers the port | What it can open |
| --- | --- | --- |
| Live preview in Project code, `mine` | The page's own host, [browser.js](../../live-circuit/circuit/kernel/js/browser.js) | This application's pages. It can't take a picture |
| The desktop client and `sfx walk` | The desktop's own windows, [browser-windows.mjs](../../desktop/src/browser-windows.mjs) | Any page. It takes pictures |
| The estate, `fresh` | The provider `sfx-hosted-browser`, over its sealed connection | Any page that needs no sign-in. It takes pictures |

## Rules that changed

Each came from a run that showed the old walk was wrong.

- **Only a field is typed into.** The old walk typed into a field's label and said the step was made.
- **A covered control is not pressed.** A control under something else, such as a sign-in sheet, is named and the walk stops.
- **An address names a page or nothing.** A hosted browser could have been sent to its own files. The request, the step and the provider
  each refuse anything but a path of this application or a web address.
- **Where no browser can be had, nothing is listed as pressed.**

## Evidence

Every case holds an answer recorded from a browser: this checkout's web page, or the same browser image as staging run on this machine.

| Checked | Result |
| --- | --- |
| The cases of the two features, on the frontend kernel | 18 of 18 and 24 of 24 hold |
| The two declarations a release writes, run step by step as the estate runs them, on the same cases | The same answer in all 42 |
| The page's host, in a real page | Nine walks end as their scenarios say. A typed password is nowhere in the answer |
| The desktop's own windows, through `sfx walk` | Five walks end as their scenarios say, one with a picture |
| The provider's four cases | 4 of 4 hold |

## Released from Project code

[Prepare a capability's declaration](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature)
could release only a circuit that called nothing, or the project store. It now also writes the declaration of a circuit that drives the
hosted browser, and of one that calls a declared capability once for each item. Each earlier release still comes out with the same digest.

## Not established yet

- That the runtime kernel reaches the hosted browser, and that the sealed connection opens there.
- How the hosted browser opens a page that needs a sign-in. It starts signed out.
