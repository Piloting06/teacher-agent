import {
  buildGenericSystemPrompt,
  buildGenericToolPrompt,
  getToolQualityProfile,
  getToolTemplate,
  missingRequiredFields,
  normalizeGenericResult,
  sanitizeMaterialMeta,
  sanitizeToolInputs,
} from "./genericGeneration.js";

const ZHIPU_COMPLETIONS_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions";
const DEFAULT_ZHIPU_MODEL = "glm-4-flash-250414";
const MAX_TASK_LENGTH = 4000;
const MAX_MATERIAL_LENGTH = 24000;
const requestLog = new Map();

function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...init.headers,
    },
  });
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function asStringArray(value) {
  return Array.isArray(value)
    ? value.map((item) => cleanText(item, 1200)).filter(Boolean).slice(0, 12)
    : [];
}

function normalizeLessonPlan(raw, input) {
  const objectives = Array.isArray(raw?.objectives)
    ? raw.objectives.slice(0, 6).map((item, index) => ({
      dimension: cleanText(item?.dimension, 80) || `目标 ${index + 1}`,
      content: cleanText(item?.content, 800),
      evidence: cleanText(item?.evidence, 500),
    }))
    : [];

  const flow = Array.isArray(raw?.flow)
    ? raw.flow.slice(0, 12).map((item, index) => ({
      phase: cleanText(item?.phase, 100) || `环节 ${index + 1}`,
      minutes: cleanText(String(item?.minutes ?? ""), 30),
      teacherActions: cleanText(item?.teacherActions, 1500),
      studentActions: cleanText(item?.studentActions, 1500),
      purpose: cleanText(item?.purpose, 800),
    }))
    : [];

  const homework = Array.isArray(raw?.homework)
    ? raw.homework.slice(0, 6).map((item, index) => ({
      level: cleanText(item?.level, 80) || `任务 ${index + 1}`,
      task: cleanText(item?.task, 1200),
      purpose: cleanText(item?.purpose, 600),
    }))
    : [];

  return {
    title: cleanText(raw?.title, 180) || `${input.subject || ""}${input.topic || "课堂"}教案`,
    overview: cleanText(raw?.overview, 1800),
    objectives,
    keyPoints: {
      key: cleanText(raw?.keyPoints?.key, 1000),
      difficult: cleanText(raw?.keyPoints?.difficult, 1000),
      strategies: cleanText(raw?.keyPoints?.strategies, 1200),
    },
    preparation: {
      teacher: cleanText(raw?.preparation?.teacher, 1000),
      student: cleanText(raw?.preparation?.student, 1000),
    },
    flow,
    assessment: asStringArray(raw?.assessment),
    homework,
    boardDesign: cleanText(raw?.boardDesign, 1600),
    reflectionPrompts: asStringArray(raw?.reflectionPrompts),
  };
}

function buildLessonPlanPrompt(input) {
  const context = [
    `课题：${input.topic}`,
    `年级：${input.grade || "未指定"}`,
    `学科：${input.subject || "未指定"}`,
    `课时：${input.duration || "45 分钟"}`,
    `课型：${input.lessonType || "新授课"}`,
    `具体需求：${input.task}`,
    `学情或特殊要求：${input.learningNeeds || "未提供"}`,
    `已有材料：${input.materialText || "未提供"}`,
  ].join("\n");

  return `请根据以下教师需求生成一份能直接用于备课和课堂实施的中文教案。

${context}

要求：
1. 不虚构教材版本、课文原句、实验数据或学生情况；信息不足时使用通用且可调整的表述。
2. 教学目标必须可观察、可评价，并写出对应的达成证据。
3. 教学流程的时间总和应接近给定课时；教师活动与学生活动要具体可执行。
4. 重难点、评价和作业必须与教学目标一致。
5. 作业至少包含基础、巩固、提升三个层次。
6. 只返回合法 JSON，不要输出 Markdown 代码块或额外解释。

JSON 结构必须严格为：
{
  "title": "教案标题",
  "overview": "设计思路与学情衔接",
  "objectives": [
    {"dimension": "目标维度", "content": "目标内容", "evidence": "达成证据"}
  ],
  "keyPoints": {
    "key": "教学重点",
    "difficult": "教学难点",
    "strategies": "突破策略"
  },
  "preparation": {
    "teacher": "教师准备",
    "student": "学生准备"
  },
  "flow": [
    {
      "phase": "教学环节",
      "minutes": "分钟数",
      "teacherActions": "教师活动",
      "studentActions": "学生活动",
      "purpose": "设计意图"
    }
  ],
  "assessment": ["评价方式"],
  "homework": [
    {"level": "层次", "task": "任务", "purpose": "目的"}
  ],
  "boardDesign": "板书设计",
  "reflectionPrompts": ["课后反思问题"]
}`;
}

