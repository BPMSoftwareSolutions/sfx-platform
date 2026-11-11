# Intent as Data: Kelsey Hightower's DevOps Thesis and the SDA Platform

**Date:** 2026-08-11
**Audience:** BPM engineering team — architecture review / discussion input
**Scope:** Cross-reads the "AI, DevOps, and Kubernetes — Kelsey Hightower on What's Next" (JetBrains) interview against four repos: `scenario-driven-architecture` (SDA), `job-market-intelligence`, `agentic-tailored-resume`, `agentic-harness`.
**Status:** Discussion draft. Every claim below is traced to a source line — transcript timestamp or repo file path — so the team can verify independently rather than take the synthesis on faith.

---

## TL;DR

- Kelsey Hightower's answer to "what comes after DevOps" is: stop encoding infrastructure as imperative code and encode it **as data**, expressed through **workload APIs** — a contract of intent that a control loop reconciles into physical reality. He says this almost verbatim at [66:44–66:53].
- SDA's own architecture docs already state the identical thesis, independently, in RFC-style "MUST/MUST NOT" law — not as a hallway analogy, but as an **accepted architecture decision**: *"Kubernetes is authoritative for the desired and observed physical state of admitted provider deployments. It is not authoritative for capabilities, obligations, outcomes, or promised experiences. SDA is authoritative for meaning and proof."* (`enterprise-capability-operating-system.md:24-26`)
- This isn't just a nice parallel. `job-market-intelligence`, `agentic-tailored-resume`, and `agentic-harness` are **running proof** of the pattern: in all three, the only things a human authors are Gherkin + JSON authority; every executable line under `projected/` is compiler-generated, hash-stamped, and disposable. Hand-authored business logic is a governance violation with a named rejection code in each repo.
- SDA has already named the layer above today's realization API **"Intentional Environment"** (`intent-based-realization-api-implementation-strategy.md:40`) — independently landing on the same term the team has been using in prior discussion for the end-state of this progression. That's a second, separate convergence worth noting.
- The open questions below are less "is this the right direction" (the doctrine and the running code already agree) and more "what do we do about the gap between the four laws already ratified and the parts still marked non-goals for the current phase."

---

## 1. What Hightower actually says

Direct quotes, with timestamps into the saved transcript (`06_Knowledge-Research/research/…Transcript (timestamped).txt`, same folder as the source mp3):

> **[06:10–06:14]** "What we're asking people on the platform engineering side is to move beyond the thinking of automation and just tools. We're really asking them to design APIs."

