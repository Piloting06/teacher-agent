import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildDocxBuffer,
  resultToPlainText,
  safeDownloadName,
} from "../src/exportDocuments.js";

const sampleDocument = {
  title: "课堂提问：一次函数 / 试讲",
  summary: "先使用核心问题链，再按课堂反应选择追问。",
  sections: [
    {
      title: "分层问题链",
      content: "| 序号 | 问题 | 追问 |\n|---|---|---|\n| 1 | 图像发生了什么变化？ | 你从哪里看出来？ |",
    },
    { title: "使用步骤", content: "1. 先独立思考\n2. 再小组交流" },
  ],
  qualityNotes: ["请教师核对教材表述"],
};

test("生成真实的 OOXML Word 文件而不是 HTML 伪 doc", async () => {
  const buffer = await buildDocxBuffer(sampleDocument);
  assert.ok(buffer.byteLength > 2000);
  assert.equal(buffer[0], 0x50);
  assert.equal(buffer[1], 0x4b);
});

test("文本下载内容与文件名都可直接使用", () => {
  const text = resultToPlainText(sampleDocument);
  assert.match(text, /分层问题链/);
  assert.match(text, /教师复核提示/);
  assert.equal(safeDownloadName(sampleDocument.title), "课堂提问：一次函数 试讲");
});

test("教师可见源码不再出现模型品牌", () => {
  const source = [
    readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8"),
    readFileSync(new URL("../src/GenericGenerationWorkspace.jsx", import.meta.url), "utf8"),
  ].join("\n");
  assert.doesNotMatch(source, /智谱|GLM/);
});
