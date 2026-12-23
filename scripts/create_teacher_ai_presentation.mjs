import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "docs");
const OUT_FILE = path.join(OUT_DIR, "教师AI工作站产品介绍.pptx");

const assets = {
  home: path.join(ROOT, "prototype/qa/home-extension-final/01-home-extended-full.png"),
  search: path.join(ROOT, "prototype/qa/manual-final/06-search-copy-final.png"),
  catalog: path.join(ROOT, "prototype/qa/catalog-pages-final/02-all-120-page.png"),
  manual: path.join(ROOT, "prototype/qa/manual-final/02-manual-section.png"),
  contact: path.join(ROOT, "prototype/qa/home-extension-final/10-contact-form.png"),
  mobile: path.join(ROOT, "prototype/qa/home-extension-final/09-home-extension-mobile-clean.png"),
  workspace: path.join(ROOT, "prototype/qa/deep-frontend-final/workspace-confirmed.png"),
};

for (const [name, file] of Object.entries(assets)) {
  if (!fs.existsSync(file)) throw new Error(`缺少截图资源 ${name}: ${file}`);
}
fs.mkdirSync(OUT_DIR, { recursive: true });

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "胡祎凡";
pptx.company = "教师AI工作站";
pptx.subject = "面向教师的 AI 工具入口与产品介绍";
pptx.title = "教师AI工作站产品介绍";
pptx.lang = "zh-CN";
pptx.theme = {
  headFontFace: "Hiragino Sans GB",
  bodyFontFace: "Hiragino Sans GB",
  lang: "zh-CN",
};
pptx.defineLayout({ name: "CUSTOM_WIDE", width: 13.333, height: 7.5 });
pptx.layout = "CUSTOM_WIDE";

const C = {
  pine: "08241E",
  pine2: "123A32",
  cream: "F7F5EF",
  paper: "FFFDF8",
  yellow: "F4C84B",
  yellow2: "FFE69A",
  red: "D9483B",
  ink: "0A211C",
  gray: "6F7773",
  gray2: "A6ACA8",
  line: "CACBC5",
  white: "FFFFFF",
  soft: "ECE9E0",
};

const SW = 13.333;
const SH = 7.5;
const FONT = "Hiragino Sans GB";

function bg(slide, color = C.cream) {
  slide.background = { color };
}

function rect(slide, x, y, w, h, fill, line = fill, lineWidth = 0) {
  slide.addShape(pptx.ShapeType.rect, {
    x, y, w, h,
    fill: { color: fill },
    line: { color: line, width: lineWidth },
  });
}

function line(slide, x, y, w, h, color = C.line, width = 1) {
  slide.addShape(pptx.ShapeType.line, {
    x, y, w, h,
    line: { color, width },
  });
}

function txt(slide, text, x, y, w, h, opts = {}) {
  slide.addText(text, {
    x, y, w, h,
    fontFace: FONT,
    fontSize: 18,
    color: C.ink,
    margin: 0,
    valign: "mid",
    breakLine: false,
    fit: "shrink",
    ...opts,
  });
}

function pill(slide, text, x, y, w, fill = C.yellow, color = C.ink) {
  rect(slide, x, y, w, 0.38, fill);
  txt(slide, text, x + 0.12, y, w - 0.24, 0.38, {
    fontSize: 12.5, bold: true, color, align: "center",
  });
}

function sectionTitle(slide, no, title, subtitle = "") {
  txt(slide, no, 0.48, 0.34, 0.42, 0.34, {
    fontSize: 14, bold: true, color: C.red, charSpacing: 1,
  });
  txt(slide, title, 0.93, 0.22, 11.8, 0.62, {
    fontSize: 28, bold: true, color: C.ink,
  });
  if (subtitle) {
    txt(slide, subtitle, 0.94, 0.82, 11.5, 0.34, {
      fontSize: 13.5, color: C.gray,
    });
  }
}

function footer(slide, n, dark = false) {
  line(slide, 0.48, 7.13, 12.36, 0, dark ? "35524A" : "D9D7D0", 0.7);
  txt(slide, "教师AI工作站 · 当前前端演示版", 0.48, 7.18, 4.5, 0.18, {
    fontSize: 9.5, color: dark ? "93A9A2" : "8A8E8B",
  });
  txt(slide, String(n).padStart(2, "0"), 12.15, 7.18, 0.7, 0.18, {
    fontSize: 9.5, color: dark ? "93A9A2" : "8A8E8B", align: "right",
  });
}

