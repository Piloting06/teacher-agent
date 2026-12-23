#!/usr/bin/env node
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = path.resolve(root, "../data/tool-catalog-v1.json");
const outputDir = path.join(root, "generated", "tool-templates");
const canonicalOutput = path.resolve(root, "../data/tool-templates-v1.json");
const workerOutput = path.join(root, "worker", "toolTemplates.generated.js");
const clientTemplateDir = path.join(root, "public", "data", "tool-templates");

const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const tools = catalog.tools;
const categories = [...new Set(tools.map((tool) => tool.category))];

const fieldSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    key: { type: "string" },
    label: { type: "string" },
    type: { enum: ["short_text", "long_text", "select", "number"] },
    required: { type: "boolean" },
    placeholder: { type: "string" },
    help: { type: "string" },
    options: { type: "array", items: { type: "string" }, maxItems: 8 },
  },
  required: ["key", "label", "type", "required", "placeholder", "help", "options"],
};

const templateSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    id: { type: "string" },
    resultName: { type: "string" },
    expertRole: { type: "string" },
    inputFields: {
      type: "array",
      minItems: 3,
      maxItems: 7,
      items: fieldSchema,
    },
    clarifyingQuestions: {
      type: "array",
      minItems: 2,
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          targetField: { type: "string" },
          question: { type: "string" },
          why: { type: "string" },
        },
        required: ["targetField", "question", "why"],
      },
    },
    workflowInstructions: {
      type: "array",
      minItems: 4,
      maxItems: 8,
      items: { type: "string" },
    },
    outputSections: {
      type: "array",
      minItems: 3,
      maxItems: 9,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          key: { type: "string" },
          title: { type: "string" },
          instruction: { type: "string" },
          formatHint: { type: "string" },
        },
        required: ["key", "title", "instruction", "formatHint"],
      },
    },
    qualityChecklist: {
      type: "array",
      minItems: 5,
      maxItems: 8,
      items: { type: "string" },
    },
    guardrails: {
      type: "array",
      minItems: 3,
      maxItems: 7,
      items: { type: "string" },
    },
    exampleInput: {
      type: "object",
      additionalProperties: { type: "string" },
    },
  },
  required: [
    "id",
    "resultName",
    "expertRole",
    "inputFields",
    "clarifyingQuestions",
    "workflowInstructions",
    "outputSections",
    "qualityChecklist",
    "guardrails",
    "exampleInput",
  ],
};

const responseSchema = (count) => ({
  type: "object",
  additionalProperties: false,
  properties: {
    category: { type: "string" },
    templates: {
      type: "array",
      minItems: count,
      maxItems: count,
      items: templateSchema,
    },
  },
  required: ["category", "templates"],
});

// GLM 偶尔会把下拉框示例写成选项的同义表达。这里把已复核过的表达
// 映射回真实选项，避免老师点击“填入示例”后下拉框仍显示“暂不填写”。
const selectExampleOverrides = {
  "P09.activityType": "混合多种",
  "H01.gradeLevel": "三年级",
  "H02.gradeLevel": "初中阶段",
  "E01.difficultyDistribution": "6:3:1（常规单元测试）",
  "E05.variantGoal": "巩固+拔高兼顾",
  "E06.sheetFormat": "A4竖向双面",
  "E06.answerMode": "手写+作图",
  "E07.scoringStyle": "按要点分步（推荐）",
  "G03.motivationSignal": "多类信号同时出现",
  "G03.conversationGoal": "先让学生愿意开口",
  "G06.strengthArea": "理科（物理/化学/生物）",
  "G09.emotionState": "愤怒、对立",
  "G10.highlightFocus": "综合素养",
  "G10.audience": "升学衔接",
  "M07.surveyFocus": "班级氛围（归属感、安全感、公平感）",
  "M07.anonymousMethod": "线上问卷（问卷星、小程序等）",
  "M07.questionStyle": "混合（推荐）",
  "M08.analysisFocus": "课堂冲突/违纪",
  "M08.recordFormat": "文字流水账",
  "M10.spaceType": "教室主题墙",
  "F02.subject": "其他/班主任通用",
  "R08.researchStage": "问题萌芽（只有现象和困惑）",
  "D09.teachingStyle": "故事化（用生活情境引入）",
  "O08.costUnit": "单个成单成本（获客成本）",
};