function isRateLimited(request) {
  const identifier = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || "local";
  const now = Date.now();
  const recent = (requestLog.get(identifier) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 6) return true;
  recent.push(now);
  requestLog.set(identifier, recent);
  return false;
}

export async function handleGenerationRequest(request, env, fetchImpl = fetch) {
  if (request.method !== "POST") {
    return json({ error: "仅支持 POST 请求" }, { status: 405, headers: { allow: "POST" } });
  }

  if (!env?.ZHIPU_API_KEY) {
    return json({ error: "生成服务尚未配置，请联系管理员" }, { status: 503 });
  }

  if (isRateLimited(request)) {
    return json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求内容不是有效 JSON" }, { status: 400 });
  }

  if (body?.toolId !== "P06") {
    return json({ error: "当前仅开放完整教案生成器" }, { status: 400 });
  }

  const input = {
    topic: cleanText(body.topic, 300),
    task: cleanText(body.task, MAX_TASK_LENGTH),
    grade: cleanText(body.grade, 60),
    subject: cleanText(body.subject, 60),
    duration: cleanText(body.duration, 60),
    lessonType: cleanText(body.lessonType, 80),
    learningNeeds: cleanText(body.learningNeeds, 2000),
    materialText: cleanText(body.materialText, MAX_MATERIAL_LENGTH),
  };

  if (input.topic.length < 2 || input.task.length < 3) {
    return json({ error: "请填写课题和本次教学需求" }, { status: 400 });
  }

  const requestId = crypto.randomUUID();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  let upstream;

  try {
    upstream = await fetchImpl(env.ZHIPU_COMPLETIONS_URL || ZHIPU_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.ZHIPU_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: env.ZHIPU_MODEL || DEFAULT_ZHIPU_MODEL,
        messages: [
          {
            role: "system",
            content: "你是一名严谨的一线学科教师和教学设计专家。输出必须专业、具体、可执行，并严格遵守用户指定的 JSON 结构。",
          },
          { role: "user", content: buildLessonPlanPrompt(input) },
        ],
        response_format: { type: "json_object" },
        thinking: { type: "disabled" },
        temperature: 0.6,
        max_tokens: 8000,
        request_id: requestId,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    const message = error?.name === "AbortError"
      ? "生成时间较长，本次请求已超时，请重试"
      : "暂时无法连接生成服务，请稍后再试";
    return json({ error: message, requestId }, { status: 504 });
  } finally {
    clearTimeout(timeout);
  }

  if (!upstream.ok) {
    let upstreamErrorCode = "";
    try {
      const upstreamError = await upstream.clone().json();
      upstreamErrorCode = String(upstreamError?.error?.code || "");
    } catch {
      // Provider error bodies are intentionally not forwarded to the browser.
    }
    const status = upstream.status === 429 ? 429 : 502;
    const message = upstream.status === 401
      ? "模型服务鉴权失败，请联系管理员更新配置"
      : upstreamErrorCode === "1113"
        ? "生成服务暂不可用，请联系管理员"
      : upstream.status === 429
        ? "模型服务当前繁忙，请稍后再试"
        : "模型生成失败，请稍后再试";
    return json({ error: message, requestId }, { status });
  }

  let payload;
  try {
    payload = await upstream.json();
  } catch {
    return json({ error: "模型返回内容无法读取", requestId }, { status: 502 });
  }

  const content = payload?.choices?.[0]?.message?.content;
  let rawResult;
  try {
    rawResult = JSON.parse(content);
  } catch {
    return json({ error: "模型没有返回有效的结构化教案，请重新生成", requestId }, { status: 502 });
  }

  return json({
    requestId,
    model: payload?.model || env.ZHIPU_MODEL || DEFAULT_ZHIPU_MODEL,
    usage: payload?.usage || null,
    result: normalizeLessonPlan(rawResult, input),
  });
}

export async function handleToolGenerationRequest(request, env, fetchImpl = fetch) {
  if (request.method !== "POST") {
    return json({ error: "仅支持 POST 请求" }, { status: 405, headers: { allow: "POST" } });
  }
  if (!env?.ZHIPU_API_KEY) {
    return json({ error: "生成服务尚未配置，请联系管理员" }, { status: 503 });
  }
  if (isRateLimited(request)) {
    return json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求内容不是有效 JSON" }, { status: 400 });
  }

  const toolId = cleanText(body?.toolId, 20);
  const template = getToolTemplate(toolId);
  if (!template) {
    return json({ error: "没有找到对应的专业模板，请刷新后重试" }, { status: 404 });
  }

  const inputs = sanitizeToolInputs(template, body?.inputs);
  const materialMeta = sanitizeMaterialMeta(template, body?.materialMeta);
  const missing = missingRequiredFields(template, inputs);
  if (missing.length) {
    return json({ error: `请先填写：${missing.join("、")}` }, { status: 400 });
  }

  const requestId = crypto.randomUUID();
  const qualityProfile = getToolQualityProfile(template);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  let upstream;

  try {
    upstream = await fetchImpl(env.ZHIPU_COMPLETIONS_URL || ZHIPU_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.ZHIPU_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: env.ZHIPU_MODEL || DEFAULT_ZHIPU_MODEL,
        messages: [
          { role: "system", content: buildGenericSystemPrompt(template) },
          { role: "user", content: buildGenericToolPrompt(template, inputs, materialMeta) },
        ],
        response_format: { type: "json_object" },
        thinking: { type: "disabled" },
        temperature: qualityProfile === "instructional_creation" ? 0.45 : 0.1,
        max_tokens: 8000,
        request_id: requestId,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    const message = error?.name === "AbortError"
      ? "生成时间较长，本次请求已超时，请重试"
      : "暂时无法连接生成服务，请稍后再试";
    return json({ error: message, requestId }, { status: 504 });
  } finally {
    clearTimeout(timeout);
  }

  if (!upstream.ok) {
    let upstreamErrorCode = "";
    try {
      const upstreamError = await upstream.clone().json();
      upstreamErrorCode = String(upstreamError?.error?.code || "");
    } catch {
      // Provider error bodies are intentionally not forwarded to the browser.
    }
    const status = upstream.status === 429 ? 429 : 502;
    const message = upstream.status === 401
      ? "模型服务鉴权失败，请联系管理员更新配置"
      : upstreamErrorCode === "1113"
        ? "生成服务暂不可用，请联系管理员"
        : upstream.status === 429
          ? "模型服务当前繁忙，请稍后再试"
          : "模型生成失败，请稍后再试";
    return json({ error: message, requestId }, { status });
  }

  let payload;
  try {
    payload = await upstream.json();
  } catch {
    return json({ error: "模型返回内容无法读取", requestId }, { status: 502 });
  }

  let rawResult;
  try {
    rawResult = JSON.parse(payload?.choices?.[0]?.message?.content);
  } catch {
    return json({ error: "模型没有返回有效的结构化成果，请重新生成", requestId }, { status: 502 });
  }

  return json({
    requestId,
    toolId,
    model: payload?.model || env.ZHIPU_MODEL || DEFAULT_ZHIPU_MODEL,
    usage: payload?.usage || null,
    result: normalizeGenericResult(template, rawResult, inputs, materialMeta),
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/generations/lesson-plan") {
      return handleGenerationRequest(request, env);
    }
    if (url.pathname === "/api/generations/tool") {
      return handleToolGenerationRequest(request, env);
    }

    const response = await env.ASSETS.fetch(request);
    const acceptsHtml = request.headers.get("accept")?.includes("text/html");

    if (response.status !== 404 || !acceptsHtml || !["GET", "HEAD"].includes(request.method)) {
      return response;
    }

    const indexUrl = new URL(request.url);
    indexUrl.pathname = "/index.html";
    indexUrl.search = "";
    return env.ASSETS.fetch(new Request(indexUrl, request));
  },
};