function frame(slide, imagePath, x, y, w, h, opts = {}) {
  const {
    border = C.line,
    crop = false,
    transparency = 0,
    altText = "教师AI工作站页面截图",
  } = opts;
  rect(slide, x - 0.03, y - 0.03, w + 0.06, h + 0.06, border);
  slide.addImage({
    path: imagePath,
    x, y, w, h,
    sizing: crop ? { type: "cover", w, h } : { type: "contain", w, h },
    transparency,
    altText,
  });
}

function stat(slide, value, label, x, y, w) {
  rect(slide, x, y, w, 1.05, C.paper, C.line, 0.9);
  txt(slide, value, x + 0.18, y + 0.12, w - 0.36, 0.48, {
    fontSize: 28, bold: true, color: C.pine,
  });
  txt(slide, label, x + 0.18, y + 0.61, w - 0.36, 0.27, {
    fontSize: 12.5, color: C.gray,
  });
}

function iconBox(slide, glyph, x, y, color = C.pine, fill = C.paper) {
  rect(slide, x, y, 0.48, 0.48, fill, color, 1);
  txt(slide, glyph, x, y - 0.01, 0.48, 0.48, {
    fontSize: 18, bold: true, align: "center", color,
  });
}

// 01 封面
{
  const slide = pptx.addSlide();
  bg(slide, C.pine);
  slide.addImage({
    path: assets.home,
    x: 7.5, y: 0, w: 5.833, h: 7.5,
    sizing: { type: "cover", w: 5.833, h: 7.5 },
    transparency: 15,
    altText: "教师AI工作站首页长页面",
  });
  rect(slide, 7.36, 0, 0.14, SH, C.yellow);
  pill(slide, "给老师看的 5 分钟产品介绍", 0.62, 0.52, 2.68, C.yellow, C.ink);
  txt(slide, "教师 AI 工作站", 0.62, 1.44, 6.15, 0.72, {
    fontSize: 36, bold: true, color: C.white,
  });
  txt(slide, "让每项教师工作，\n都有明确的 AI 入口。", 0.62, 2.15, 6.2, 1.55, {
    fontSize: 38, bold: true, color: C.white, breakLine: true, valign: "top",
  });
  txt(slide, "不用先学会怎么向 AI 提问，只要说清楚现在要完成什么。", 0.65, 3.95, 5.95, 0.65, {
    fontSize: 18, color: "DCE7E3",
  });
  rect(slide, 0.62, 5.28, 5.95, 0.75, C.paper);
  txt(slide, "“我想做一份初二数学月考试卷讲评”", 0.9, 5.28, 4.95, 0.75, {
    fontSize: 18, color: C.gray,
  });
  rect(slide, 5.34, 5.28, 1.23, 0.75, C.yellow);
  txt(slide, "找到工具  →", 5.39, 5.28, 1.13, 0.75, {
    fontSize: 12.5, bold: true, align: "center",
  });
  txt(slide, "当前版本：可直接演示的前端产品原型", 0.65, 6.64, 5.2, 0.28, {
    fontSize: 12, color: "93A9A2",
  });
  txt(slide, "胡祎凡 · 2026", 0.65, 6.96, 3, 0.2, {
    fontSize: 10.5, color: "708F86",
  });
}

