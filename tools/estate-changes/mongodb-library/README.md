# The MongoDB library in the estate

Status: dated record, 2026-12-27, subordinate to `docs/sla/`.

The staging estate declares the MongoDB library for Python: pymongo 4.20.3, and dnspython 2.9.2, which it needs. This is the
first step of the [MongoDB pilot](../../../docs/mongodb/SideFX-MongoDB-Pilot.md). It connects to no database. Nothing in the
API catalogue, the API host or the SDA kernel changed.

Three small capabilities in `sidefx:capabilities` do the work:

| Capability | What it does | Runs in |
| --- | --- | --- |
| `fetch-public-file` | Fetches one file that Python's package registry published, as bytes, and works out its SHA-256 and size | Python |
| `keep-public-file` | Keeps the file one of those runs fetched, only when its SHA-256 and size are the published ones | C# |
| `check-mongodb-library` | Reads the library's files from the estate, loads them in memory, and encodes and decodes one document | Python |

## What is here

| File | What it is |
| --- | --- |
| [fetch-public-file.feature](fetch-public-file.feature), [fetch-public-file.capability](fetch-public-file.capability) | Its canonical Gherkin, and the source the estate compiled and declared |
| [keep-public-file.feature](keep-public-file.feature), [keep-public-file.capability](keep-public-file.capability) | The same for `keep-public-file` |
| [check-mongodb-library.feature](check-mongodb-library.feature), [check-mongodb-library.capability](check-mongodb-library.capability) | The same for `check-mongodb-library` |

The Python code of the two providers is kept in their declarations, not here. The coding agent's reading derived each program
from its code by rule, with no fault.

## Why fetching and keeping are two runs

The file is fetched in Python, and the estate's SQL providers are C# only. The first `keep-public-file` called
`fetch-public-file` by name and stopped with `PROVIDER_LANGUAGE_UNAVAILABLE` (run `71aa94ee`). The host plans a crossing
between languages from the scenarios a capability invokes. It can't see a capability named only in a step's data, and the
capability source can only invoke a scenario of its own document.

So a kept run is the hand-off. `keep-public-file` takes the run that fetched the file, reads that run's result from the
identity database, and works out the SHA-256 and size again from its bytes. It reads runs of `fetch-public-file` and no others.

## Evidence

**Declared.** Every change went through Maintenance's Run it on `apply-declared-change` and ended `COMMITTED`:

| Change | Run |
| --- | --- |
| Dependency `cpython-code-fetch-public-file-v1` | `6b43e227` |
| Its port, provider, label and binding | `3392b27d`, `283c8351`, `e9ccdd3d`, `8a74e52c` |
| `fetch-public-file` and its Gherkin | `119fb9f8`, `91ef6a66` |
| `keep-public-file` and its Gherkin | `b636d50e`, `a94ac795` |
| Dependency `python-pymongo-v1` | `b4e79b23` |
| Its port, provider, label and binding | `17dea108`, `62ca144b`, `f2165aef`, `10b4abd5` |
| `check-mongodb-library` and its Gherkin | `8c0fbd68`, `024babdf` |

**Compiled in Project code.** `fetch-public-file` in run `8431eb8b`, `keep-public-file` in `8c1217b6` and
`check-mongodb-library` in `ae381274`.

**The files.** Each one's SHA-256 and size are the ones the registry publishes:

| File | Fetched | Kept | Digest the estate holds it by |
| --- | --- | --- | --- |
| dnspython 2.9.2, 360,455 bytes | `d74a47f0`, `FETCHED` | `283a6ab0`, `KEPT` | `5eeae92e0d460cc17dde818cd45d1b10037179480e938bc55c223cf633cc0790` |
| pymongo 4.20.3, 1,057,532 bytes | `bb7312cd`, `FETCHED` | `09b622b6`, `KEPT` | `700a4d539418ab3f6a22978fa9a0b23010ffb441a6940d7c588a00ca51f9ea38` |

**Each outcome, through the kernel.** Run from Maintenance's Run it. Each run's own opening event names its language:

| Asked for | Run | Outcome |
| --- | --- | --- |
| Load the library and use it once, with one small document | `51e64e18`, Python, 11 s | `LOADED`: pymongo 4.20.3 with its compiled part, dnspython 2.9.2, and the document came back the same |
| Keep dnspython again | `8cb34ebf` | `KEPT` with the same digest, and `written` is false |
| Keep a file under another file's SHA-256 | `5be4d690` | `DIFFERENT`, and nothing was kept |

The document held text with an accent, whole and decimal numbers up to 9007199254740991, true, null, a list and a nested
object.

## What is not done

- **`CHANGED` has not been reached.** No document tried so far comes back different from this library.
- **None of the three has saved fixtures.** The capability source takes none. The live runs above stand in their place.
- **Providers are not bound in the three Project code projects.** The estate's own declarations are, and those are what ran.
- **MongoDB itself is untouched.** The document ports, their providers, the data source and the connection string's reference
  come next, each on the owner's word.
- **Maintenance's drawing names the wrong kernel.** It draws `check-mongodb-library` on Node. The run was in Python.
