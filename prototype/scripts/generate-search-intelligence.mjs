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

const prototypeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(prototypeRoot, "..");
const catalogPath = path.join(workspaceRoot, "data", "tool-catalog-v1.json");
const cacheDir = path.join(prototypeRoot, "generated", "search-intelligence");
const intelligenceOutput = path.join(workspaceRoot, "data", "search-intelligence-v1.json");
const corpusOutput = path.join(workspaceRoot, "data", "teacher-query-corpus-v2.json");

const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const tools = catalog.tools;
const validIds = new Set(tools.map((tool) => tool.id));
const compactCatalog = tools
  .map((tool) => `${tool.id}｜${tool.category}｜${tool.title}｜${tool.userNeed}｜${tool.output}`)
  .join("\n");

const queryStyles = [
  "direct_result",
  "colloquial",
  "situation",
  "material_start",
  "missing_context",
  "negative_pain",
  "typo_or_abbreviation",
  "combined_followup",
];

const profileSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    id: { type: "string" },
    aliases: {
      type: "array",
      minItems: 5,
      maxItems: 8,
      items: { type: "string" },
    },
    intentPhrases: {
      type: "array",
      minItems: 6,
      maxItems: 10,
      items: { type: "string" },
    },
    concepts: {
      type: "array",
      minItems: 4,
      maxItems: 8,
      items: { type: "string" },
    },
    relatedToolIds: {
      type: "array",
      minItems: 3,
      maxItems: 8,
      items: { type: "string" },
    },
    nextToolIds: {
      type: "array",
      minItems: 0,
      maxItems: 4,
      items: { type: "string" },
    },
    queries: {
      type: "array",
      minItems: 8,
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          style: { enum: queryStyles },
          query: { type: "string" },
          expectedMode: { enum: ["direct", "workflow"] },
          expectedRelatedIds: {
            type: "array",
            minItems: 2,
            maxItems: 6,
            items: { type: "string" },
          },
        },
        required: ["style", "query", "expectedMode", "expectedRelatedIds"],
      },
    },
  },
  required: [
    "id",
    "aliases",
    "intentPhrases",
    "concepts",
    "relatedToolIds",
    "nextToolIds",
    "queries",
  ],
};

const responseSchema = (count) => ({
  type: "object",
  additionalProperties: false,
  properties: {
    profiles: {
      type: "array",
      minItems: count,
      maxItems: count,
      items: profileSchema,
    },
  },
  required: ["profiles"],
});

function promptFor(batchTools) {
  return `你是中国一线教师工作语言研究员、教育产品搜索架构师和信息检索评测专家。

请只针对“本批工具”生成真实教师搜索话术与搜索扩展资料。目标是让教师不用学习提示词，按平时说话方式也能找到正确工具。

本批工具：
${JSON.stringify(batchTools, null, 2)}

完整工具 ID 目录（用于选择真实相关工具，严禁发明 ID）：
${compactCatalog}

每个工具必须完成：
1. aliases：5–8 个短别称或老师常用叫法，避免只删掉“生成器/助手”等后缀。
2. intentPhrases：6–10 个常见意图片段，长度 3–16 个汉字，可匹配“想得到什么、手上有什么、遇到什么麻烦”。
3. concepts：4–8 个稳定概念词，避免“教师、生成、工具、内容”等泛词。
4. relatedToolIds：3–8 个同一任务前后经常连用、或老师容易一起需要的工具。相关不等于标题相似。
5. nextToolIds：0–4 个完成当前工具以后最自然的下一步工具。
6. queries：严格生成 8 条，style 各出现一次且顺序与下列列表一致：
   - direct_result：直接说想得到的成果，但不照抄工具全名；
   - colloquial：办公室里会说的口语，允许“弄一下、咋办、帮我整”等自然表达；
   - situation：先描述教学现场或机构场景；
   - material_start：从已有材料出发，例如试卷、成绩表、教案、聊天记录，但不要假装真的上传；
   - missing_context：刻意不写年级或学科，仍应能识别任务；
   - negative_pain：只说正在头疼的问题或不满意之处；
   - typo_or_abbreviation：包含一个常见错别字、简称、中英文混写或口语缩写，但仍可理解；
   - combined_followup：当前工具是首要任务，同时自然带出一至两个后续任务，expectedMode 写 workflow。
7. 每条 query 6–60 个汉字，像真实老师输入搜索框，不写产品说明，不写“使用XX工具”，不出现真实姓名、电话或学校名称。
8. 同一工具 8 条表达必须明显不同；最多一条出现工具标题中的连续四个字。
9. expectedRelatedIds 必须选 2–6 个真实 ID，体现该句话可能关联或下一步会用到的工具，不能包含当前 id。
10. 不要为了覆盖关键词而堆词；表达要自然，并同时覆盖公办学校、班主任、学科教师、教研组和教培机构等适用角色。
11. 只返回符合 JSON Schema 的结果，不要解释。`;
}

