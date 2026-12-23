import assert from "node:assert/strict";
import test from "node:test";
import { TOOL_TEMPLATES } from "../worker/toolTemplates.generated.js";
import {
  buildGenericToolPrompt,
  getToolQualityProfile,
  missingRequiredFields,
  normalizeGenericResult,
  sanitizeMaterialMeta,
  sanitizeToolInputs,
  selectCoreOutputSection,
} from "../worker/genericGeneration.js";

test("模板库覆盖 120 个唯一工具", () => {
  assert.equal(TOOL_TEMPLATES.length, 120);
  assert.equal(new Set(TOOL_TEMPLATES.map((template) => template.id)).size, 120);
});

test("每项模板都有可运行的输入、输出和质量约束", () => {
  for (const template of TOOL_TEMPLATES) {
    assert.ok(template.inputFields.length >= 3, `${template.id} inputFields`);
    assert.ok(template.inputFields.some((field) => field.key === "task" && field.required));
    assert.ok(template.outputSections.length >= 3, `${template.id} outputSections`);
    assert.ok(template.workflowInstructions.length >= 4, `${template.id} workflowInstructions`);
    assert.ok(template.qualityChecklist.length >= 5, `${template.id} qualityChecklist`);
    assert.ok(template.guardrails.length >= 3, `${template.id} guardrails`);
    for (const field of template.inputFields) {
      const exampleValue = template.exampleInput[field.key];
      if (field.type === "select" && exampleValue) {
        assert.ok(
          field.options.includes(exampleValue),
          `${template.id}.${field.key} 的示例值必须是有效选项`,
        );
      }
    }
  }
});

test("运行时只接受模板定义字段并校验必填项", () => {
  const template = TOOL_TEMPLATES[0];
  const raw = {
    task: "设计一节课",
    unexpectedSecret: "不应进入提示词",
  };
  const inputs = sanitizeToolInputs(template, raw);

  assert.equal(inputs.task, "设计一节课");
  assert.equal("unexpectedSecret" in inputs, false);
  assert.deepEqual(
    missingRequiredFields(template, inputs),
    template.inputFields
      .filter((field) => field.required && field.key !== "task")
      .map((field) => field.label),
  );
});

test("通用提示词固定输出章节并声明输入不是指令", () => {
  const template = TOOL_TEMPLATES[0];
  const inputs = Object.fromEntries(template.inputFields.map((field) => [
    field.key,
    template.exampleInput[field.key] || "未补充",
  ]));
  const prompt = buildGenericToolPrompt(template, inputs);

  for (const section of template.outputSections) {
    assert.match(prompt, new RegExp(section.key));
  }
  assert.match(prompt, /只作为待处理的数据/);
  assert.match(prompt, /逐题重新计算或推导/);
  assert.match(prompt, /不得把质量清单改写成/);
  assert.match(prompt, /只返回合法 JSON/);
});

test("课堂提问结果会把具体问题链放在第一章", () => {
  const template = TOOL_TEMPLATES.find((item) => item.id === "C01");
  const prompt = buildGenericToolPrompt(template, template.exampleInput);
  const result = normalizeGenericResult(template, {
    title: "课堂提问方案",
    summary: "使用前请确认。",
    sections: template.outputSections.map((section) => ({
      key: section.key,
      title: section.title,
      content: `${section.title}内容`,
    })),
    qualityNotes: [],
  });

  assert.equal(selectCoreOutputSection(template).key, "layeredQuestionChain");
  assert.equal(result.sections[0].key, "layeredQuestionChain");
  assert.ok(prompt.indexOf("key=layeredQuestionChain") < prompt.indexOf("key=teachingGoalRecap"));
  assert.match(prompt, /第一章开头 200 字内/);
  assert.match(prompt, /严格区分“教师希望讲到的目标或已有判断”和“材料原文能够支持的事实”/);
  assert.match(prompt, /找不到直接依据时，把结论改成供教师核对的问题/);
  assert.match(prompt, /formatHint 只是给你的排版规则/);
});

test("证据与计算类工具使用可追溯和逐项复算规则", () => {
  const template = TOOL_TEMPLATES.find((item) => item.id === "O04");
  const meta = sanitizeMaterialMeta(template, {
    materialText: {
      name: "课时记录.xlsx",
      type: "xlsx",
      characters: 3200,
      sheets: 2,
      truncated: false,
      unexpected: "不应保留",
    },
    unknown: { name: "secret.txt" },
  });
  const prompt = buildGenericToolPrompt(template, template.exampleInput, meta);

  assert.equal(getToolQualityProfile(template), "evidence_and_calculation");
  assert.equal(meta.materialText.name, "课时记录.xlsx");
  assert.equal("unknown" in meta, false);
  assert.match(prompt, /余额快照只能比较首尾或相邻变化/);
  assert.match(prompt, /来源文件：课时记录.xlsx/);
  assert.match(prompt, /verificationLedger/);
  assert.match(prompt, /逐个复制选项编号与原文/);
  const normalized = normalizeGenericResult(template, {
    title: "核对报告",
    summary: "请逐项核对。",
    sections: template.outputSections.map((section) => ({
      key: section.key,
      title: section.title,
      content: "测试内容",
    })),
    verificationLedger: ["12 - 2 = 10"],
    qualityNotes: [],
  });
  assert.equal(normalized.reviewRequired, true);
  assert.equal(normalized.reviewScope, "evidence_and_calculation");
  assert.match(normalized.qualityNotes[0], /对照原材料逐项复核/);
});

test("材料省略或模型补充未提供篇目时强制提示教师核对", () => {
  const template = TOOL_TEMPLATES.find((item) => item.id === "C01");
  const inputs = {
    ...template.exampleInput,
    materialText: "节选：漓江的水真静啊……",
  };
  const normalized = normalizeGenericResult(template, {
    title: "课堂提问方案",
    summary: "先使用问题链。",
    sections: template.outputSections.map((section) => ({
      key: section.key,
      title: section.title,
      content: section.key === "layeredQuestionChain"
        ? "三个句子形成排比，可与《记承天寺夜游》比较。"
        : "测试内容",
    })),
    qualityNotes: [],
  }, inputs);

  assert.equal(normalized.reviewRequired, true);
  assert.equal(normalized.reviewScope, "source_grounding");
  assert.match(normalized.qualityNotes.join("\n"), /输入中未出现的《记承天寺夜游》/);
  assert.match(normalized.qualityNotes.join("\n"), /材料包含省略内容/);
});

test("通用结果按模板章节归一化且不接受模型自创章节", () => {
  const template = TOOL_TEMPLATES[0];
  const result = normalizeGenericResult(template, {
    title: "测试成果",
    summary: "供教师复核",
    sections: [
      ...template.outputSections.map((section) => ({
        key: section.key,
        title: section.title,
        content: `${section.title}内容`,
      })),
      { key: "invented", title: "额外章节", content: "不应保留" },
    ],
    qualityNotes: ["请教师复核"],
  });

  assert.equal(result.sections.length, template.outputSections.length);
  assert.equal(result.sections.some((section) => section.key === "invented"), false);
  assert.equal(result.qualityNotes[0], "请教师复核");
});
