"""Validate published records and assemble the browser's submission data."""

import json
import math
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OMEGA = {"0.0", "0.5", "1.0"}
SPLITS = {"web", "ego", "tv", "vad"}
CATEGORIES = {"proprietary", "open-weight", "streaming"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def score(value):
    return type(value) in (int, float) and math.isfinite(value) and 0 <= value <= 100


def web_url(value):
    if not isinstance(value, str):
        return False
    url = urlsplit(value)
    return url.scheme == "https" and bool(url.hostname)


def validate(record, seen, submission=None):
    for field in ("id", "model", "harness"):
        require(isinstance(record[field], str) and record[field].strip(), f"Missing {field}")
    identity = record["id"]
    require(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", identity), f"Invalid ID {identity}")
    require(identity not in seen, f"Duplicate ID {identity}")
    require(record["category"] in CATEGORIES, f"{identity}: invalid category")
    if "modelUrl" in record:
        url = record["modelUrl"]
        require(web_url(url), f"{identity}: modelUrl must be an HTTPS URL")
        if record["category"] != "proprietary":
            require(urlsplit(url).hostname in {"github.com", "huggingface.co"},
                    f"{identity}: modelUrl must link to GitHub or Hugging Face for an open model")
    require(set(record["scores"]) == OMEGA, f"{identity}: expected all three omega values")
    for weight, scores in record["scores"].items():
        expected = SPLITS if submission else SPLITS | {"mean"}
        require(set(scores) == expected, f"{identity}: unexpected fields at omega {weight}")
        require(all(score(value) for value in scores.values()), f"{identity}: invalid score")
        mean = sum(scores[split] for split in sorted(SPLITS)) / len(SPLITS)
        if submission:
            scores["mean"] = round(mean, 2)
        else:
            require(abs(mean - scores["mean"]) <= 0.011, f"{identity}: mean disagrees with splits")
    if submission:
        require(submission.stem == identity, f"{identity}: filename must match ID")
        require(isinstance(record["version"], str) and record["version"].strip(), f"{identity}: missing version")
        for field in ("evaluation", "evidence"):
            require(web_url(record[field]), f"{identity}: {field} must be an HTTPS URL")
    seen.add(identity)


def main():
    seed = read(DATA / "table-6.json")
    jev = read(DATA / "jev-results.json")
    maintainer_results = read(DATA / "maintainer-results.json")
    published = seed + jev + maintainer_results
    seen = set()
    for record in published:
        validate(record, seen)

    submissions = []
    for path in sorted((DATA / "results").glob("*.json")):
        record = read(path)
        validate(record, seen, submission=path)
        submissions.append(record)

    published_ids = {record["id"] for record in published}
    measurements = read(DATA / "efficiency.json")
    require(set(measurements) == {"time", "tokens"}, "Expected timing and token data")
    for kind, records in measurements.items():
        require(records, f"Missing {kind} data")
        models = set()
        measured_count = 0
        for record in records:
            model = record["model"]
            require(isinstance(model, str) and model.strip() and model not in models,
                    f"Invalid or duplicate model in {kind} data")
            models.add(model)
            require(record["rankingId"] in published_ids, f"{model}: unknown ranking ID")
            value = record["value"]
            if kind == "time" and value is None:
                continue
            require(type(value) in (int, float) and math.isfinite(value) and value > 0,
                    f"{model}: invalid {kind} measurement")
            measured_count += 1
        require(measured_count, f"No measured {kind} results")

    output = DATA / "submissions.json"
    output.write_text(json.dumps(maintainer_results + submissions, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Validated {len(published)} ranking entries, {len(submissions)} submissions, and {sum(map(len, measurements.values()))} efficiency entries.")


if __name__ == "__main__":
    main()
