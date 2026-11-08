"""Offline research projection, not a product workflow or acceptance authority.

Usage: python build-evidence.py --captures C:/temp --output <this directory>
Each capture is {database, observedAt, resultSets:[{columns, rows}]} from its SQL.
No credentials, network access, financial payloads or database writes are used.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path


def digest(data):
    return "sha256:" + hashlib.sha256(data).hexdigest()


def parse(value):
    if value is None:
        return {}
    try:
        return json.loads(value)
    except (ValueError, TypeError):
        return {}


def omit(row, *keys):
    return {k: v for k, v in row.items() if k not in keys}


def counts(values):
    return dict(sorted(collections.Counter(str(v) if v is not None else "NO_STATUS" for v in values).items()))


def project(captures):
    a, h, f, r, o, x, t = [c["resultSets"] for c in captures]
    rows = lambda sets, n: sets[n]["rows"]
    capabilities = []
    for identity in rows(a, 0):
        cid = identity["capability_id"]
        definitions = [v for v in rows(a, 1) if v["declared_id"] == cid]
        authority = next(parse(v["definition_json"])["semantics"] for v in definitions if v["object_kind"] == "CAPABILITY")
        documents = [v for v in definitions if v["object_kind"] == "CAPABILITY_DOCUMENT"]
        document = parse(documents[0]["document_body"]) if documents else {}
        sources = [omit(v, "dsl_source") for v in rows(h, 0) if v["capability_id"] == cid]
        cruns = [v for v in rows(r, 0) if v["capability_id"] == cid]
        features = [{**omit(v, "feature_body"), "semantics": parse(v["feature_body"]).get("semantics")}
                    for v in rows(a, 2) if v["capability_id"] == cid]
        scenarios = [{**omit(v, "scenario_body"), "semantics": parse(v["scenario_body"]).get("semantics")}
                     for v in rows(a, 4) if v["capability_id"] == cid]
        document_summary = {
            "meaning": document.get("meaning"),
            "contracts": document.get("contracts", []),
            "scenarios": [
                {**omit(s, "portBindings"), "portBindings": [
                    {"portId": b.get("portId"), "platformCapabilityId": b.get("platformCapabilityId"),
                     "providerId": b.get("configuration", {}).get("providerId"),
                     "procedure": b.get("configuration", {}).get("procedure")}
                    for b in s.get("portBindings", [])]}
                for s in document.get("scenarios", [])]
        } if document else None
        capabilities.append({
            "identity": identity,
            "authority": authority,
            "documents": [omit(v, "definition_json", "document_body") for v in documents],
            "declarationSummary": document_summary,
            "featureBindings": features,
            "featureScenarioAlignment": [v for v in rows(a, 5) if v["capability_id"] == cid],
            "scenarios": scenarios,
            "inquiryCount": sum(bool(identity["relevant_inquery_" + str(i)]) for i in (1, 2, 3)),
            "sources": sources,
            "capabilityChanges": [v for v in rows(h, 1) if v["capability_id"] == cid],
            "objects": [omit(v, "definition") for v in rows(o, 0) if v["capability_id"] == cid],
            "runSummary": {"count": len(cruns), "states": counts(v["state"] for v in cruns),
                           "outputStatuses": counts(v["result_status"] for v in cruns),
                           "firstAdmittedAt": min(v["admitted_at"] for v in cruns),
                           "lastAdmittedAt": max(v["admitted_at"] for v in cruns)}
        })
    runs = []
    for v in rows(r, 0):
        run = parse(v["run_json"])
        output = parse(v["output_json"])
        output = output if isinstance(output, dict) else {}
        # Retain only delivery metadata; never copy emitted report text or financial values.
        report = output.get("report", {})
        workspace = output.get("workspaceFile", {})
        delivery = workspace.get("delivery") or output.get("delivery") or report.get("delivery") or {}
        runs.append({**omit(v, "run_json", "output_json"),
                     "runStartedAt": run.get("startedAt"), "runEndedAt": run.get("endedAt"),
                     "graphs": run.get("graphs", []),
                     "outputType": type(parse(v["output_json"])).__name__,
                     "outputCode": output.get("code"), "outputMessage": output.get("message"),
                     "outputDetail": output.get("detail") if isinstance(output.get("detail"), str) else None,
                     "reportMetadata": {k: report[k] for k in ("contentDigest", "name", "mediaType", "byteLength", "artifactId", "retentionDisposition") if k in report},
                     "workspaceMetadata": {k: workspace[k] for k in ("contractId", "status", "path", "contentDigest", "byteLength", "retentionDisposition") if k in workspace},
                     "deliveryMetadata": omit(delivery, "content", "text")})
    flights = []
    for v in rows(x, 0):
        body = parse(v["execution_body"])
        flights.append({**omit(v, "execution_body"), "execution": omit(body, "steps", "planSteps"),
                        "stepCount": len(body.get("steps", [])),
                        "steps": [{k: s.get(k) for k in ("stepId", "capabilityId", "status", "disposition", "expect", "actual", "completedAt")}
                                  for s in body.get("steps", [])]})
    result = {
        "recordType": "dated financial capability authoring analysis",
        "scope": "13 requested capabilities; staging estate34; retained history without a start-date filter. Not product acceptance or SLO attainment.",
        "server": "bpmsoftwaresolutions.database.windows.net",
        "capabilities": capabilities,
        "draftArtifacts": rows(h, 2),
        "objectChanges": rows(o, 1),
        "declarationSteps": rows(f, 3),
        "directOperationalSteps": [omit(v, "body") for v in rows(f, 0)],
        "executionFacts": rows(f, 2),
        "runs": runs,
        "flights": flights,
        "timing": {"coverage": rows(t, 0), "flights": rows(t, 1), "statistics": rows(t, 2)[0]},
        "discoveryOnly": {"textMentionRows": len(rows(f, 1)), "uniqueMentionRegistrations": len({v["content_artifact_pk"] for v in rows(f, 1)}),
                          "warning": "Text matches overlap capability prefixes. They are not exact authoring/dependency counts."}
    }
    result["metrics"] = {
        "capabilities": len(capabilities),
        "selectedScenarios": len(rows(a, 3)),
        "selectedDocuments": sum(len(c["documents"]) for c in capabilities),
        "featureGreetingDescriptions": sum("configured greeting" in v["feature_description"] for v in rows(a, 5)),
        "featureScenarioRevisionMismatches": sum(v["feature_scenario_version_pk"] != v["selected_scenario_version_pk"] for v in rows(a, 5)),
        "staleCapabilityFeatureBindings": sum(not v["is_selected_capability_revision"] for v in rows(a, 2)),
        "zeroInquiryCapabilities": sum(c["inquiryCount"] == 0 for c in capabilities),
        "dslRegistrations": len(rows(h, 0)),
        "dslCapabilities": len({v["capability_id"] for v in rows(h, 0)}),
        "dslSourceKinds": counts(v["source_kind"] for v in rows(h, 0)),
        "capabilityLedgerRows": len(rows(h, 1)),
        "scaffoldCreateCapabilities": len({v["capability_id"] for v in rows(h, 1) if v["note"] == "scaffold CREATE"}),
        "procedureAssociations": len(rows(o, 0)),
        "distinctProcedures": len({v["object_name"] for v in rows(o, 0)}),
        "objectChanges": len({v["engineering_change_pk"] for v in rows(o, 1)}),
        "exactDeclarationSteps": len(rows(f, 3)),
        "executionFacts": len(rows(f, 2)),
        "hostRuns": len(runs),
        "hostStates": counts(v["state"] for v in runs),
        "directOperationalStepStates": counts(v["status"] for v in rows(f, 0)),
        "selectedFlightStates": counts(v["execution"]["status"] for v in flights),
        "timedCapabilities": sum(v["coverage"] == "JOINED" for v in rows(t, 0))
    }
    assert all(v["byte_check"] == "MATCH" for v in rows(h, 0))
    assert all(v["byte_check"] == "MATCH" for v in rows(x, 0))
    assert all(v["document_byte_check"] == "MATCH" for v in rows(a, 1) if v["object_kind"] == "CAPABILITY_DOCUMENT")
    assert all(v["selected_scenario_version_pk"] is not None for v in rows(a, 5)), "An alignment join failed"
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--captures", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    scripts = sorted(Path(__file__).parent.glob("0*.sql"))
    captures = []
    validation = {"recordType": "read-only SQL inspection provenance", "scripts": []}
    for script in scripts:
        path = args.captures / ("financial-authoring-" + script.stem + ".json")
        capture = json.loads(path.read_text(encoding="utf-8-sig"))
        captures.append(capture)
        validation["scripts"].append({"file": script.name, "database": capture["database"], "observedAt": capture["observedAt"],
                                      "sha256": digest(script.read_bytes()), "resultCaptureSha256": digest(path.read_bytes()),
                                      "resultSetRows": [len(s["rows"]) for s in capture["resultSets"]], "execution": "SUCCEEDED"})
    result = project(captures)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "evidence.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    validation["evidenceSha256"] = digest((args.output / "evidence.json").read_bytes())
    (args.output / "validation.json").write_text(json.dumps(validation, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(json.dumps(result["metrics"], indent=2))


if __name__ == "__main__":
    main()
