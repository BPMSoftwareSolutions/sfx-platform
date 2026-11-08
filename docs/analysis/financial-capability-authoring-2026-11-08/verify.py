"""Verify this dated inspection offline. No database or API operations."""
import calendar
import collections
import hashlib
import json
import math
import re
import statistics
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent
evidence = json.loads((ROOT / "evidence.json").read_text(encoding="utf-8"), parse_float=Decimal)
validation = json.loads((ROOT / "validation.json").read_text(encoding="utf-8"))


def sha(path):
    return "sha256:" + hashlib.sha256(path.read_bytes()).hexdigest()


def ns(timestamp):
    match = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.(\d+))?", timestamp)
    assert match, timestamp
    parts = [int(n) for n in match.groups()[:6]]
    whole = calendar.timegm((*parts, 0, 0, 0))
    return whole * 10**9 + int((match.group(7) or "").ljust(9, "0"))


assert sha(ROOT / "evidence.json") == validation["evidenceSha256"]
assert len(validation["scripts"]) == 7
for script in validation["scripts"]:
    assert sha(ROOT / script["file"]) == script["sha256"], script["file"]
    assert script["execution"] == "SUCCEEDED"

caps = evidence["capabilities"]
assert len(caps) == len({c["identity"]["capability_id"] for c in caps}) == 13
sources = [s for c in caps for s in c["sources"]]
assert len(sources) == 23 and all(s["byte_check"] == "MATCH" for s in sources)
assert collections.Counter(s["source_kind"] for s in sources) == {"original": 9, "re-expression": 14}
assert len({s["capability_id"] for s in sources}) == 9
assert sum(len(c["capabilityChanges"]) for c in caps) == 22
assert len(evidence["declarationSteps"]) == 21
source_pairs = {(s["capability_id"], s["content_digest"]) for s in sources}
for receipt in evidence["declarationSteps"]:
    assert (receipt["capability_id"], receipt["source_digest"]) in source_pairs
    assert receipt["declaration_status"] == "COMPILED"
assert len({r["engineering_change_pk"] for r in evidence["objectChanges"]}) == 47

alignments = [a for c in caps for a in c["featureScenarioAlignment"]]
assert len(alignments) == 13
assert all(a["selected_scenario_version_pk"] is not None for a in alignments)
assert all(a["feature_scenario_version_pk"] < a["selected_scenario_version_pk"] for a in alignments)
assert all("configured greeting" in a["feature_description"] for a in alignments)
assert sum(not b["is_selected_capability_revision"] for c in caps for b in c["featureBindings"]) == 2
assert {c["identity"]["capability_id"] for c in caps if c["inquiryCount"] == 0} == {
    "fetch-finance15-module", "read-financial-circuit-fanout", "analyze-financial-position-circuit"}
assert sum(len(c["scenarios"]) for c in caps) == 18
assert sum(len(c["documents"]) for c in caps) == 11

runs = evidence["runs"]
assert len(runs) == len({r["run_id"] for r in runs}) == 93
assert collections.Counter(r["state"] for r in runs) == {"completed": 92, "failed": 1}
for cap in caps:
    related = [r for r in runs if r["capability_id"] == cap["identity"]["capability_id"]]
    assert len(related) == cap["runSummary"]["count"]
    assert dict(collections.Counter(r["result_status"] or "NO_STATUS" for r in related)) == cap["runSummary"]["outputStatuses"]
delivery = next(r for r in runs if r["run_id"] == "864718df-bcfb-437d-89db-8c9a65c147f6")["deliveryMetadata"]
assert delivery["surface"] == "stdio" and delivery["mediaType"] == "text/markdown"
assert delivery["artifactRef"] == delivery["readbackDigest"]
assert delivery["byteLength"] == 30735
errors = [r for r in runs if r["capability_id"] == "deliver-financial-report" and r["outputCode"]]
assert len(errors) == 2 and all("FINANCIAL_REPORT_NOT_FOUND: NO_REPORT" in r["outputMessage"] for r in errors)

assert collections.Counter(s["status"] for s in evidence["directOperationalSteps"]) == {"PASSED": 5, "FAILED": 2}
assert any(s["status"] == "PASSED" and s["actual"] == "REFUSED" for s in evidence["directOperationalSteps"])
flights = evidence["flights"]
assert collections.Counter(f["execution"]["status"] for f in flights) == {"COMPLETE": 22, "DEVIATED": 3}
assert all(f["byte_check"] == "MATCH" for f in flights)

timing = evidence["timing"]
assert len(timing["coverage"]) == 9
assert sum(c["coverage"] == "JOINED" for c in timing["coverage"]) == 8
assert len(timing["flights"]) == len({f["flight_id"] for f in timing["flights"]}) == 7
durations = []
for flight in timing["flights"]:
    seconds = Decimal(ns(flight["ended_at"]) - ns(flight["started_at"])) / Decimal(10**9)
    assert seconds == flight["seconds"]
    retained = next(f for f in flights if f["flight_id"] == flight["flight_id"])
    assert retained["content_digest"] == flight["execution_digest"]
    durations.append(seconds)
durations.sort()
stats = timing["statistics"]
assert abs(sum(durations) / len(durations) - stats["mean_seconds"]) < Decimal("0.0000000001")
assert statistics.median(durations) == stats["median_seconds"]
assert durations[math.ceil(len(durations) * 0.9) - 1] == stats["p90_seconds"]
assert durations[math.ceil(len(durations) * 0.95) - 1] == stats["p95_seconds"]
assert min(durations) == stats["min_seconds"] and max(durations) == stats["max_seconds"]

assessment = json.loads((ROOT / "model-assessment.json").read_text(encoding="utf-8"))
assert assessment["output"]["status"] == "ANSWERED"
assert len(assessment["input"]["state"]["capabilities"]) == 13
assert len(assessment["output"]["answers"]) == 5

for path in ROOT.glob("*.md"):
    for target in re.findall(r"\]\(([^)]+)\)", path.read_text(encoding="utf-8")):
        if not re.match(r"[a-z]+://", target):
            assert (path.parent / target.split("#")[0]).exists(), (path.name, target)
print("PASS: 7 script hashes, 13 capability identities, canonical mismatches, exact source/receipt joins, 93 runs, delivery metadata, 25 flights, independent nanosecond timing, model assessment and local links.")