// 02 为什么需要
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "01", "不是再给老师一堆工具，而是先帮老师找到入口",
    "把“我该用哪个 AI”变成“我现在要完成什么工作”。");
  stat(slide, "120 项", "教师工作入口", 0.65, 1.43, 2.2);
  stat(slide, "8 大", "工作分组", 3.0, 1.43, 2.2);
  stat(slide, "12 类", "具体场景分类", 5.35, 1.43, 2.2);
  const cards = [
    ["01", "工具太多", "老师知道 AI 有用，却不知道该从哪里开始。"],
    ["02", "需求说不准", "不要求先补全年级、学科；有信息就用，缺信息也先给方向。"],
    ["03", "结果不能只有一个", "同时给出直接匹配、相关方向和可以继续补充的条件。"],
  ];
  cards.forEach((c, i) => {
    const x = 0.65 + i * 4.08;
    rect(slide, x, 2.86, 3.75, 2.62, C.paper, C.line, 0.9);
    pill(slide, c[0], x + 0.24, 3.1, 0.55, i === 1 ? C.yellow : C.soft);
    txt(slide, c[1], x + 0.25, 3.72, 3.2, 0.42, {
      fontSize: 22, bold: true,
    });
    txt(slide, c[2], x + 0.25, 4.24, 3.15, 0.8, {
      fontSize: 14.5, color: C.gray, valign: "top", breakLine: true,
    });
  });
  rect(slide, 8.05, 1.43, 4.65, 1.05, C.pine);
  txt(slide, "核心价值：降低第一次使用 AI 的门槛", 8.38, 1.43, 3.98, 1.05, {
    fontSize: 17, bold: true, color: C.white,
  });
  txt(slide, "老师不需要猜网站里有什么，入口直接按工作列出来。", 0.65, 5.77, 12, 0.58, {
    fontSize: 24, bold: true, color: C.pine, align: "center",
  });
  footer(slide, 2);
}

// 03 能做什么
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "02", "老师的一天，可以从 8 个工作分组进入",
    "既可以按工作分类浏览，也可以直接描述需求或搜索工具名称。");
  const groups = [
    ["课前", "备课、教学设计与材料准备", "10 项"],
    ["课堂", "讲解、提问与课堂活动", "10 项"],
    ["作业", "生成、分层、批改与反馈", "10 项"],
    ["考试", "命题、组卷、阅卷与分析", "10 项"],
    ["提分", "错因诊断与针对性训练", "10 项"],
    ["班级与家校", "学生成长、班级与沟通", "30 项"],
    ["教研", "研究、成长与教学资料", "20 项"],
    ["教培运营", "招生、服务与机构运营", "20 项"],
  ];
  groups.forEach((g, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 0.65 + col * 3.1;
    const y = 1.47 + row * 2.12;
    rect(slide, x, y, 2.8, 1.78, C.paper, C.line, 0.9);
    iconBox(slide, String(i + 1).padStart(2, "0"), x + 0.2, y + 0.2,
      i === 3 ? C.red : C.pine, i === 3 ? "FFF1ED" : C.paper);
    txt(slide, g[0], x + 0.82, y + 0.18, 1.55, 0.42, {
      fontSize: 19, bold: true,
    });
    txt(slide, g[2], x + 2.14, y + 0.2, 0.44, 0.34, {
      fontSize: 11.5, color: C.gray, align: "right",
    });
    txt(slide, g[1], x + 0.2, y + 0.82, 2.34, 0.55, {
      fontSize: 13.5, color: C.gray, valign: "top",
    });
    txt(slide, "点击整张卡片进入  →", x + 0.2, y + 1.4, 2.28, 0.22, {
      fontSize: 10.5, bold: true, color: C.pine,
    });
  });
  rect(slide, 0.65, 5.97, 12.05, 0.64, C.pine);
  txt(slide, "从“备课”到“招生运营”，不是零散工具，而是一张覆盖教师工作的目录。", 0.98, 5.97, 11.35, 0.64, {
    fontSize: 18, bold: true, color: C.white, align: "center",
  });
  footer(slide, 3);
}

