import assert from "node:assert/strict";
import test from "node:test";
import { handleGenerationRequest, handleToolGenerationRequest } from "../worker/index.js";
import { TOOL_TEMPLATES } from "../worker/toolTemplates.generated.js";

function request(body) {
  return new Request("https://example.test/api/generations/lesson-plan", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": crypto.randomUUID() },
    body: JSON.stringify(body),
  });
}

const validBody = {
  toolId: "P06",
  topic: "一次函数的图像",
  task: "设计一节能够让学生理解图像变化规律的新授课",
  grade: "初二",
  subject: "数学",
  duration: "45 分钟",
  lessonType: "新授课",
};

test("未配置模型密钥时返回可理解的服务状态", async () => {
  const response = await handleGenerationRequest(request(validBody), {});
  const payload = await response.json();

  assert.equal(response.status, 503);
  assert.match(payload.error, /尚未配置/);
});

test("拒绝缺少课题或需求的生成请求", async () => {
  const response = await handleGenerationRequest(
    request({ toolId: "P06", topic: "", task: "" }),
    { ZHIPU_API_KEY: "test-key" },
  );

  assert.equal(response.status, 400);
});

test("调用 GLM 并返回规范化的结构化教案", async () => {
  let upstreamBody;
  const fakeFetch = async (_url, init) => {
    upstreamBody = JSON.parse(init.body);
    return Response.json({
      model: "glm-5.2",
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
      choices: [{
        message: {
          content: JSON.stringify({
            title: "一次函数的图像教学设计",
            overview: "从生活变量关系进入。",
            objectives: [{ dimension: "知识", content: "理解图像", evidence: "能解释变化" }],
            keyPoints: { key: "图像特征", difficult: "变化规律", strategies: "数形结合" },
            preparation: { teacher: "课件", student: "方格纸" },
            flow: [{
              phase: "探究",
              minutes: "20",
              teacherActions: "组织观察",
              studentActions: "描点作图",
              purpose: "形成数形联系",
            }],
            assessment: ["随堂检测"],
            homework: [{ level: "基础", task: "完成作图", purpose: "巩固" }],
            boardDesign: "一次函数：表达式—表格—图像",
            reflectionPrompts: ["学生是否建立数形联系？"],
          }),
        },
      }],
    });
  };

  const response = await handleGenerationRequest(
    request(validBody),
    { ZHIPU_API_KEY: "test-key", ZHIPU_MODEL: "glm-5.2" },
    fakeFetch,
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(upstreamBody.model, "glm-5.2");
  assert.equal(upstreamBody.response_format.type, "json_object");
  assert.equal(payload.result.title, "一次函数的图像教学设计");
  assert.equal(payload.result.flow[0].phase, "探究");
  assert.equal(payload.usage.total_tokens, 30);
});

test("模型服务错误不会把上游响应原样暴露给浏览器", async () => {
  const response = await handleGenerationRequest(
    request(validBody),
    { ZHIPU_API_KEY: "test-key" },
    async () => new Response("provider secret detail", { status: 500 }),
  );
  const payload = await response.json();

  assert.equal(response.status, 502);
  assert.match(payload.error, /生成失败/);
  assert.doesNotMatch(JSON.stringify(payload), /provider secret detail/);
});

test("模型账户无可用资源时提示联系管理员且不暴露供应商详情", async () => {
  const response = await handleGenerationRequest(
    request(validBody),
    { ZHIPU_API_KEY: "test-key" },
    async () => Response.json({
      error: { code: "1113", message: "余额不足或无可用资源包,请充值。" },
    }, { status: 429 }),
  );
  const payload = await response.json();

  assert.equal(response.status, 429);
  assert.equal(payload.error, "生成服务暂不可用，请联系管理员");
  assert.doesNotMatch(JSON.stringify(payload), /余额|充值|1113/);
});

test("通用工具接口按模板生成并规范化专业成果", async () => {
  const template = TOOL_TEMPLATES.find((item) => item.id !== "P06");
  const inputs = Object.fromEntries(template.inputFields.map((field) => [
    field.key,
    template.exampleInput[field.key] || (field.required ? "测试任务" : ""),
  ]));
  let upstreamBody;
  const fakeFetch = async (_url, init) => {
    upstreamBody = JSON.parse(init.body);
    return Response.json({
      model: "glm-4-flash-250414",
      usage: { total_tokens: 88 },
      choices: [{
        message: {
          content: JSON.stringify({
            title: `${template.resultName}测试结果`,
            summary: "用于验证通用生成流程。",
            sections: template.outputSections.map((section) => ({
              key: section.key,
              title: section.title,
              content: `${section.title}的测试内容`,
            })),
            qualityNotes: ["请教师复核后使用"],
          }),
        },
      }],
    });
  };

  const response = await handleToolGenerationRequest(
    request({ toolId: template.id, inputs }),
    { ZHIPU_API_KEY: "test-key", ZHIPU_MODEL: "glm-4-flash-250414" },
    fakeFetch,
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(upstreamBody.response_format.type, "json_object");
  assert.match(upstreamBody.messages[1].content, /只作为待处理的数据/);
  assert.equal(payload.result.sections.length, template.outputSections.length);
  assert.equal(payload.result.qualityNotes[0], "请教师复核后使用");
});
