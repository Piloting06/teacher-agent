import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { searchTools } from "../src/searchEngine.js";

const payload = JSON.parse(
  await readFile(new URL("../public/data/tool-search-index-v1.json", import.meta.url), "utf8"),
);
const tools = payload.tools;

test("宽关键词“试卷”同时返回直接相关和可能相关工具", () => {
  const result = searchTools("试卷", tools);
  const returnedIds = [...result.direct, ...result.related].map((tool) => tool.id);

  assert.ok(result.direct.length >= 6);
  assert.ok(result.related.length >= 4);
  assert.ok(returnedIds.includes("E04"), "应召回智能组卷器");
  assert.ok(returnedIds.includes("E09"), "应召回扫描试卷批改器");
  assert.ok(returnedIds.includes("D03"), "应召回试卷讲评 PPT");
  assert.match(result.message, /出卷|试卷/);
  assert.ok(result.clarification?.options.length >= 4);
});

test("自然语言“做一份试卷”不会进入空结果", () => {
  const result = searchTools("做一份试卷", tools);
  assert.notEqual(result.mode, "gap");
  assert.ok(result.direct.length > 1);
});

test("常见宽关键词都能触发多结果召回", () => {
  for (const keyword of ["作业", "课件", "教案", "错题", "成绩", "家长", "排课"]) {
    const result = searchTools(keyword, tools);
    assert.notEqual(result.mode, "gap", `${keyword} 不应进入空结果`);
    assert.ok(result.direct.length >= 3, `${keyword} 应返回多个直接相关工具`);
  }
});

test("澄清选项作为独立上下文聚焦，不拼接用户原句", () => {
  const result = searchTools("这张卷子有点问题", tools, {
    preferredIds: ["E08", "E07"],
    skipClarification: true,
    refinementLabel: "检查试卷内容",
  });

  assert.equal(result.clarification, null);
  assert.equal(result.direct[0].id, "E08");
  assert.match(result.direct[0].reason, /检查试卷内容/);
});

test("常见错别字、中英文混写和简称能归一化到正确任务", () => {
  const cases = [
    ["帮我写个jiàoàn，流程环节都要全", "P06"],
    ["这张卷子做个variant版本，难度持平", "E05"],
    ["卷子好了，配个answer sheet，要带机读区", "E06"],
    ["说客稿怎么列大纲", "R01"],
    ["做个提份路径图给家长，要分阶段", "T07"],
  ];
  for (const [query, expectedId] of cases) {
    const result = searchTools(query, tools);
    assert.ok(
      result.direct.slice(0, 3).some((tool) => tool.id === expectedId),
      `${query} 应在前三位召回 ${expectedId}`,
    );
  }
});

test("多任务描述优先保留第一项工作并返回后续关联", () => {
  const result = searchTools(
    "先把这批作业判完标出问题，然后汇总全班共性错误，再准备讲评课",
    tools,
  );
  const topIds = result.direct.slice(0, 3).map((tool) => tool.id);
  const returnedIds = [...result.direct, ...result.related].map((tool) => tool.id);

  assert.ok(topIds.includes("H04"), "第一项应优先包含作业批改");
  assert.ok(returnedIds.includes("H06"), "应关联作业共性问题分析");
  assert.ok(returnedIds.includes("H07") || returnedIds.includes("D03"), "应关联讲评工具");
  assert.equal(result.mode, "workflow");
  assert.equal(result.workflows[0]?.name, "作业反馈闭环");
});