// 04 三步使用
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "03", "只需 3 步：描述工作 → 看懂推荐 → 进入工具",
    "搜索不是问答聊天框，而是把老师的自然表达定位到可执行的工具。");
  const steps = [
    ["1", "直接描述工作", "例如：做月考试卷讲评，不必先填完所有条件。"],
    ["2", "查看多种方向", "先展示最直接结果，同时给出可能相关的工具。"],
    ["3", "进入具体工具", "查看并确认所需材料与交付形式。"],
  ];
  steps.forEach((s, i) => {
    const x = 0.65 + i * 4.1;
    pill(slide, s[0], x, 1.46, 0.52, i === 0 ? C.yellow : C.soft);
    txt(slide, s[1], x + 0.72, 1.4, 3.0, 0.45, {
      fontSize: 20, bold: true,
    });
    txt(slide, s[2], x, 1.96, 3.66, 0.65, {
      fontSize: 13.5, color: C.gray, valign: "top",
    });
    if (i < 2) {
      txt(slide, "→", x + 3.61, 1.47, 0.38, 0.35, {
        fontSize: 23, bold: true, color: C.red, align: "center",
      });
    }
  });
  frame(slide, assets.search, 0.65, 2.86, 7.87, 3.3, { crop: true });
  rect(slide, 8.82, 2.86, 3.88, 3.3, C.pine);
  txt(slide, "搜索定位逻辑", 9.16, 3.16, 3.2, 0.42, {
    fontSize: 22, bold: true, color: C.white,
  });
  const logic = [
    "目的匹配：老师最终想完成什么",
    "关键词匹配：试卷、讲评、家长会等",
    "关键词触发：从一个词扩展相关工作",
    "上下文补充：只在确实影响结果时追问",
  ];
  slide.addText(logic.map((v, idx) => ({
    text: v,
    options: { bullet: true, breakLine: idx < logic.length - 1 },
  })), {
    x: 9.16, y: 3.82, w: 3.05, h: 1.62,
    fontFace: FONT, fontSize: 13.5, color: "DCE7E3",
    margin: 0, paraSpaceAfterPt: 12, breakLine: false,
  });
  pill(slide, "允许“没说年级”也先给结果", 9.15, 5.56, 2.95, C.yellow);
  footer(slide, 4);
}

// 05 试卷示例
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "04", "只输入“试卷”，也不能什么都搜不到",
    "系统先抓关键词，再结合目的判断，返回多条直接结果与关联方向。");
  frame(slide, assets.search, 0.65, 1.35, 7.25, 5.34, { crop: true });
  const results = [
    ["直接结果", "组卷 / 命题", "先做一份试卷"],
    ["直接结果", "检查 / 批改", "处理已有试卷或答卷"],
    ["关联方向", "试卷分析", "找到错误集中点和薄弱项"],
    ["关联方向", "讲评 / 复习", "把试卷变成讲评 PPT 或训练"],
  ];
  results.forEach((r, i) => {
    const y = 1.38 + i * 1.18;
    rect(slide, 8.25, y, 4.45, 0.96, i === 0 ? "FFF8DA" : C.paper, C.line, 0.8);
    pill(slide, r[0], 8.48, y + 0.19, 0.85, i < 2 ? C.yellow : C.soft);
    txt(slide, r[1], 9.55, y + 0.12, 2.55, 0.36, {
      fontSize: 17.5, bold: true,
    });
    txt(slide, r[2], 9.55, y + 0.49, 2.6, 0.27, {
      fontSize: 12.5, color: C.gray,
    });
  });
  rect(slide, 8.25, 6.1, 4.45, 0.59, C.pine);
  txt(slide, "结果不绑死年级，也不只给一个答案", 8.48, 6.1, 3.98, 0.59, {
    fontSize: 15.5, bold: true, color: C.white, align: "center",
  });
  footer(slide, 5);
}