function callGlm(batchLabel, batchTools) {
  const args = [
    "-p",
    "--model", "opus",
    "--effort", "high",
    "--tools", "",
    "--no-session-persistence",
    "--output-format", "json",
    "--json-schema", JSON.stringify(responseSchema(batchTools.length)),
    promptFor(batchTools),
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
    const child = spawn("claude", args, {
      cwd: prototypeRoot,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`GLM-5.2 timed out for ${batchLabel}`));
    }, 8 * 60 * 1000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      if (stdout.length > 30 * 1024 * 1024) child.kill("SIGTERM");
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
        reject(new Error(`GLM-5.2 failed for ${batchLabel}: ${stderr || stdout}`));
        return;
      }
      try {
        const envelope = JSON.parse(stdout);
        if (envelope.subtype !== "success" || !envelope.structured_output) {
          throw new Error(`GLM-5.2 returned no structured output for ${batchLabel}`);
        }
        resolve(envelope.structured_output);
      } catch (error) {
        reject(error);
      }
    });
  });
}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function validateProfile(profile, tool) {
  if (profile.id !== tool.id) throw new Error(`${tool.id}: profile id mismatch`);
  for (const field of ["aliases", "intentPhrases", "concepts"]) {
    profile[field] = uniqueStrings(profile[field]);
  }
  if (profile.aliases.length < 5 || profile.intentPhrases.length < 6 || profile.concepts.length < 4) {
    throw new Error(`${tool.id}: search phrases are not sufficiently diverse`);
  }
  for (const field of ["relatedToolIds", "nextToolIds"]) {
    profile[field] = uniqueStrings(profile[field]);
    for (const id of profile[field]) {
      if (!validIds.has(id) || id === tool.id) {
        throw new Error(`${tool.id}: invalid ${field} id ${id}`);
      }
    }
  }
  if (profile.queries.length !== queryStyles.length) {
    throw new Error(`${tool.id}: expected ${queryStyles.length} queries`);
  }
  profile.queries.forEach((item, index) => {
    if (item.style !== queryStyles[index]) {
      throw new Error(`${tool.id}: query style order mismatch at ${index}`);
    }
    const queryLength = [...item.query.trim()].length;
    if (queryLength < 6 || queryLength > 80) {
      throw new Error(`${tool.id}: invalid query length for ${item.style}`);
    }
    item.query = item.query.trim();
    item.expectedRelatedIds = uniqueStrings(item.expectedRelatedIds);
    if (item.expectedRelatedIds.length < 2) {
      throw new Error(`${tool.id}: query ${item.style} needs at least two related tools`);
    }
    for (const id of item.expectedRelatedIds) {
      if (!validIds.has(id) || id === tool.id) {
        throw new Error(`${tool.id}: invalid query related id ${id}`);
      }
    }
  });
}

const batchSize = 4;
const concurrency = 4;
const jobs = [];
for (let index = 0; index < tools.length; index += batchSize) {
  jobs.push({
    label: `tools-${String(index + 1).padStart(3, "0")}-${String(Math.min(index + batchSize, tools.length)).padStart(3, "0")}`,
    tools: tools.slice(index, index + batchSize),
  });
}

