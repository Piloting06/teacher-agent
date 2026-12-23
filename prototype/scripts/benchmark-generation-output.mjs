#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baseUrl = process.env.GENERATION_BASE_URL || "http://127.0.0.1:8796";
const label = process.argv[2] || "current";
const requestedIds = new Set(process.argv.slice(3));
const cases = [
  { id: "C01", coreTerms: ["问题", "提问", "追问", "回答"] },
  { id: "E08", coreTerms: ["试卷", "题目", "风险", "检查"] },
  { id: "F04", coreTerms: ["家长会", "议程", "沟通", "家长"] },
  { id: "O04", coreTerms: ["课时", "消课", "异常", "核对"] },
].filter((item) => !requestedIds.size || requestedIds.has(item.id));

function readTemplate(id) {
  return JSON.parse(readFileSync(path.join(root, "public", "data", "tool-templates", `${id}.json`), "utf8"));
}

function measure(template, result, elapsedMs) {
  const sections = Array.isArray(result?.sections) ? result.sections : [];
  const firstScreenText = [
    result?.title,
    result?.summary,
    sections[0]?.title,
    sections[0]?.content,
  ].filter(Boolean).join("\n");
  const allText = [
    result?.title,
    result?.summary,
    ...sections.flatMap((section) => [section.title, section.content]),
  ].filter(Boolean).join("\n");
  const currentCase = cases.find((item) => item.id === template.id);
  const coreHits = currentCase.coreTerms.filter((term) => firstScreenText.includes(term));
  const genericMatches = allText.match(/结合实际|根据.{0,8}需求|因材施教|建议教师|可根据.{0,12}调整/g) || [];
  const unresolvedMatches = allText.match(/待教师确认|信息不足|未提供|请补充/g) || [];
  const sectionLengths = sections.map((section) => String(section.content || "").length);

  return {
    elapsedMs,
    sectionCoverage: template.outputSections.length
      ? sections.filter((section) => String(section.content || "").trim()).length / template.outputSections.length
      : 0,
    averageSectionChars: sectionLengths.length
      ? Math.round(sectionLengths.reduce((sum, value) => sum + value, 0) / sectionLengths.length)
      : 0,
    coreTermsExpected: currentCase.coreTerms,
    coreTermsFoundAboveFold: coreHits,
    coreFocusRate: coreHits.length / currentCase.coreTerms.length,
    genericPhraseCount: genericMatches.length,
    unresolvedMarkerCount: unresolvedMatches.length,
  };
}

const output = {
  version: "1.0.0",
  label,
  generatedAt: new Date().toISOString(),
  baseUrl,
  cases: [],
};

for (const item of cases) {
  const template = readTemplate(item.id);
  const startedAt = performance.now();
  const response = await fetch(`${baseUrl}/api/generations/tool`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      toolId: template.id,
      inputs: template.exampleInput,
    }),
  });
  const payload = await response.json();
  const elapsedMs = Math.round(performance.now() - startedAt);
  if (!response.ok) {
    output.cases.push({
      id: item.id,
      title: template.title,
      elapsedMs,
      error: payload.error || `HTTP ${response.status}`,
    });
    continue;
  }
  output.cases.push({
    id: item.id,
    title: template.title,
    result: payload.result,
    metrics: measure(template, payload.result, elapsedMs),
  });
  console.log(`${item.id} ${template.title}: ${(elapsedMs / 1000).toFixed(1)}s`);
}

const dataDir = path.resolve(root, "../data");
mkdirSync(dataDir, { recursive: true });
const outputPath = path.join(dataDir, `generation-quality-${label}.json`);
writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(`Saved ${outputPath}`);