// 06 典型流程
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "05", "目标工作路径：完成一次月考试卷讲评",
    "老师不必拆成零散提示词；后端接入后，相关工具可以串成完整工作路径。");
  const flow = [
    ["01", "检查试卷", "核对题目与答案"],
    ["02", "分析答题", "识别班级共性问题"],
    ["03", "诊断错因", "区分知识、方法与审题"],
    ["04", "选择讲评工具", "确认交付为可编辑 PPT"],
    ["05", "分层训练", "给不同学生补练"],
  ];
  flow.forEach((f, i) => {
    const x = 0.62 + i * 2.53;
    rect(slide, x, 1.55, 2.13, 1.58, i === 3 ? "FFF8DA" : C.paper, C.line, 0.9);
    pill(slide, f[0], x + 0.18, 1.76, 0.5, i === 3 ? C.yellow : C.soft);
    txt(slide, f[1], x + 0.18, 2.22, 1.75, 0.34, {
      fontSize: 17.5, bold: true,
    });
    txt(slide, f[2], x + 0.18, 2.65, 1.72, 0.28, {
      fontSize: 11.5, color: C.gray,
    });
    if (i < 4) {
      txt(slide, "→", x + 2.14, 2.05, 0.36, 0.42, {
        fontSize: 22, bold: true, color: C.red, align: "center",
      });
    }
  });
  rect(slide, 0.62, 3.6, 4.15, 2.25, C.pine);
  txt(slide, "一次描述，\n发现一组可能需要的工具。", 0.98, 3.92, 3.4, 0.88, {
    fontSize: 24, bold: true, color: C.white, breakLine: true, valign: "top",
  });
  txt(slide, "当前演示到工具选择与材料确认；生成成果需要接入后端。", 0.98, 5.0, 3.18, 0.48, {
    fontSize: 13.5, color: "BCD0CA", valign: "top",
  });
  frame(slide, assets.workspace, 5.08, 3.6, 7.62, 2.25, { crop: true });
  rect(slide, 5.3, 5.45, 2.42, 0.27, C.yellow);
  txt(slide, "工具工作台：确认材料与结果形式", 5.42, 5.45, 2.18, 0.27, {
    fontSize: 9.5, bold: true, align: "center",
  });
  footer(slide, 6);
}

// 07 目录
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "06", "不想搜索时，直接打开 120 项教师工作目录",
    "目录按工作分组展示；可以筛选、搜索、收藏，整张工具卡都能点击。");
  frame(slide, assets.catalog, 0.65, 1.35, 8.2, 5.18, { crop: true });
  const points = [
    ["8 大分组", "课前、课堂、作业、考试、提分、班级与家校、教研、教培运营"],
    ["12 个场景", "把大分组继续拆成更具体的教师工作"],
    ["120 项入口", "每项都写清楚“能产出什么”，降低试错成本"],
  ];
  points.forEach((p, i) => {
    const y = 1.47 + i * 1.42;
    rect(slide, 9.18, y, 3.52, 1.17, C.paper, C.line, 0.9);
    txt(slide, p[0], 9.43, y + 0.15, 2.95, 0.32, {
      fontSize: 19, bold: true, color: i === 2 ? C.red : C.pine,
    });
    txt(slide, p[1], 9.43, y + 0.55, 2.83, 0.42, {
      fontSize: 11.5, color: C.gray, valign: "top",
    });
  });
  rect(slide, 9.18, 5.86, 3.52, 0.67, C.pine);
  txt(slide, "目录是兜底入口：搜不到，也不会迷路。", 9.42, 5.86, 3.03, 0.67, {
    fontSize: 14.5, bold: true, color: C.white, align: "center",
  });
  footer(slide, 7);
}

// 08 手册与服务
{
  const slide = pptx.addSlide();
  bg(slide);
  sectionTitle(slide, "07", "第一次使用，也有人告诉老师下一步怎么做",
    "13 章可点击使用手册，覆盖首页、搜索、目录、工具页、收藏、记录与常见问题。");
  frame(slide, assets.manual, 0.65, 1.37, 6.0, 4.9, { crop: true });
  frame(slide, assets.contact, 6.96, 1.37, 5.74, 3.2, { crop: true });
  rect(slide, 6.96, 4.86, 5.74, 1.41, C.pine);
  const services = [
    ["使用手册", "按章节直达想看的操作"],
    ["联系客服", "记录使用、账号或支付问题"],
    ["功能建议", "告诉我们还缺什么教师工作"],
  ];
  services.forEach((s, i) => {
    const x = 7.23 + i * 1.78;
    txt(slide, s[0], x, 5.08, 1.45, 0.3, {
      fontSize: 14.5, bold: true, color: C.white, align: "center",
    });
    txt(slide, s[1], x, 5.48, 1.45, 0.36, {
      fontSize: 9.5, color: "BCD0CA", align: "center", valign: "top",
    });
  });
  txt(slide, "当前“联系客服 / 建议”会先保存在本机，便于演示；接入后端后才会真正提交。", 6.96, 6.4, 5.74, 0.3, {
    fontSize: 10.5, color: C.gray, align: "right",
  });
  footer(slide, 8);
}

await pptx.writeFile({ fileName: OUT_FILE });
console.log(OUT_FILE);
