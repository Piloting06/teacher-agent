#!/usr/bin/env python3
"""运行固定搜索回归集，输出 Top 1、Top 3、召回和模式指标。"""

import argparse
import json
from pathlib import Path
import sys
from typing import Any, Dict, List


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from search_router.router import SearchRouter  # noqa: E402


def ratio(numerator: int, denominator: int) -> float:
    return round(numerator / denominator * 100, 1) if denominator else 0.0


def evaluate(router: SearchRouter, cases: List[Dict[str, Any]]) -> Dict[str, Any]:
    strong_cases = [case for case in cases if case["coverage"] == "strong"]
    vague_cases = [case for case in cases if case["type"] == "vague"]
    workflow_cases = [
        case for case in cases
        if case["type"] == "workflow" and case["coverage"] == "strong"
    ]
    gap_cases = [case for case in cases if case["coverage"] == "gap"]

    rows = []
    top1_hits = 0
    top3_hits = 0
    related_hits = 0
    related_total = 0
    vague_mode_hits = 0
    workflow_mode_hits = 0
    gap_mode_hits = 0

    for case in cases:
        result = router.search(case["query"])
        direct_ids = [item["id"] for item in result["directResults"]]
        related_ids = [item["id"] for item in result["relatedResults"]]
        primary = set(case["primary"])
        expected_related = set(case["related"])

        top1 = bool(primary and direct_ids and direct_ids[0] in primary)
        top3 = bool(primary and primary.intersection(direct_ids[:3]))
        returned = set(direct_ids + related_ids)
        relation_count = len(expected_related.intersection(returned))

        if case["coverage"] == "strong":
            top1_hits += int(top1)
            top3_hits += int(top3)
            related_hits += relation_count
            related_total += len(expected_related)
        if case["type"] == "vague":
            expected_clarify = case["coverage"] in {"partial", "gap"}
            actual_clarify = result["mode"] in {"clarify", "gap", "safety"}
            vague_mode_hits += int(expected_clarify == actual_clarify)
        if case["type"] == "workflow" and case["coverage"] == "strong":
            workflow_mode_hits += int(result["mode"] == "workflow")
        if case["coverage"] == "gap":
            gap_mode_hits += int(result["mode"] in {"gap", "safety", "clarify"})

        rows.append({
            "id": case["id"],
            "query": case["query"],
            "coverage": case["coverage"],
            "expectedPrimary": case["primary"],
            "returnedTop3": direct_ids[:3],
            "mode": result["mode"],
            "top1Hit": top1,
            "top3Hit": top3,
            "relatedHit": relation_count,
            "relatedExpected": len(expected_related),
        })

    summary = {
        "caseCount": len(cases),
        "strongCaseCount": len(strong_cases),
        "top1Accuracy": ratio(top1_hits, len(strong_cases)),
        "top3Accuracy": ratio(top3_hits, len(strong_cases)),
        "relatedRecall": ratio(related_hits, related_total),
        "vagueModeAccuracy": ratio(vague_mode_hits, len(vague_cases)),
        "workflowModeAccuracy": ratio(workflow_mode_hits, len(workflow_cases)),
        "gapSafetyAccuracy": ratio(gap_mode_hits, len(gap_cases)),
    }
    return {"summary": summary, "cases": rows}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--cases",
        type=Path,
        default=ROOT / "data" / "search-evaluation-v1.json",
    )
    parser.add_argument("--json", action="store_true")
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT / "data" / "search-evaluation-result-v1.json",
    )
    args = parser.parse_args()

    payload = json.loads(args.cases.read_text(encoding="utf-8"))
    report = evaluate(SearchRouter(), payload["cases"])
    args.output.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    if args.json:
        print(json.dumps(report["summary"], ensure_ascii=False, indent=2))
    else:
        for key, value in report["summary"].items():
            print("{}: {}".format(key, value))
        print("details: {}".format(args.output))


if __name__ == "__main__":
    main()