async function generateJob(job) {
  const cachePath = path.join(cacheDir, `${job.label}.json`);
  const validatePayload = (payload) => {
    if (!Array.isArray(payload.profiles) || payload.profiles.length !== job.tools.length) {
      throw new Error(`${job.label}: invalid profile count`);
    }
    payload.profiles.forEach((profile, index) => validateProfile(profile, job.tools[index]));
  };

  if (existsSync(cachePath)) {
    try {
      const cached = JSON.parse(readFileSync(cachePath, "utf8"));
      validatePayload(cached);
      console.log(`Reusing ${job.label}`);
      return cached.profiles;
    } catch (error) {
      console.warn(`Regenerating ${job.label}: ${error.message}`);
    }
  }

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      console.log(`Generating ${job.label} (attempt ${attempt})...`);
      const payload = await callGlm(job.label, job.tools);
      validatePayload(payload);
      writeFileSync(cachePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
      return payload.profiles;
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

function normalizeQuery(value) {
  return value
    .toLowerCase()
    .replace(/[\s，。！？、：；（）()【】《》“”"'·~～—\-_/,.!?;:]/g, "");
}

function splitFor(index) {
  if (index <= 5) return "train";
  if (index === 6) return "validation";
  return "test";
}

function mergeSplit(left, right) {
  const rank = { train: 0, validation: 1, test: 2 };
  return rank[right] > rank[left] ? right : left;
}

if (!process.env.ZHIPU_API_KEY) {
  throw new Error("ZHIPU_API_KEY is required");
}

mkdirSync(cacheDir, { recursive: true });
const profiles = await runPool();
if (profiles.length !== tools.length || new Set(profiles.map((profile) => profile.id)).size !== tools.length) {
  throw new Error("Search intelligence must cover exactly 120 unique tools");
}

const caseMap = new Map();
for (const profile of profiles) {
  profile.queries.forEach((item, index) => {
    const key = normalizeQuery(item.query);
    const candidate = {
      query: item.query,
      style: item.style,
      split: splitFor(index),
      expectedMode: item.expectedMode,
      primary: [profile.id],
      related: [...item.expectedRelatedIds],
    };
    if (!caseMap.has(key)) {
      caseMap.set(key, candidate);
      return;
    }
    const current = caseMap.get(key);
    current.primary = uniqueStrings([...current.primary, profile.id]);
    current.related = uniqueStrings([...current.related, ...item.expectedRelatedIds])
      .filter((id) => !current.primary.includes(id))
      .slice(0, 8);
    current.expectedMode =
      current.expectedMode === "workflow" || item.expectedMode === "workflow"
        ? "workflow"
        : "direct";
    current.split = mergeSplit(current.split, candidate.split);
  });
}

const cases = [...caseMap.values()].map((item, index) => ({
  id: `TQ${String(index + 1).padStart(4, "0")}`,
  ...item,
}));
if (cases.length < 500 || cases.length > 1000) {
  throw new Error(`Teacher query corpus must contain 500–1000 unique cases, received ${cases.length}`);
}

const intelligence = {
  version: "1.0.0",
  generatedBy: "GLM-5.2 via Claude Code",
  toolCount: profiles.length,
  profiles: profiles.map(({ queries, ...profile }) => ({
    ...profile,
    // 只把前六种表达作为检索训练样本；错别字和多任务句不进入索引，
    // 用于检验系统对未见表达的泛化能力。
    searchExamples: queries.slice(0, 6).map((item) => item.query),
  })),
};
const corpus = {
  version: "2.0.0",
  generatedBy: "GLM-5.2 via Claude Code",
  purpose: "覆盖全部 120 项教师工具的真实自然语言搜索评测集",
  count: cases.length,
  splitCounts: Object.fromEntries(["train", "validation", "test"].map((split) => [
    split,
    cases.filter((item) => item.split === split).length,
  ])),
  styleCounts: Object.fromEntries(queryStyles.map((style) => [
    style,
    cases.filter((item) => item.style === style).length,
  ])),
  cases,
};

writeFileSync(intelligenceOutput, `${JSON.stringify(intelligence, null, 2)}\n`, "utf8");
writeFileSync(corpusOutput, `${JSON.stringify(corpus, null, 2)}\n`, "utf8");
console.log(`Generated ${profiles.length} search profiles and ${cases.length} unique teacher queries.`);
