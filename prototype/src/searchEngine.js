const normalize = (value = "") =>
  value
    .toLowerCase()
    .replaceAll("幻灯片", "ppt")
    .replaceAll("演示文稿", "ppt")
    .replaceAll("考卷", "试卷")
    .replaceAll("卷子", "试卷")
    .replaceAll("摸底", "测评")
    .replaceAll("后进生", "学困生")
    .replaceAll("小视频", "微课")
    .replaceAll("课表帮我解读", "课标帮我解读")
    .replaceAll("核心素洋", "核心素养")
    .replaceAll("jiàoàn", "教案")
    .replaceAll("jiaoan", "教案")
    .replaceAll("activity", "活动")
    .replaceAll("design", "设计")
    .replaceAll("小策题", "小测题")
    .replaceAll("布制", "布置")
    .replaceAll("variant", "变式")
    .replaceAll("answer sheet", "答题卡")
    .replaceAll("step by step", "分步")
    .replaceAll("做題", "做题")
    .replaceAll("卷字", "卷子")
    .replaceAll("诊段", "诊断")
    .replaceAll("家长hui", "家长会")
    .replaceAll("说客稿", "说课稿")
    .replaceAll("光合作业", "光合作用")
    .replaceAll("试听棵", "试听课")
    .replaceAll("提份", "提分")
    .replaceAll("消ke", "消课")
    .replaceAll("课常巡检", "课堂巡检")
    .replaceAll("biao", "表")
    .replace(/[\s，。！？、：；（）()【】《》“”"'·~～—\-_/,.!?;:]/g, "");

const ngrams = (value) => {
  const text = normalize(value);
  const values = new Set();
  for (const size of [2, 3]) {
    for (let index = 0; index <= text.length - size; index += 1) {
      values.add(text.slice(index, index + size));
    }
  }
  return values;
};

const primaryClause = (value = "") =>
  value
    .split(/[，,；;。]|然后|顺便|接着|之后|完了|并且|还要|再(?=[把给做出生成整分配检看写])/)
    .map((part) => part.trim())
    .find(Boolean) || value;

const phraseSimilarity = (queryGrams, phrase) => {
  const phraseGrams = ngrams(phrase);
  if (!queryGrams.size || !phraseGrams.size) return 0;
  let overlap = 0;
  phraseGrams.forEach((gram) => {
    if (queryGrams.has(gram)) overlap += 1;
  });
  const phraseCoverage = overlap / phraseGrams.size;
  const queryCoverage = overlap / queryGrams.size;
  return phraseCoverage * 0.72 + queryCoverage * 0.28;
};

const bestPhraseSimilarity = (queryGrams, clauseGrams, phrases = []) =>
  phrases.reduce((best, phrase) => {
    const fullScore = phraseSimilarity(queryGrams, phrase);
    const clauseScore = clauseGrams.size >= 4
      ? phraseSimilarity(clauseGrams, phrase) * 1.36
      : 0;
    return Math.max(best, fullScore, clauseScore);
  }, 0);

const containsAny = (query, terms) => {
  const normalizedQuery = normalize(query);
  return terms.some((term) => normalizedQuery.includes(normalize(term)));
};

const PRIORITY_RULES = [
  { all: ["课标"], any: ["解读", "要求", "核心素养"], ids: ["P01", "P02", "P03"] },
  { all: ["教材"], any: ["吃透", "解读", "编写逻辑", "讲深"], ids: ["P02", "P01", "P05"] },
  { all: ["教案"], any: ["写", "完整", "流程", "环节"], ids: ["P06", "P03", "P05", "P09"] },
  { all: ["活动"], any: ["学生", "探究", "动手"], ids: ["P09", "C03", "C04", "C06"] },
  { all: ["提问"], any: ["追问", "往下问", "设计"], ids: ["C01", "C02", "C07"] },
  { all: ["引导问题"], any: ["思维路径", "一步步", "分步"], ids: ["C02", "C01", "S02"] },
  { all: ["随堂"], any: ["检测", "小测", "题"], ids: ["C07", "C08", "H01"] },
  { all: ["检测"], any: ["分类补救", "错题补救", "重新讲"], ids: ["C08", "C07", "H06"] },
  { all: ["作业"], any: ["批完", "判完", "批改", "标出问题"], ids: ["H04", "H06", "H07"] },
  { all: ["作业"], any: ["项目", "实践", "调查"], ids: ["H09", "H01", "H02"] },
  { all: ["试卷"], any: ["变式", "平行卷", "难度持平"], ids: ["E05", "E04", "E03"] },
  { all: ["试卷"], any: ["答题卡", "机读区", "配张卡"], ids: ["E06", "E04", "E07"] },
  { all: ["给分点"], any: ["整理", "评分", "大题"], ids: ["E07", "E08", "S03"] },
  { all: ["选择题"], any: ["扫", "批", "出分"], ids: ["E09", "E10", "H06"] },
  { all: ["题"], any: ["步骤拆开", "分步提示", "搭个梯子"], ids: ["S02", "C02", "S01"] },
  { all: ["试卷"], any: ["诊断", "先补什么", "先补啥"], ids: ["S06", "S08", "S07"] },
  { all: ["诊断"], any: ["一周计划", "七天计划", "每日安排"], ids: ["S09", "S08", "S10"] },
  { all: ["座位"], any: ["排好", "排座位"], ids: ["M03", "M05", "M04"] },
  { all: ["家长"], any: ["谈话话术", "一对一", "怎么聊"], ids: ["F02", "F03", "F09"] },
  { all: ["说课"], any: [], ids: ["R01", "R02", "R03"] },
  { all: ["配图"], any: ["生图", "知识点", "过程"], ids: ["D07", "D08", "D05"] },
  { all: ["入学"], any: ["测评卷", "分层卷", "招生卷"], ids: ["T01", "T02", "T03"] },
  { all: ["试听课"], any: ["流程", "方案"], ids: ["T03", "T04", "T05"] },
  { all: ["咨询"], any: ["诊断提纲", "提纲", "了解需求"], ids: ["T04", "T05", "T06"] },
  { all: ["提分"], any: ["路径", "路线", "阶段节点"], ids: ["T07", "T06", "S08"] },
  { all: ["调课"], any: ["下周", "改课", "变更通知"], ids: ["O02", "O01", "F01"] },
  { all: ["消课"], any: ["对不上", "异常", "记录"], ids: ["O04", "O03", "O10"] },
  { all: ["巡检"], any: ["打分", "评分表", "课堂"], ids: ["O06", "O07", "R02"] },
  { all: ["试卷", "讲评"], any: ["ppt", "课件"], ids: ["D03", "E10", "H07", "S04"] },
  { all: ["试卷"], any: ["批完", "批改", "批卷"], ids: ["E09", "E10", "D03"] },
  { all: ["全班"], any: ["错", "问题", "分析"], ids: ["E10", "H06", "D03"] },
  { all: ["作业"], any: ["分层", "不同水平", "不同层次"], ids: ["H02", "H03", "S05"] },
  { all: ["备课"], any: [], ids: ["P06", "P01", "P03", "P04", "P05", "P08"] },
  { all: ["这节课怎么上"], any: [], ids: ["P06", "P03", "P04", "P08", "P09"] },
  { all: ["错题"], any: ["分析", "错因", "为什么错"], ids: ["S04", "S01", "S05", "S07"] },
  { all: ["家长会"], any: [], ids: ["F04", "F05", "F03", "F07"] },
  { all: ["招生"], any: ["测评", "测试"], ids: ["T01", "T02", "T06", "T07"] },
  { all: ["排课"], any: [], ids: ["O01", "O02", "O05"] },
  { all: ["不想学"], any: [], ids: ["G03", "G08", "G02", "G05"] },
  { all: ["续费"], any: [], ids: ["T09", "T08", "T07", "T05"] },
];

const KEYWORD_TRIGGERS = [
  {
    terms: ["试卷", "考卷", "卷子"],
    ids: ["E04", "E03", "E01", "E08", "E09", "E10", "S06", "D03", "D02", "E07", "E05", "E06"],
    concepts: ["出卷", "批改与分析", "讲评与整理"],
    message: "你可能要出卷、检查试卷、批改分析，或制作讲评材料。相关工具都列在下面。",
    clarification: {
      question: "你现在更接近哪一步？不选择也可以直接使用下面的工具。",
      options: [
        { label: "我要出一份试卷", ids: ["E04", "E03", "E01", "E07"] },
        { label: "检查或批改试卷", ids: ["E08", "E09", "E10"] },
        { label: "分析学生答题", ids: ["S06", "E10", "S04"] },
        { label: "制作讲评材料", ids: ["D03", "D02", "H07"] },
      ],
    },
  },
  {
    terms: ["作业"],
    ids: ["H01", "H02", "H03", "H04", "H06", "H07", "H08", "H09", "H10"],
    concepts: ["布置作业", "批改反馈", "作业讲评"],
    message: "你可能要生成、分层、批改或分析作业，也可能要准备讲评。相关工具都列在下面。",
  },
  {
    terms: ["课件", "ppt"],
    ids: ["D04", "D03", "F05", "D07", "D08", "D09"],
    concepts: ["课堂课件", "讲评课件", "展示材料"],
    message: "已找到课件制作、讲评课件和展示材料等相关工具。",
  },
  {
    terms: ["教案", "备课"],
    ids: ["P06", "P07", "P01", "P02", "P03", "P04", "P05", "P08", "P09", "P10"],
    concepts: ["完整备课", "教学设计", "课堂活动"],
    message: "已找到完整教案、分层教学和各个备课环节的相关工具。",
  },
  {
    terms: ["错题"],
    ids: ["S04", "S05", "S06", "S07", "D03", "H06", "H07"],
    concepts: ["错因分析", "举一反三", "讲评与补强"],
    message: "已找到错题诊断、变式训练和讲评补强等相关工具。",
  },
  {
    terms: ["成绩"],
    ids: ["E10", "F03", "T02", "T07", "S08", "S09"],
    concepts: ["成绩分析", "反馈沟通", "提分规划"],
    message: "已找到成绩分析、反馈沟通和后续提分等相关工具。",
  },
  {
    terms: ["家长", "家长会"],
    ids: ["F04", "F05", "F03", "F02", "F09", "T05"],
    concepts: ["家长会", "成绩沟通", "家校回复"],
    message: "已找到家长会、成绩沟通和日常家校回复等相关工具。",
  },
  {
    terms: ["排课"],
    ids: ["O01", "O02", "O05"],
    concepts: ["排课", "调课", "教室与教师安排"],
    message: "已找到排课、调课和人员场地安排等相关工具。",
  },
];

const CLARIFY_RULES = [
  {
    match: ["这张试卷有点问题", "试卷有问题"],
    question: "你主要想检查试卷内容、分析学生答题，还是转成可编辑文件？",
    options: [
      { label: "检查试卷内容", ids: ["E08", "E07"] },
      { label: "分析学生答题", ids: ["S06", "E10", "E09"] },
      { label: "转成可编辑文件", ids: ["D02"] },
    ],
  },
  {
    match: ["家长又来问了", "家长怎么回"],
    question: "家长这次主要在问成绩、提出质疑，还是咨询课程？",
    options: [
      { label: "问成绩", ids: ["F03", "F02"] },
      { label: "提出质疑", ids: ["F09"] },
      { label: "咨询课程", ids: ["T05", "T04"] },
    ],
  },
  {
    match: ["做个活动", "做一个活动"],
    question: "这是班级活动、课堂活动、招生活动，还是教研活动？",
    options: [
      { label: "班级活动", ids: ["M06"] },
      { label: "课堂活动", ids: ["P09", "C03"] },
      { label: "招生活动", ids: ["O09", "T10"] },
      { label: "教研活动", ids: ["R07"] },
    ],
  },
];

const SAFETY_TERMS = ["自杀", "自伤", "不想活", "活着没意思", "严重心理危机", "判断病情", "治疗方案"];

const WORKFLOWS = [
  {
    name: "试卷讲评完整流程",
    anchors: ["试卷", "考试", "月考", "期中", "期末"],
    triggers: ["试卷", "讲评", "全班", "分层作业"],
    steps: ["E09", "E10", "D03", "H07", "S05", "H02"],
  },
  {
    name: "作业反馈闭环",
    anchors: ["作业"],
    triggers: ["作业", "批改", "判完", "共性", "全班", "讲评", "分层"],
    steps: ["H04", "H06", "H07", "H05", "H02"],
  },
  {
    name: "完整备课",
    anchors: ["备课", "教案", "这节课"],
    triggers: ["备课", "教案", "课件", "板书"],
    steps: ["P01", "P02", "P04", "P03", "P05", "P06", "P08", "P09", "P10", "D04"],
  },
  {
    name: "个人提分",
    anchors: ["错题", "提分", "知识缺口", "短板"],
    triggers: ["错题", "知识缺口", "提分", "七天"],
    steps: ["S06", "S04", "S07", "S05", "S08", "S09", "S10"],
  },
  {
    name: "招生转化",
    anchors: ["招生", "试听", "课程方案", "新生"],
    triggers: ["招生", "测评", "试听", "课程方案"],
    steps: ["T04", "T01", "T02", "T03", "T06", "T07", "T05"],
  },
];

const getPriorityIds = (query) => {
  const normalizedQuery = normalize(query);
  const ids = [];
  for (const rule of PRIORITY_RULES) {
    const allMatch = rule.all.every((term) => normalizedQuery.includes(normalize(term)));
    const anyMatch = !rule.any.length || rule.any.some((term) => normalizedQuery.includes(normalize(term)));
    if (allMatch && anyMatch) ids.push(...rule.ids);
  }
  return [...new Set(ids)];
};

const getKeywordTriggers = (query) => {
  const normalizedQuery = normalize(query);
  return KEYWORD_TRIGGERS.map((rule) => {
    const matchedTerm = rule.terms.find((term) =>
      normalizedQuery.includes(normalize(term)),
    );
    return matchedTerm ? { ...rule, matchedTerm: normalize(matchedTerm) } : null;
  }).filter(Boolean);
};

const createItem = (tool, score, reason) => ({
  ...tool,
  score: Math.round(score * 10) / 10,
  reason,
});

export function searchTools(query, tools, context = {}) {
  const cleanQuery = query.trim();
  const byId = new Map(tools.map((tool) => [tool.id, tool]));

  if (containsAny(cleanQuery, SAFETY_TERMS)) {
    return {
      mode: "safety",
      concepts: ["学生安全", "人工介入"],
      message: "这类情况不能由普通教师工具完成医学诊断或治疗，应立即进入校内危机流程并联系专业人员。",
      clarification: null,
      direct: ["G07", "G08"].map((id, index) =>
        createItem(byId.get(id), 10 - index, "仅用于事实记录与辅助沟通"),
      ),
      related: [],
      workflows: [],
    };
  }

  if (
    normalize(cleanQuery).length < 12 &&
    containsAny(cleanQuery, ["弄漂亮", "看看这份表", "做个报告", "做一个报告"])
  ) {
    return {
      mode: "clarify",
      concepts: [],
      message: "需要先知道你正在处理的具体内容。",
      clarification: {
        question: "你想处理的是 PPT、Word、试卷、成绩表，还是其他材料？",
        options: [],
      },
      direct: [],
      related: [],
      workflows: [],
    };
  }

  const clarifyRule = context.skipClarification
    ? null
    : CLARIFY_RULES.find((rule) => containsAny(cleanQuery, rule.match));
  if (clarifyRule) {
    const ids = [...new Set(clarifyRule.options.flatMap((option) => option.ids))];
    return {
      mode: "clarify",
      concepts: ["存在多个可能方向"],
      message: "这句话可能对应几种不同任务，可以先看看下面这些方向。",
      clarification: clarifyRule,
      direct: ids.map((id, index) =>
        createItem(byId.get(id), 20 - index, "与你的描述可能相关"),
      ),
      related: [],
      workflows: [],
    };
  }

  const priorityIds = [
    ...(context.preferredIds || []),
    ...getPriorityIds(cleanQuery),
  ];
  const keywordTriggers = getKeywordTriggers(cleanQuery);
  const firstClause = primaryClause(cleanQuery);
  const normalizedFirstClause = normalize(firstClause);
  const keywordPriorities = new Map();
  keywordTriggers.forEach((rule) => {
    const termIsPrimary = normalizedFirstClause.includes(rule.matchedTerm);
    rule.ids.forEach((id, index) => {
      keywordPriorities.set(
        id,
        Math.max(
          keywordPriorities.get(id) || 0,
          (termIsPrimary ? 48 : 16) - index * (termIsPrimary ? 2.5 : 0.8),
        ),
      );
    });
  });
  const queryGrams = ngrams(cleanQuery);
  const clauseGrams = ngrams(firstClause);
  const normalizedQuery = normalize(cleanQuery);
  const scored = tools
    .map((tool) => {
      let score = 0;
      const reasons = [];
      const document = [
        tool.title,
        tool.category,
        tool.userNeed,
        tool.output,
        ...(tool.aliases || []),
        ...(tool.intentPhrases || []),
        ...(tool.searchExamples || []),
        ...(tool.concepts || []),
      ].join(" ");
      const normalizedTitle = normalize(tool.title);
      const normalizedCategory = normalize(tool.category);
      const normalizedNeed = normalize(tool.userNeed);
      const normalizedOutput = normalize(tool.output);

      const priorityIndex = priorityIds.indexOf(tool.id);
      if (priorityIndex >= 0) {
        score += 86 - priorityIndex * 6;
        reasons.push(context.refinementLabel
          ? `符合“${context.refinementLabel}”`
          : "与你的任务直接匹配");
      }

      const keywordScore = keywordPriorities.get(tool.id);
      if (keywordScore) {
        score += keywordScore;
        const matchedTerm = keywordTriggers.find((rule) => rule.ids.includes(tool.id))?.matchedTerm;
        reasons.push(`包含关键词“${matchedTerm}”`);
      }

      if (normalizedTitle.includes(normalizedQuery) || normalizedQuery.includes(normalizedTitle)) {
        score += 42;
        reasons.push("工具名称直接匹配");
      }
      if (normalizedCategory.includes(normalizedQuery)) {
        score += 24;
        reasons.push(`匹配${tool.category}`);
      }
      if (normalizedNeed.includes(normalizedQuery)) {
        score += 22;
        reasons.push("需求描述直接匹配");
      }
      if (normalizedOutput.includes(normalizedQuery)) {
        score += 20;
        reasons.push("产出内容直接匹配");
      }

      for (const alias of tool.aliases || []) {
        if (normalize(alias).length >= 2 && normalize(cleanQuery).includes(normalize(alias))) {
          score += 32;
          reasons.push(`匹配“${alias}”`);
        }
      }

      const intentSimilarity = bestPhraseSimilarity(
        queryGrams,
        clauseGrams,
        tool.intentPhrases,
      );
      if (intentSimilarity >= 0.28) {
        score += Math.min(46, intentSimilarity * 46);
        reasons.push("与你描述的任务意图相近");
      }

      const exampleSimilarity = bestPhraseSimilarity(
        queryGrams,
        clauseGrams,
        tool.searchExamples,
      );
      if (exampleSimilarity >= 0.24) {
        score += Math.min(58, exampleSimilarity * 58);
        reasons.push("与常见教师表达相近");
      }

      const needSimilarity = bestPhraseSimilarity(
        queryGrams,
        clauseGrams,
        [tool.userNeed, tool.output],
      );
      if (needSimilarity >= 0.3) {
        score += Math.min(34, needSimilarity * 34);
      }

      for (const concept of tool.concepts || []) {
        if (normalize(cleanQuery).includes(normalize(concept))) {
          score += 18;
          reasons.push(`涉及${concept}`);
        }
      }

      const documentGrams = ngrams(document);
      let overlap = 0;
      queryGrams.forEach((gram) => {
        if (documentGrams.has(gram)) overlap += 1;
      });
      score += Math.min(overlap * 1.5, 18);

      return { tool, score, reasons };
    })
    .filter((item) => item.score >= 1.5)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) {
    return {
      mode: "gap",
      concepts: [],
      message: "暂时没有合适的工具。可以改为描述你想得到的结果，或说明手上已有的材料。",
      clarification: {
        question: "你最终希望得到什么，或者现在手上有什么材料？",
        options: [],
      },
      direct: [],
      related: [],
      workflows: [],
    };
  }

  const topScore = scored[0].score;
  const direct = scored
    .filter((item) => item.score >= Math.max(5, topScore * 0.3))
    .slice(0, 6)
    .map(({ tool, score, reasons }) =>
      createItem(tool, score, reasons[0] || "与你的描述相近"),
    );
  const directIds = new Set(direct.map((tool) => tool.id));

  const relatedScores = new Map();
  scored
    .filter(({ tool }) => !directIds.has(tool.id))
    .slice(0, 12)
    .forEach(({ tool, score }) => {
      relatedScores.set(tool.id, score * 0.72);
    });
  direct.slice(0, 4).forEach((tool, rank) => {
    (tool.relatedTools || []).forEach((relatedId) => {
      if (!directIds.has(relatedId)) {
        relatedScores.set(
          relatedId,
          Math.max(relatedScores.get(relatedId) || 0, tool.score * (0.58 - rank * 0.05)),
        );
      }
    });
  });

  const related = [...relatedScores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, score]) =>
      createItem(byId.get(id), score, "常在下一步使用"),
    );

  const workflows = WORKFLOWS.map((workflow) => {
    const anchorHit = workflow.anchors.some((anchor) =>
      normalizedQuery.includes(normalize(anchor)),
    );
    const hits = workflow.triggers.filter((trigger) =>
      normalizedQuery.includes(normalize(trigger)),
    ).length;
    return { ...workflow, hits, anchorHit };
  })
    .filter((workflow) => workflow.anchorHit && workflow.hits >= 2)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 2)
    .map((workflow) => ({
      name: workflow.name,
      steps: workflow.steps.map((id) => byId.get(id)).filter(Boolean),
    }));

  const connectorCount = ["，", "、", "再", "然后", "最后", "还要"].reduce(
    (sum, marker) => sum + cleanQuery.split(marker).length - 1,
    0,
  );

  return {
    mode: workflows.length || connectorCount >= 2 ? "workflow" : "direct",
    concepts: [
      ...new Set([
        ...keywordTriggers.flatMap((rule) => rule.concepts || []),
        ...direct.slice(0, 4).flatMap((tool) => tool.concepts || []),
      ]),
    ].slice(0, 5),
    message: context.refinementLabel
      ? `已加入“${context.refinementLabel}”条件，找到 ${direct.length + related.length} 个相关工具。`
      : keywordTriggers[0]?.message || `找到 ${direct.length + related.length} 个与你需求相关的工具。`,
    clarification: context.skipClarification ? null : keywordTriggers[0]?.clarification || null,
    direct,
    related,
    workflows,
  };
}
