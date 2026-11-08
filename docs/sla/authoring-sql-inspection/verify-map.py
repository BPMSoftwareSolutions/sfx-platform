"""Offline integrity check for this documentation packet; no network or database access."""
import hashlib
import json
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def leaves(value, path=""):
    if isinstance(value, (dict, list)) and not value:
        yield path, value
        return
    if isinstance(value, dict):
        for key, child in value.items():
            yield from leaves(child, path + "/" + key.replace("~", "~0").replace("/", "~1"))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            yield from leaves(child, path + "/" + str(index))
    else:
        yield path, value


def require(condition, detail):
    if not condition:
        raise SystemExit("FAILED: " + detail)


coverage = load(HERE / "coverage.json")
claims = load(HERE / "claim-map.json")
expected = {}
sections = []
for source in coverage["sourceFiles"]:
    file = ROOT / source["path"]
    require(hashlib.sha256(file.read_bytes()).hexdigest() == source["sha256"],
            "report changed: " + source["path"])
    if file.suffix == ".json":
        expected.update({(source["path"], p): v for p, v in leaves(load(file))})
    else:
        lines = file.read_text(encoding="utf-8").splitlines()
        starts = [(i + 1, re.sub(r"^#+ ", "", line)) for i, line in enumerate(lines)
                  if re.match(r"^#+ ", line)]
        for i, (line, title) in enumerate(starts):
            end = starts[i + 1][0] - 1 if i + 1 < len(starts) else len(lines)
            sections.append((source["path"], title, line, end))
actual = {}
for claim in claims:
    key = (claim["file"], claim["path"])
    require(key not in actual, "duplicate field: " + str(key))
    actual[key] = claim["expected"]
    require(claim["group"] in coverage["groups"], "unknown claim group: " + str(key))
    require(claim["sqlFiles"] or claim["group"] in {"META", "EXTERNAL"},
            "unmapped field: " + str(key))
    for name in claim["sqlFiles"]:
        require((HERE / name).is_file(), "SQL missing: " + name)
    locator = claim.get("originalReadback")
    if locator:
        require(locator["script"] == "12-inspect-run-field.sql" and locator["runId"]
                and locator["parentPath"].startswith("$"), "invalid field locator")
require(actual.keys() == expected.keys(), "missing/extra JSON fields")
for key in expected:
    require(type(expected[key]) is type(actual[key]) and expected[key] == actual[key],
            "expected value differs: " + str(key))
require(len(actual) == coverage["scalarCount"] + coverage["emptyContainerCount"], "field count differs")
require(sum("originalReadback" in c for c in claims) == coverage["exactOriginalScalarLocators"],
        "locator count differs")
mapped = [(s["file"], s["heading"], s["startLine"], s["endLine"])
          for s in coverage["markdownSections"]]
require(mapped == sections, "Markdown section coverage differs")
validation = load(HERE / "validation.json")
for script in validation["scripts"]:
    require(hashlib.sha256((HERE / script["file"]).read_bytes()).hexdigest() == script["sha256"],
            "SQL changed since live inspection: " + script["file"])
require(validation["failedComparisons"] == 0, "recorded reconciliation has failures")
require({s["file"] for s in validation["scripts"]} == {p.name for p in HERE.glob("*.sql")},
        "SQL inspection coverage differs")
for file in [HERE / "README.md"]:
    for target in re.findall(r"\]\(([^)]+)\)", file.read_text(encoding="utf-8")):
        if not target.startswith(("https://", "http://", "#")):
            require((file.parent / target.split("#")[0]).exists(), "broken link: " + target)
print(json.dumps({"status": "PASS", "jsonScalars": coverage["scalarCount"],
                  "emptyCollections": coverage["emptyContainerCount"],
                  "originalScalarLocators": coverage["exactOriginalScalarLocators"],
                  "markdownSections": len(sections), "sqlScripts": len(validation["scripts"])}))
