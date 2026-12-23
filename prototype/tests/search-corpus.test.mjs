import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { searchTools } from "../src/searchEngine.js";

const corpus = JSON.parse(
  await readFile(new URL("../../data/teacher-query-corpus-v2.json", import.meta.url), "utf8"),
);
const index = JSON.parse(
  await readFile(new URL("../public/data/tool-search-index-v1.json", import.meta.url), "utf8"),
);
const holdoutCases = corpus.cases.filter((item) =>
  item.split === "validation" || item.split === "test");

function top3Accuracy(cases) {
  let hits = 0;
  for (const testCase of cases) {
    const primary = new Set(testCase.primary);
    const result = searchTools(testCase.query, index.tools);
    if (result.direct.slice(0, 3).some((tool) => primary.has(tool.id))) hits += 1;
  }
  return hits / cases.length;
}

test("教师话术语料覆盖 120 项、8 种表达和 960 条唯一查询", () => {
  assert.equal(corpus.count, 960);
  assert.equal(new Set(corpus.cases.map((item) => item.query)).size, corpus.count);
  assert.equal(new Set(corpus.cases.flatMap((item) => item.primary)).size, 120);
  assert.deepEqual(corpus.splitCounts, {
    train: 720,
    validation: 120,
    test: 120,
  });
  assert.equal(Object.keys(corpus.styleCounts).length, 8);
  for (const count of Object.values(corpus.styleCounts)) assert.equal(count, 120);
});

test("未进入索引的错别字与多任务话术仍保持稳定 Top-3 召回", () => {
  const validation = holdoutCases.filter((item) => item.split === "validation");
  const testCases = holdoutCases.filter((item) => item.split === "test");

  assert.ok(top3Accuracy(validation) >= 0.95, "错别字与简称组 Top-3 应不低于 95%");
  assert.ok(top3Accuracy(testCases) >= 0.9, "多任务留出组 Top-3 应不低于 90%");

  for (const testCase of holdoutCases) {
    const result = searchTools(testCase.query, index.tools);
    assert.notEqual(result.mode, "gap", `${testCase.id} 不应进入空结果`);
  }
});
