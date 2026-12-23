#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchTools } from "../src/searchEngine.js";

const prototypeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(prototypeRoot, "..");
const corpusPath = path.join(workspaceRoot, "data", "teacher-query-corpus-v2.json");
const indexPath = path.join(prototypeRoot, "public", "data", "tool-search-index-v1.json");
const outputPath = path.join(workspaceRoot, "data", "teacher-query-evaluation-result-v2.json");

const corpus = JSON.parse(readFileSync(corpusPath, "utf8"));
const index = JSON.parse(readFileSync(indexPath, "utf8"));
const validIds = new Set(index.tools.map((tool) => tool.id));

function ratio(hit, total) {
  return total ? Math.round((hit / total) * 1000) / 10 : 0;
}

function summarize(rows) {
  const total = rows.length;
  const relatedExpected = rows.reduce((sum, row) => sum + row.relatedExpected, 0);
  const workflowRows = rows.filter((row) => row.expectedMode === "workflow");
  return {
    count: total,
    top1Accuracy: ratio(rows.filter((row) => row.top1Hit).length, total),
    top3Accuracy: ratio(rows.filter((row) => row.top3Hit).length, total),
    top6Accuracy: ratio(rows.filter((row) => row.top6Hit).length, total),
    relatedRecall: ratio(
      rows.reduce((sum, row) => sum + row.relatedHit, 0),
      relatedExpected,
    ),
    gapRate: ratio(rows.filter((row) => row.mode === "gap").length, total),
    workflowRecall: ratio(
      workflowRows.filter((row) => row.mode === "workflow").length,
      workflowRows.length,
    ),
  };
}

const rows = corpus.cases.map((testCase) => {
  for (const id of [...testCase.primary, ...testCase.related]) {
    if (!validIds.has(id)) throw new Error(`${testCase.id}: invalid tool id ${id}`);
  }
  const result = searchTools(testCase.query, index.tools);
  const directIds = result.direct.map((tool) => tool.id);
  const relatedIds = result.related.map((tool) => tool.id);
  const returnedIds = new Set([...directIds, ...relatedIds]);
  const primary = new Set(testCase.primary);
  const top1Hit = directIds.length > 0 && primary.has(directIds[0]);
  const top3Hit = directIds.slice(0, 3).some((id) => primary.has(id));
  const top6Hit = directIds.slice(0, 6).some((id) => primary.has(id));
  const relatedHit = testCase.related.filter((id) => returnedIds.has(id)).length;
  return {
    id: testCase.id,
    query: testCase.query,
    style: testCase.style,
    split: testCase.split,
    expectedMode: testCase.expectedMode,
    expectedPrimary: testCase.primary,
    expectedRelated: testCase.related,
    returnedTop6: directIds.slice(0, 6),
    returnedRelated: relatedIds,
    mode: result.mode,
    top1Hit,
    top3Hit,
    top6Hit,
    relatedHit,
    relatedExpected: testCase.related.length,
  };
});

const splits = [...new Set(corpus.cases.map((testCase) => testCase.split))];
const styles = [...new Set(corpus.cases.map((testCase) => testCase.style))];
const report = {
  version: "2.0.0",
  corpus: path.basename(corpusPath),
  searchIndexVersion: index.version,
  summary: summarize(rows),
  bySplit: Object.fromEntries(splits.map((split) => [
    split,
    summarize(rows.filter((row) => row.split === split)),
  ])),
  byStyle: Object.fromEntries(styles.map((style) => [
    style,
    summarize(rows.filter((row) => row.style === style)),
  ])),
  failures: rows
    .filter((row) => !row.top3Hit || row.mode === "gap")
    .sort((left, right) =>
      Number(left.top3Hit) - Number(right.top3Hit)
      || left.id.localeCompare(right.id))
    .slice(0, 200),
  cases: rows,
};

writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({
  summary: report.summary,
  bySplit: report.bySplit,
  failureCount: rows.filter((row) => !row.top3Hit || row.mode === "gap").length,
  output: outputPath,
}, null, 2));