function normalizeSelectExamples(template) {
  for (const field of template.inputFields) {
    if (field.type !== "select") continue;
    const exampleValue = template.exampleInput[field.key];
    if (!exampleValue || field.options.includes(exampleValue)) continue;

    const override = selectExampleOverrides[`${template.id}.${field.key}`];
    if (override && field.options.includes(override)) {
      template.exampleInput[field.key] = override;
      continue;
    }

    const containedOptions = field.options.filter((option) =>
      exampleValue.includes(option) || option.includes(exampleValue));
    if (containedOptions.length === 1) {
      template.exampleInput[field.key] = containedOptions[0];
    }
  }
}

function categoryPrompt(category, categoryTools) {
  return `你是教师AI产品的首席提示词架构师和一线教学工作流专家。
请为“${category}”场景下列出的 ${categoryTools.length} 个教师工具分别设计一套可直接用于生产环境的生成模板。

工具目录：
${JSON.stringify(categoryTools, null, 2)}

统一要求：
1. 必须为目录中的每个 id 生成且只生成一项，顺序与目录一致，不得改名、漏项或新增工具。
2. 每项 inputFields 必须包含 key 为 task 的必填 long_text 字段，label 要用老师听得懂的中文；其余字段根据工具定制。
3. 年级和学科只能作为选填信息，不得成为使用前提。暂不使用 file 类型；已有材料统一用 materialText 长文本字段。
4. 字段 key、输出 section key 使用简洁英文 camelCase；所有面向老师的文字使用自然、专业、易懂的中文。
5. workflowInstructions 必须具体说明如何分析、组织、生成和复核，避免“根据需求生成”一类空话。
6. outputSections 必须与工具承诺的输出一致，能够让老师直接修改、复制或导出；formatHint 说明适合列表、表格、分段文本或步骤。
7. qualityChecklist 必须能逐项判断好坏，强调准确、可执行、前后一致、信息不足不虚构。
8. guardrails 必须包含“不虚构未提供事实”“涉及学生数据时匿名化”“重要结论由教师复核”，并补充该工具特有风险。
9. 学生心理支持类不得诊断疾病、不得替代专业人员；遇到自伤、伤人或安全风险必须建议立即联系监护人、学校专业人员和当地紧急服务。
10. 考试、成绩、招生、续费和机构运营类不得替教师作高风险自动决策，不得伪造数据、政策或承诺。
11. exampleInput 必须覆盖所有 required 字段，内容真实、简洁，不包含真实姓名、电话、身份证号等个人信息。
12. 不要写 Markdown，不要解释过程，只返回符合结构的结果。`;
}

function assertTemplate(template, tool) {
  if (template.id !== tool.id) {
    throw new Error(`${tool.category}: expected ${tool.id}, received ${template.id}`);
  }
  const keys = template.inputFields.map((field) => field.key);
  if (!keys.includes("task")) throw new Error(`${tool.id}: missing task field`);
  if (new Set(keys).size !== keys.length) throw new Error(`${tool.id}: duplicate field key`);
  if (!template.inputFields.find((field) => field.key === "task")?.required) {
    throw new Error(`${tool.id}: task must be required`);
  }
  const sectionKeys = template.outputSections.map((section) => section.key);
  if (new Set(sectionKeys).size !== sectionKeys.length) {
    throw new Error(`${tool.id}: duplicate output section key`);
  }
  const requiredKeys = template.inputFields.filter((field) => field.required).map((field) => field.key);
  for (const key of requiredKeys) {
    if (!String(template.exampleInput[key] || "").trim()) {
      throw new Error(`${tool.id}: exampleInput missing required ${key}`);
    }
  }
  for (const field of template.inputFields) {
    const exampleValue = template.exampleInput[field.key];
    if (field.type === "select" && exampleValue && !field.options.includes(exampleValue)) {
      throw new Error(`${tool.id}: exampleInput ${field.key} is not a valid option`);
    }
  }
}

function callClaude(category, categoryTools) {
  const args = [
    "-p",
    "--model", "opus",
    "--effort", "max",
    "--tools", "",
    "--no-session-persistence",
    "--output-format", "json",
    "--json-schema", JSON.stringify(responseSchema(categoryTools.length)),
    categoryPrompt(category, categoryTools),
  ];
  const env = {
    ...process.env,
    ANTHROPIC_BASE_URL: "https://open.bigmodel.cn/api/anthropic",
    ANTHROPIC_AUTH_TOKEN: process.env.ZHIPU_API_KEY,
    ANTHROPIC_DEFAULT_OPUS_MODEL: "glm-5.2",
    ANTHROPIC_DEFAULT_SONNET_MODEL: "glm-5.2",
    ANTHROPIC_DEFAULT_HAIKU_MODEL: "glm-4.7",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    API_TIMEOUT_MS: "3000000",
  };

  return new Promise((resolve, reject) => {
    const child = spawn("claude", args, { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`GLM-5.2 timed out for ${category}`));
    }, 5 * 60 * 1000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      if (stdout.length > 20 * 1024 * 1024) child.kill("SIGTERM");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`GLM-5.2 failed for ${category}: ${stderr || stdout}`));
        return;
      }
      try {
        const envelope = JSON.parse(stdout);
        if (envelope.subtype !== "success" || !envelope.structured_output) {
          throw new Error(`GLM-5.2 returned no structured output for ${category}`);
        }
        resolve(envelope.structured_output);
      } catch (error) {
        reject(error);
      }
    });
  });
}

