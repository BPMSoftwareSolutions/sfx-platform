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
- **An answer about something else makes nothing.** The walk compares each answer with the step it asked for: the same control, the same
  action, the text a fill typed, and a status that agrees with itself. Otherwise the step asked for is named as not made. The step holds the
  browser to the same rule, in the order it asked. [#103](https://github.com/BPMSoftwareSolutions/sfx-platform/issues/103) found this by
  comparing the walk with a second implementation in Node. Until then the walk answered `WALKED` when another control had been pressed.

## Evidence

Every case holds an answer recorded from a browser: this checkout's web page, or the same browser image as staging run on this machine.

| Checked | Result |
| --- | --- |
| The cases of the two features, on the frontend kernel | 19 of 19 and 26 of 26 hold |
| The two declarations a release writes, run step by step as the estate runs them, on the same cases | The same answer in all 45 |
| Every recorded answer, against the contract of what gave it | All 91 steps and 57 browser answers meet it |
| The same answers, contradicted one fact at a time | None is counted as made. [The check](../../live-circuit/circuit/kernel/walk.test.mjs) stays in the repository |
| Live preview in Project code, on staging | Foundry opened, one press, a field filled and read back: `WALKED` |
| The page's host, in a real page | Nine walks end as their scenarios say. A typed password is nowhere in the answer |
| The desktop's own windows, through `sfx walk` | Five walks end as their scenarios say, one with a picture |
| The provider's four cases | 4 of 4 hold |

## Released from Project code

[Prepare a capability's declaration](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature)
could release only a circuit that called nothing, or the project store. It now also writes the declaration of a circuit that drives the
hosted browser, and of one that calls a declared capability once for each item. Each earlier release still comes out with the same digest.

All three were published, then activated, on staging from their Release windows on 2 January 2027.

| Released | State on staging |
| --- | --- |
| The provider `sfx-hosted-browser` | Published and bound |
| `walk-one-step` | Published and activated |
| `walk-a-page` | Published and activated. It replaced the revision of 1 January, which could only refuse a walk |

To go back, select the earlier revision of `walk-a-page`:
`sha256:ca11e89ef85b7b1ba8b797ff4b4eac431d5a352b5ef5c85013a5f5700fa0a344`.

### What the release showed

- **The provider's review refused its first source.** The review allows no source that names a password. The code read one from the
  connection's address by that name. No secret was in it. It now reads the sign-in part of the address whole, and the review passed. The
  Release window showed only `INCOMPLETE`, never the review's reason.
- **The first walk failed before it reached a browser.** The estate runs a walk in one language, picked from the providers its own
  declaration names. `walk-a-page` named none, so it started in C#, and its step's provider is in Python:
  `PROVIDER_LANGUAGE_UNAVAILABLE`, in run `9289eb0c-94dd-1be8-e196-32c33395f2ee`. A declaration that calls a capability now also names
  each provider that capability needs, and asks it nothing. The rule is in the release, so every later caller gets it.

- **The same release, made again with that rule, runs in one language.** All seven steps of the walk ran, and each step of it ran.

## Live runs on staging

Both were made in Maintenance on 2 January 2027, on the second release.

| Asked | Ended | Run |
| --- | --- | --- |
| `ftp://example.test/` | `REFUSED`, as it should | `1cdbfc7e-5556-0bd1-ad6d-2b8633b63291` |
| The public website, two presses | `UNAVAILABLE`. **It should be `WALKED`** | `052971c5-5d7a-9909-6c44-4965c1adf062` |

The second never reached the browser. In each step the vault answered in about 8 ms and the browser's provider in about 4 ms, so nothing
was asked of the network. The provider had no request to work on, which is what it sees when the vault opens nothing for
`SFX_HOSTED_BROWSER`. The browser itself answers at its address. It had been asleep, and took 44 seconds to wake.

The reference was sealed earlier that day, in run `44608984-4315-4aa2-c2d6-b9a8b750f5bd`, which ended `CREDENTIAL_STORED`. The run history
doesn't say which store kept it. The stores are [separate and reconciled by hand](mongodb-invocation-2027-01-02.md#what-stops-the-staging-run).

> If the store that answered doesn't hold the reference, the person who holds the value stores it there with `store-credential`.
> Calling another host or signing in elsewhere is never the repair:
> [calling a capability needs no endpoint](../sla/product-contract.md#calling-a-capability-needs-no-endpoint).

**The walk also doesn't say why it failed.** Its `why` is empty when the browser can't be reached, and the provider gives no code when the
vault opens nothing. Both need a reason a person can act on.

## Not established yet

- That the sealed connection opens on staging, and that the runtime kernel reaches the hosted browser.
- How the hosted browser opens a page that needs a sign-in. It starts signed out.
