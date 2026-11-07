# Desktop 0.2.3 signed Mac preview

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

The Intel and Apple silicon DMGs are Developer ID signed and Apple notarized.
Both the application and its DMG carry stapled tickets. Native macOS 15.7.9
qualification passed strict signature and hardened-runtime checks, Gatekeeper
assessment, installation/reinstallation, packaged sign-in/Projects workflows,
and Keychain-backed encrypted persistence. No Gatekeeper or sandbox setting was disabled.

[Signed build 38487621521](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38487621521)
used source `bb60a077d98c2e86ce4b4322bce8b790e6e677d6`. Apple silicon qualified
on attempt 1 and Intel on attempt 2. The first Intel attempt failed DMG ticket
validation after Apple acceptance and withheld the package. An unchanged-source
retry passed all gates; its exact bytes are the published Intel package. The
underlying first-attempt failure is unclassified. Subsequent builds now retain
Apple's decision before stapling and expose stapler diagnostics on failure.

[Qualification records](desktop-0.2.3-macos-qualification.json) retain each
architecture's original build receipt, native evidence and its SHA-256, plus
Apple's submission decisions. [Publication records](desktop-0.2.3-macos-publication.json)
retain the immutable URLs and successful anonymous full-download verification.

Mac defaults advance to 0.2.3. Windows and Linux remain on 0.2.2. Previously
published versions and their original signing labels, bytes and hashes remain
explicit selections. Signed packaging is the change in this Mac release.

This remains a development preview. macOS 13 is the runtime floor, not a tested
OS claim. Fresh live Mac sign-in, human-observed execution, manual accessibility
review, older-release upgrades and automatic updates remain unqualified.
The website/access/enrollment release has separate staging acceptance evidence.