function publicManifest(template, tool) {
  return {
    id: template.id,
    category: tool.category,
    title: tool.title,
    resultName: template.resultName,
    inputFields: template.inputFields,
    clarifyingQuestions: template.clarifyingQuestions,
    outputSections: template.outputSections.map(({ key, title, formatHint }) => ({
      key,
      title,
      formatHint,
    })),
    qualityChecklist: template.qualityChecklist,
    exampleInput: template.exampleInput,
  };
}

if (!process.env.ZHIPU_API_KEY) {
  throw new Error("ZHIPU_API_KEY is required");
}

mkdirSync(outputDir, { recursive: true });
const batchSize = 2;
const concurrency = 4;
const jobs = [];

for (const category of categories) {
  const categoryTools = tools.filter((tool) => tool.category === category);
  for (let index = 0; index < categoryTools.length; index += batchSize) {
    const batchTools = categoryTools.slice(index, index + batchSize);
    const categoryIndex = categories.indexOf(category) + 1;
    const batchIndex = Math.floor(index / batchSize) + 1;
    jobs.push({
      category,
      tools: batchTools,
      label: `${String(categoryIndex).padStart(2, "0")}-${category}-${String(batchIndex).padStart(2, "0")}`,
    });
  }
}

async function generateJob(job) {
  const cachePath = path.join(outputDir, `${job.label}.json`);
  let payload;

  const validatePayload = (candidate) => {
    if (candidate.category !== job.category || candidate.templates.length !== job.tools.length) {
      throw new Error(`${job.label}: invalid category payload`);
    }
    candidate.templates.forEach((template, index) => {
      normalizeSelectExamples(template);
      assertTemplate(template, job.tools[index]);
    });
  };

  if (existsSync(cachePath)) {
    try {
      payload = JSON.parse(readFileSync(cachePath, "utf8"));
      validatePayload(payload);
      console.log(`Reusing ${job.label}`);
      console.log(`Completed ${job.label}`);
      return payload.templates;
    } catch (error) {
      console.warn(`Regenerating invalid cache ${job.label}: ${error.message}`);
    }
  }

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      console.log(`Generating ${job.label} (attempt ${attempt})...`);
      payload = await callClaude(job.category, job.tools);
      validatePayload(payload);
      writeFileSync(cachePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
      console.log(`Completed ${job.label}`);
      return payload.templates;
    } catch (error) {
      if (attempt === 3) throw error;
      console.warn(`Retrying ${job.label}: ${error.message}`);
    }
  }

  throw new Error(`${job.label}: exhausted retries`);
}

async function runPool() {
  const results = new Array(jobs.length);
  let cursor = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (cursor < jobs.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await generateJob(jobs[index]);
    }
  });
  await Promise.all(workers);
  return results.flat();
}

const allTemplates = await runPool();

if (allTemplates.length !== 120 || new Set(allTemplates.map((template) => template.id)).size !== 120) {
  throw new Error("Template library must contain exactly 120 unique tools");
}

const canonical = {
  version: "1.0.0",
  generatedBy: "GLM-5.2 via Claude Code",
  count: allTemplates.length,
  templates: allTemplates,
};
const manifest = {
  version: canonical.version,
  count: canonical.count,
  templates: allTemplates.map((template, index) => publicManifest(template, tools[index])),
};

mkdirSync(clientTemplateDir, { recursive: true });
writeFileSync(canonicalOutput, `${JSON.stringify(canonical, null, 2)}\n`, "utf8");
writeFileSync(
  workerOutput,
  `// Generated by scripts/generate-tool-templates.mjs. Do not edit manually.\nexport const TOOL_TEMPLATES = ${JSON.stringify(allTemplates)};\n`,
  "utf8",
);
for (const template of manifest.templates) {
  writeFileSync(
    path.join(clientTemplateDir, `${template.id}.json`),
    `${JSON.stringify(template)}\n`,
    "utf8",
  );
}

console.log(`Generated and validated ${allTemplates.length} tool templates.`);