> **[07:14–07:25]** (walking an engineer through what a platform team's job actually is) "He said, well, I would ask for the version. I would ask for memory and CPU requirements, maybe how much disk space they need, and maybe what region it should run in. I was like, is that all you would ask? … I was like, **that's your API.** You turn that into an API. It could be a simple YAML file on the repository. It could be an API endpoint that they call with curl."

> **[13:40], [14:57], [18:44]** "I think **workload APIs**… We just want to interact with them via workload APIs… you can design your own workload APIs on top."

> **[20:35]** On AI and non-determinism: "Why predict when you can know?" — followed by an argument that once you learn how something should work, you build a static, highly predictable state machine rather than re-deriving it stochastically every time.

> **[24:25]** On spec-driven development sprawling into hundreds of prompt files: "I think you may have created another programming language."

> **[66:44–66:53]** The single clearest line in the whole interview: "It's like, **we're moving away from infrastructure as code to infrastructure as data.** … there's code somewhere… in the control loops. But **the contract between what you wanna do [and what infrastructure does], it's data now.**"

Put together, Hightower's thesis: infrastructure work stopped being about writing more automation and started being about **declaring a contract as data** (a workload API) that a control loop reconciles. Code still exists — but it lives in the reconciler, not in the contract. AI should operate the same way: it should not become a new place to hide imperative logic; it should propose against the same governed contract.

---

## 2. SDA already wrote this down as law — independently

This is the headline finding: SDA's docs aren't retrofitting Hightower's framing after the fact. `enterprise-capability-operating-system.md` explicitly names Kubernetes, cites the same "reconciliation" vocabulary, and draws the same authority/physical-state boundary Hightower draws — as a **ratified architecture decision**, not a metaphor:

| Hightower (transcript) | SDA (repo, with citation) |
|---|---|
| "the contract between what you wanna do and what infrastructure does, it's data now" [66:53] | **Authority law:** "Capability meaning MUST be authored in canonical authority and changed through its governed lifecycle. Generated code, interface descriptions, Kubernetes objects, dashboards, and evidence indexes are projections or observations; none is a competing source of business truth." (`enterprise-capability-operating-system.md:108`) |
| "we're moving away from infrastructure as code to infrastructure as data" [66:47] | "Business architecture and infrastructure architecture meet without merging. Kubernetes is authoritative for the desired and observed physical state of admitted provider deployments. It is not authoritative for capabilities, obligations, outcomes, or promised experiences. SDA is authoritative for meaning and proof." (`enterprise-capability-operating-system.md:24-26`) |
| workload APIs / "that's your API" [07:25], [13:40] | **Capability authority** — "canonical, provider-agnostic meaning of a capability (no cluster/runtime detail)" (`enterprise-capability-operating-system.md`, vocabulary table, line ~81-102) |
| a control loop reconciles declared state into reality | **Reconciliation law:** "Kubernetes reconciles declared provider realization. It MUST NOT evaluate business obligations or promised experiences. SDA may consume Kubernetes observations as physical evidence, but Kubernetes status is not semantic closure." (`enterprise-capability-operating-system.md:126-128`) |
| "why predict when you can know?" [20:35] — build a deterministic state machine, don't re-derive it every time | **Law 4 (intent-based realization API):** "Resolution is deterministic over pinned inputs. The same authority, target profile, provider catalog snapshot, and policy snapshot must produce the same semantic plan digest." (`intent-based-realization-api-implementation-strategy.md:114`) |
| "I think you may have created another programming language" [24:25] — a warning about spec sprawl | **Mitigation, already named as a risk in SDA's own risk table:** "Gherkin becomes an unbounded programming language → Keep it as a constrained authoring surface; place contracts, bindings, evaluators, and mechanics in governed typed authority." (`enterprise-capability-operating-system.md:1191`) |
| AI proposes, humans/systems decide what's real | **Law 1 (intent-based realization API):** "Description is a proposal; admitted intent is authority. A description can create an intent candidate. Only an admitted, versioned authority can be planned or realized." (`intent-based-realization-api-implementation-strategy.md:111`) |

SDA also states outright what Kubernetes is explicitly **forbidden** from deciding — a boundary Hightower gestures at but never formalizes: interpreting Gherkin, treating Pod/Job completion as business outcome conformance, or marking a promised experience realized (`enterprise-capability-operating-system.md:477-490`). This is a stricter, more explicit version of "Kubernetes reconciles physical state; it doesn't know what the business promised."

**Second independent convergence:** the intent-based realization strategy doc reserves a not-yet-built authority layer above the current realization API, and names it **"Intentional Environment"** — "a higher authority that will compose registrations, realization policies, and environment profiles without being folded into the first realization API" (`intent-based-realization-api-implementation-strategy.md:40`). That is the same term and the same end-state the team has been using in prior discussion to describe the top of this progression. Worth flagging because it means the vocabulary alignment isn't just retroactive pattern-matching on our part — it's already load-bearing in an accepted decision doc dated today (2026-08-11, "Phase 0 complete; Phase 1 deterministic planning core in progress").

---

## 3. Not a metaphor — three repos are running proof

The interview and the SDA docs are still just doctrine. The three application repos are where "intent as data" either holds up under a real build or it doesn't. It holds up. In all three, the boundary is the same and it's mechanically enforced, not just a convention:

| Repo | Durable authority (hand-authored) | Disposable realization (generated) | Enforcement mechanism |
|---|---|---|---|
| **job-market-intelligence** | `features/*.feature` (Gherkin), `capabilities/*/capability.authority.json` (incl. `promised-experience.v1` / `observableConditions`), `ontology/*.authority.json` (domain model as subject-predicate-object triples), `sources/*.authority.json` (acquisition policy), `contracts/`, `schemas/`, `semantic-authority/` | `projected/node`, `projected/csharp`, `projected/swiftui`, `projected/android-compose`, etc. — e.g. `projected/node/job-market-intelligence-cli.generated.mjs` is a 2–3 line seam importing a shared platform module | `consumer-workspace.authority.json`: `"executionOriginPolicy": "PROJECTED_ONLY"`; README states consumer-authored executable files are prohibited |
| **agentic-tailored-resume** | `capability/resume-tailoring/capability.feature` (11-scenario Gherkin pipeline), `capability.authority.json`, `semantic-graph.authority.json`, `data-contracts/*.schema.json` | `capability/resume-tailoring/projected/` (Node/C#/React/JavaFX), excluded from git via `.gitignore` because it's regenerated on demand | `governance/domain-boundary.md`: handwritten handlers prohibited; missing platform behavior surfaces as `MISSING_SDA_PLATFORM_CAPABILITY` rather than silently falling back to hardcoded logic |
| **agentic-harness** | `intent/agentic-harness-intent.md`, `semantic-authority/agentic-scenario-graph.authority.json`, `features/resolve-governed-task.feature`, `contracts/*.schema.json` | `capabilities/resolve-governed-task/projected/node/capability-runtime.generated.mjs` — each generated file SHA-256 stamped in `projection-manifest.json`, origin tagged `PROJECTED` | `governance/no-hand-authored-code.policy.v1.json`: forbids hand-authored `.js/.py/.cs/.go/.java/.ts/.sh`; rejection code `NON_CANONICAL_EXECUTABLE_BODY_REJECTED` for anything not traceable to canonical authority |

The failure mode Hightower warns about — a "workload API" that's really 500 hand-maintained prompt files pretending to be declarative — is exactly what these governance files are built to catch. Each repo has a named, machine-checked rejection code for exactly that failure, not just a style guideline.

**agentic-tailored-resume also demonstrates capability composition**, which is the concrete answer to "what does building *apps*, not just infrastructure, out of intent-as-data actually look like": its `capability/job-sourced-resume-tailoring` composes `job-market-intelligence`'s live posting-observation capability with its own resume-tailoring circuit to go straight from a job URL to a tailored resume — two independently-governed capability authorities wired together as data, with no new hand-written glue code. Every resume claim traces back to admitted candidate evidence, enforced as failure code `UNSUPPORTED_RESUME_CLAIM`.

**agentic-harness is the piece that answers Hightower's AI question specifically** ("why predict when you can know?" / AI should propose, not author truth). Its stated law: *"Models propose. Scenarios govern. Providers execute. Evidence testifies. Admission decides. Obligations close. Experiences become true."* (README). An LLM produces one candidate planning proposal; it is admitted or rejected against governed scenario/contract authority before anything executes — the probabilistic step is fenced off from the authority boundary, exactly the pattern the interview gestures at but doesn't have a name for. SDA's name for it: **"No testimony is self-admitting"** (`intent/agentic-harness-intent.md`).

---

## 4. The progression, now grounded

Prior internal discussion framed this as a five-generation progression from manual mechanics to a fully intentional environment. Cross-referencing against what's actually built and actually reserved in SDA's docs:

```
Gen 1  MANUAL MECHANICS         "Go perform these steps."
Gen 2  INFRASTRUCTURE AS CODE   "Write a program describing infra."      (Hightower: his Puppet Labs era, 66:22-66:27)
Gen 3  DECLARATIVE INFRA        "Declare physical state; reconcile."     (Kubernetes — SDA's "Reconciliation law")
Gen 4  INTENT AS DATA           "Declare capability + promised          (SDA today — Capability authority,
                                  experience; govern the realization."    intent-based realization API, Phase 1 in progress)
Gen 5  INTENTIONAL ENVIRONMENT  "Declare the environment I need;         (SDA's own reserved term — NOT YET BUILT,
                                  continuously reconcile capabilities     explicitly deferred past the first
                                  against it."                            realization API, per line 40)
```

The useful correction from this research: SDA is not hypothetically at Gen 4 — Phase 0 of the intent-based realization API is complete today (per the doc's own status line), and the three application repos are Gen-4 proof already running. Gen 5 is explicitly **not** scope-creep the team invented; SDA's architects already reserved the name and the boundary for it, and explicitly deferred it out of the current phase on purpose (`intent-based-realization-api-implementation-strategy.md:105`, "Deliberate non-goals... Implementing the Intentional Environment reconciler... in Slice 1").

---

## 5. Where Hightower's other cautions apply directly

Not everything in the interview is architecture — some of it is a warning about how teams misuse this pattern. Each has a direct SDA counterpart:

- **"Everyone's a DSL author" / spec sprawl.** SDA's own risk table names this precisely and prescribes the fix: constrain Gherkin to an authoring surface, push real semantics into typed governed authority (`enterprise-capability-operating-system.md:1191`).
- **"Kubernetes must never decide X."** Directly mirrored by the explicit non-goal list in the realization API strategy — e.g. "Letting target agents choose capability meaning, obligations, or experience criteria" (`intent-based-realization-api-implementation-strategy.md:103`).
- **Silos are fine if the API is good** ("I like silos… once the API is in place, we don't need to collaborate on how to launch software for the thousandth time"). This is `agentic-tailored-resume`'s `governance/domain-boundary.md` in spirit: kernel/consumer boundaries are enforced so teams don't need to coordinate on internals, only on the contract.
- **"I wish we had the same level of docs people write for LLMs" / well-documented APIs as the real unlock.** This is what `capability.authority.json`'s `promised-experience` + `observableConditions` blocks *are* — a machine-checkable version of exactly the documentation discipline Hightower says was always required and only now feels urgent.

---

## 6. Open questions for the team

1. **Phase gap.** The realization API's own non-goals list excludes multi-region federation, five independent server implementations, and the Intentional Environment reconciler from the current phase. Do we have a point of view on sequencing those, or is that purely SDA-core's call?
2. **Kubernetes CRD design surface** (`enterprise-capability-operating-system.md:374-439` proposes `SdaProvider`, `SdaProviderProfile`, `SdaProviderDeployment`, `SdaCapabilityRelease`) is conceptual, not implemented. Is this something intelligence/ or a sibling repo should prototype, or is it out of our lane?
3. **Composition pattern.** `agentic-tailored-resume` composing `job-market-intelligence` as a capability is the first concrete example of intent-as-data apps calling each other. Is this the intended integration pattern for `intelligence/06-integration-and-data-platforms`, or is there a different composition story already planned there?
4. **Governance drift risk.** All three app repos enforce "no hand-authored code" via a policy file + rejection code, not a compiler-level guarantee. Worth asking whether that's sufficient long-term or whether it eventually needs to move into tooling (pre-commit/CI gate) so it can't silently erode.

## 7. Suggested next steps

- Circulate this doc alongside the transcript (`…Transcript.txt` / `…Transcript (timestamped).txt`, same research folder as the source mp3) so the team has Hightower's own words next to the architecture citations, not just the synthesis.
- Walk `agentic-tailored-resume`'s `job-sourced-resume-tailoring` composition live as the concrete "this is what intent-as-data apps look like" demo — it's the shortest path from doctrine to something people can click through.
- Decide who owns the four open questions above before they turn into implicit scope decisions made by omission.

---

## Appendix: source index

- Transcript: `G:\My Drive\BPM Software Solutions\06_Knowledge-Research\research\AI, DevOps, and Kubernetes Kelsey Hightower on What's Next - JetBrains (youtube) - Transcript (timestamped).txt`
- `C:\lab\repos\scenario-driven-architecture\README.md`
- `C:\lab\repos\scenario-driven-architecture\docs\enterprise-capability-operating-system.md`
- `C:\lab\repos\scenario-driven-architecture\docs\intent-based-realization-api-implementation-strategy.md`
- `C:\lab\repos\job-market-intelligence\README.md`, `BUILDOUT.md`, `consumer-workspace.authority.json`
- `C:\lab\repos\agentic-tailored-resume\README.md`, `docs\intent.md`, `governance\domain-boundary.md`
- `C:\lab\repos\agentic-harness\README.md`, `intent\agentic-harness-intent.md`, `governance\no-hand-authored-code.policy.v1.json`
