# What every request reads, and what it needed to

Measured on staging on December 14, 2026 (UTC), from the databases' own records, each run's kept events, and the two apps
in visible windows. Nothing here changed the API host or the kernel.

## What was slow

The estate database stood at 86 to 87% CPU on average, and at 99% or more for a quarter of the hour. Over four hours one
query ran 12,312 times: `analysis.capability_graph_source`, which answers a capability's whole graph. Each run of it took
1.2 s and read about 1.3 GB of pages. Four things made it so.

1. **Every run carried the code reader's program.** `run-declared-graph`'s binding, which every run reads, held each
   provider's entry whole. `frontend-parser-v1` was 561 KB of its 1,101 KB. Releases on December 13 had doubled the binding.
2. **Every request reads that binding again.** See [What is left](#what-is-left).
3. **Open pages asked all the time.** Each one checked its session every 15 seconds and followed the conversation stream
   every 10, also when it was behind another page.
4. **Screens read more than they drew.** Opening a project read the whole list, then every version of every file.

## What changed

| Change | Where | Before | After |
| --- | --- | --- | --- |
| The code reader's entry keeps a guard and the program's SHA-256; the command's own step holds the program | Catalogue generation 66, then five declared changes | Entry 548 KB, graph 1,136 KB, read in 1.24 s | Entry 2.8 KB, graph 564 KB, read in 0.68 s |
| The list and one conversation answer the same from less | Generation 67 | 53,700 and 6,700 pages | 9,200 and 5,000 pages |
| Project reads its files as they stand (`read-agent-project`) | Generation 67 | 60 KB | 25 KB |
| Everything written is kept in one run | Generation 64 | One run per file: 3 files in 234 s | 2 files in 31 s |
| The gateway compresses scripts, styles and documents | Web app | Coding agent page 6,202 KB | 1,117 KB |
| Project reads only what it draws | Both apps | 1,240 KB | 36 KB |
| A page behind another asks for nothing; one in view checks its session once a minute | Both apps | Every 15 s | Every 60 s |

What a person sees, in the web app:

| | Before | After |
| --- | --- | --- |
| Opening a project | 6.5 s at best, 36 s at worst | 1.9 s |
| A save, the run itself | 51 s | 18 s |
| Run circuit, reading changed code | 21 to 31 s | 15 to 20 s |
| Activating a generation | 15 to 18 min | 9 min |

In a save's 51 s, its own work took 0.7 s. The kernel then drew the run's whole observation
(`read-observation-projection`), which took 45 s. With the database less busy, the same phase takes 10.5 s.

`chain.mjs` in sfx-api's `tools/source_reading` now refuses a provider entry over 32 KB, and
[`held.mjs`](../../tools/frontend-kernel/parser/held.mjs) takes a program out of its entry. A release of the code reader
publishes the command with `linkedReader().step` first, and changes the provider only once that generation is active.

## What is left

**One lookup reads the runner's graph again on every request.** At the start of each request the deployed C# kernel asks
which catalogue generation is served (`host-catalog-revision`). It asks before it attaches its declaration cache, through a
small declared graph, and running that graph reads `run-declared-graph` from the estate. In a quiet 95 seconds in which
nothing was declared, 110 requests made 69 of these reads.

The kernel already has the setting that ends it. A configured capability at the declared-read port may carry its runner
(`runnerGraphSource`, rule D13), and SDA's `request-java-at-the-declared-read-port.md` says the other languages may carry it
too. The host's Java authority does. Its C# authority does not. That authority is in the API host's image, so it is the
owner's decision and nothing here changed it.

**`evidence.run` had no index that leads with the person**, so each of the person's reads scanned it once, 4,196 pages.
`IX_evidence_run_principal_capability` was added later that day from the API catalogue's SQL page. Its effect has not been
measured.

**An older host still polls the same database.** `1faf4ea51db2`, at an Azure address, takes about 5% of the database's
capacity.
