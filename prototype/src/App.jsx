import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  BookmarkSimple,
  CaretDown,
  CaretUp,
  ChartLineUp,
  ChatCircleDots,
  CheckCircle,
  ClockCounterClockwise,
  Copy,
  DownloadSimple,
  FileDoc,
  FloppyDisk,
  GraduationCap,
  MagnifyingGlass,
  Notebook,
  PencilSimple,
  PresentationChart,
  Question,
  ShieldCheck,
  Lightbulb,
  Sparkle,
  SpinnerGap,
  StopCircle,
  SquaresFour,
  Storefront,
  Target,
  TextT,
  UserCircle,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { searchTools } from "./searchEngine";
import { GenericGenerationWorkspace } from "./GenericGenerationWorkspace";
import { MaterialImport } from "./MaterialImport";
import { downloadDocx, downloadText, resultToPlainText } from "./exportDocuments";

const CATEGORY_GROUPS = [
  { label: "课前", count: 10, categories: ["课前备课"], icon: BookOpen },
  { label: "课堂", count: 10, categories: ["课堂教学"], icon: PresentationChart },
  { label: "作业", count: 10, categories: ["作业与反馈"], icon: Notebook },
  { label: "考试", count: 10, categories: ["考试与评价"], icon: CheckCircle },
  { label: "提分", count: 10, categories: ["提分与个性化辅导"], icon: ChartLineUp },
  { label: "班级与家校", count: 30, categories: ["学生成长与心理支持", "班级管理", "家校沟通"], icon: UsersThree },
  { label: "教研", count: 20, categories: ["教研与教师成长", "教学资料与内容制作"], icon: MagnifyingGlass },
  { label: "教培运营", count: 20, categories: ["教培招生与学员服务", "机构与教务运营"], icon: Storefront },
];

const SCENE_ICONS = {
  "课前备课": BookOpen,
  "课堂教学": PresentationChart,
  "作业与反馈": Notebook,
  "考试与评价": CheckCircle,
  "提分与个性化辅导": ChartLineUp,
  "学生成长与心理支持": GraduationCap,
  "班级管理": UsersThree,
  "家校沟通": UserCircle,
  "教研与教师成长": MagnifyingGlass,
  "教学资料与内容制作": FileDoc,
  "教培招生与学员服务": Target,
  "机构与教务运营": Storefront,
};

const FEATURED_TOOLS = [
  { id: "P06", reason: "适合：从零准备一节课" },
  { id: "D04", reason: "适合：把教案整理成课堂课件" },
  { id: "H02", reason: "适合：兼顾不同水平学生" },
  { id: "H04", reason: "适合：减少重复批改工作" },
  { id: "E03", reason: "适合：快速补充符合目标的新题" },
  { id: "E04", reason: "适合：按目标组织完整试卷" },
  { id: "E10", reason: "适合：考试后定位教学问题" },
  { id: "S05", reason: "适合：订正后继续变式训练" },
  { id: "D03", reason: "适合：把试卷变成讲评课件" },
  { id: "F01", reason: "适合：快速写清家校通知" },
];
const EXAMPLES = ["备一节课", "分析一道错题", "准备家长会", "制作招生测评"];
const DEFAULT_QUERY = "我要给初二数学月考做一份试卷讲评";
const SUPPLEMENT_OPTIONS = {
  grade: {
    label: "年级",
    options: ["不限年级", "小学", "初中", "高中", "中职"],
  },
  subject: {
    label: "学科",
    options: ["不限学科", "语文", "数学", "英语", "物理", "化学", "生物", "政史地"],
  },
  material: {
    label: "已有材料",
    options: ["暂无材料", "教材", "教案", "试卷", "作业", "成绩表"],
  },
};

const MANUAL_SECTIONS = [
  { id: "manual-start", label: "快速开始" },
  { id: "manual-search", label: "用一句话找工具" },
  { id: "manual-categories", label: "按分类浏览" },
  { id: "manual-catalog", label: "使用 20 / 120 项目录" },
  { id: "manual-results", label: "看懂搜索结果" },
  { id: "manual-context", label: "补充任务信息" },
  { id: "manual-favorites", label: "收藏与使用记录" },
  { id: "manual-tool", label: "进入工具并开始" },
  { id: "manual-account", label: "账户、积分与设置" },
  { id: "manual-mobile", label: "手机端使用" },
  { id: "manual-help", label: "客服与功能建议" },
  { id: "manual-faq", label: "常见问题" },
  { id: "manual-boundaries", label: "当前版本说明" },
];

const MANUAL_GROUP_COPY = {
  课前: "备课、教学设计和课前材料准备。",
  课堂: "课堂活动、讲解、提问和实时教学支持。",
  作业: "作业生成、分层、批改、反馈和讲评。",
  考试: "命题、组卷、检查、阅卷和考试分析。",
  提分: "错因诊断、针对性训练和个性化提升。",
  班级与家校: "学生成长、班级管理和家校沟通。",
  教研: "教学研究、教师成长和教学资料制作。",
  教培运营: "招生、学员服务、教务和机构运营。",
};

const HOME_START_PATHS = [
  {
    label: "备课与课堂",
    title: "设计一节完整的课",
    description: "从教学目标、活动设计到课堂材料，一次找齐相关工具。",
    query: "我要设计一节完整的课堂教学",
    icon: BookOpen,
  },
  {
    label: "考试与提分",
    title: "分析试卷和学生问题",
    description: "检查试卷、分析答题、定位薄弱点，再安排后续训练。",
    query: "我有一份试卷，想分析学生答题和薄弱知识点",
    icon: ChartLineUp,
  },
  {
    label: "班级与家校",
    title: "准备一次家长沟通",
    description: "整理学生表现、会议提纲和后续沟通内容。",
    query: "我要准备家长会和后续家校沟通",
    icon: UsersThree,
  },
  {
    label: "教研与运营",
    title: "整理教研或运营任务",
    description: "从教学研究、资料制作到招生和教务工作。",
    query: "我要整理一次教研活动的完整方案",
    icon: MagnifyingGlass,
  },
];

const MATERIAL_STARTS = [
  {
    toolId: "E09",
    label: "试卷或答题卡",
    description: "上传扫描件或照片，先识别题目与作答，再进入批改和统计。",
    formats: "PDF · 图片 · 文字",
    icon: CheckCircle,
  },
  {
    toolId: "H04",
    label: "作业或作文",
    description: "导入学生作业，保留原文证据，生成逐项批改和反馈建议。",
    formats: "图片 · Word · PDF",
    icon: Notebook,
  },
  {
    toolId: "P02",
    label: "教材或已有教案",
    description: "先读懂原材料，再提炼结构、重点与后续可用的教学内容。",
    formats: "Word · PDF · 文字",
    icon: FileDoc,
  },
  {
    toolId: "E10",
    label: "成绩表",
    description: "导入班级数据，检查字段后分析分布、题目表现和学生分层。",
    formats: "Excel · CSV · 文字",
    icon: ChartLineUp,
  },
];

const DELIVERY_STEPS = [
  {
    index: "01",
    title: "选任务或导入材料",
    description: "可以说一句话，也可以从试卷、作业、教材或成绩表开始。",
  },
  {
    index: "02",
    title: "系统整理专业步骤",
    description: "把普通描述补成该任务需要的字段、证据和核对要求。",
  },
  {
    index: "03",
    title: "生成后继续修改",
    description: "核心成果优先呈现，支持逐段编辑、补充和重新核对。",
  },
  {
    index: "04",
    title: "下载并接着完成下一步",
    description: "导出真正可编辑的 Word 或文本，并推荐后续关联工具。",
  },
];

function Header({
  role,
  onHome,
  onFavorites,
  onHistory,
  onManual,
  onPoints,
  onSettings,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileWrapRef = useRef(null);
  const profileButtonRef = useRef(null);

  useEffect(() => {
    if (!profileOpen) return undefined;

    const closeOnOutside = (event) => {
      if (!profileWrapRef.current?.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setProfileOpen(false);
      profileButtonRef.current?.focus();
    };

    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen]);

  return (
    <header className="site-header">
      <button className="brand" onClick={onHome} aria-label="返回首页">
        <span className="brand-icon"><BookOpen size={25} weight="fill" /></span>
        <span>教师AI工作站</span>
      </button>
      <nav className="header-actions" aria-label="主要功能与账户">
        <button className="header-utility" onClick={onFavorites} aria-label="打开我的收藏">
          <BookmarkSimple size={21} />我的收藏
        </button>
        <button className="header-utility" onClick={onHistory} aria-label="打开使用记录">
          <ClockCounterClockwise size={21} />使用记录
        </button>
        <button className="header-utility" onClick={onManual} aria-label="打开使用手册">
          <BookOpen size={21} />使用手册
        </button>
        <span className="nav-divider" />
        <button className="points" onClick={onPoints}><span className="coin-dot" />1,288 积分</button>
        <span className="nav-divider" />
        <div className="profile-wrap" ref={profileWrapRef}>
          <button
            ref={profileButtonRef}
            onClick={() => setProfileOpen((value) => !value)}
            aria-expanded={profileOpen}
            aria-haspopup="true"
            aria-controls="teacher-profile-menu"
          >
            <UserCircle size={25} />李老师<CaretDown size={15} />
          </button>
          {profileOpen && (
            <div className="profile-menu" id="teacher-profile-menu">
              <strong>李老师</strong>
              <span>默认身份：{role}</span>
              <button onClick={() => { setProfileOpen(false); onSettings(); }}>账户设置</button>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}

function ToolIcon({ tool, size = 28 }) {
  const Icon = SCENE_ICONS[tool.category] || SquaresFour;
  return <Icon size={size} weight="regular" />;
}

function ToolCard({ tool, onOpen, compact = false, featured = false, displayIndex }) {
  const openTool = () => onOpen(tool);

  return (
    <article
      className={`tool-card ${compact ? "compact" : ""} ${featured ? "featured" : ""}`}
      onClick={openTool}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openTool();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`进入${tool.title}`}
    >
      <div className="tool-card-topline">
        <div className="tool-card-icon"><ToolIcon tool={tool} /></div>
        {featured && <span className="featured-index">{String(displayIndex).padStart(2, "0")}</span>}
      </div>
      <div className="tool-card-copy">
        <div className="tool-card-meta">{tool.category}</div>
        <h3>{tool.title}</h3>
        <p>{tool.output}</p>
        {tool.reason && <span className="recommend-reason">{tool.reason}</span>}
        <span className="tool-card-delivery">可编辑成果 · 支持下载</span>
      </div>
      <span className="tool-card-action" aria-hidden="true">
        进入工具<ArrowRight size={21} />
      </span>
    </article>
  );
}

function SearchBox({
  value,
  onChange,
  onSubmit,
  dark = false,
  autoFocus = false,
  inputRef,
  selectOnFocus = false,
}) {
  return (
    <form
      className={`search-box ${dark ? "on-dark" : ""}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="search-input-wrap">
        <MagnifyingGlass size={27} weight="regular" />
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={(event) => {
            if (selectOnFocus) event.currentTarget.select();
          }}
          placeholder={DEFAULT_QUERY}
          aria-label="描述你要完成的教师工作"
          autoFocus={autoFocus}
        />
        {value && (
          <button
            type="button"
            className="clear-search"
            onClick={() => onChange("")}
            aria-label="清空搜索"
          >
            <X size={18} />
          </button>
        )}
      </div>
      <button className="search-submit" type="submit">
        帮我找到工具<ArrowRight size={24} />
      </button>
    </form>
  );
}

function HomePage({
  tools,
  query,
  setQuery,
  onSearch,
  onOpenTool,
  onOpenCatalog,
  onOpenManual,
  onOpenSupport,
}) {
  const [activeGroup, setActiveGroup] = useState(0);
  const [categoryMode, setCategoryMode] = useState(false);
  const [shuffle, setShuffle] = useState(0);
  const [showcaseExpanded, setShowcaseExpanded] = useState(false);
  const recommendationsRef = useRef(null);
  const materialStartsRef = useRef(null);

  const recommendations = useMemo(() => {
    const source = categoryMode
      ? tools.filter((tool) => CATEGORY_GROUPS[activeGroup].categories.includes(tool.category))
      : FEATURED_TOOLS.map(({ id, reason }) => {
        const tool = tools.find((item) => item.id === id);
        return tool ? { ...tool, reason } : null;
      }).filter(Boolean);
    if (!source.length) return [];
    if (!categoryMode) return source;
    const offset = (shuffle * 6) % source.length;
    return [...source.slice(offset), ...source.slice(0, offset)].slice(0, 6);
  }, [activeGroup, categoryMode, tools, shuffle]);

  const categoryCounts = useMemo(() => {
    const map = new Map();
    tools.forEach((tool) => map.set(tool.category, (map.get(tool.category) || 0) + 1));
    return map;
  }, [tools]);

  const selectGroup = (index) => {
    setActiveGroup(index);
    setCategoryMode(true);
    setShuffle(0);
    window.requestAnimationFrame(() => {
      recommendationsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const activeGroupConfig = CATEGORY_GROUPS[activeGroup];
  const visibleRecommendations = categoryMode || showcaseExpanded
    ? recommendations
    : recommendations.slice(0, 5);

  return (
    <>
      <section className="hero" id="main-content" tabIndex={-1}>
        <div className="hero-inner">
          <p className="hero-kicker">
            <span>教师工作导航</span>
            120 项工具 · 12 类工作场景
          </p>
          <h1>每项教师工作，<br />都应该有明确的 <span>AI 入口。</span></h1>
          <p className="search-label">说清楚你现在要完成的工作</p>
          <SearchBox value={query} onChange={setQuery} onSubmit={onSearch} dark />
          <div className="search-examples">
            <span>试试：</span>
            {EXAMPLES.map((example) => (
              <button key={example} onClick={() => { setQuery(example); onSearch(example); }}>
                {example}
              </button>
            ))}
            <button
              className="material-jump"
              onClick={() => materialStartsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              我有文件，直接处理<ArrowRight size={15} />
            </button>
          </div>
          <div className="hero-proof" aria-label="搜索使用说明">
            <span><SquaresFour size={16} />一次推荐多个相关工具</span>
            <span><CheckCircle size={16} />年级和学科不必先填</span>
            <span><Sparkle size={16} />普通描述也能整理成专业流程</span>
          </div>
        </div>
      </section>

      <section className="category-ribbon" aria-label="工具大类">
        {CATEGORY_GROUPS.map((group, index) => {
          const Icon = group.icon;
          return (
            <button
              key={group.label}
              className={categoryMode && activeGroup === index ? "active" : ""}
              onClick={() => selectGroup(index)}
              aria-pressed={categoryMode && activeGroup === index}
              aria-label={`查看${group.label}的 ${group.count} 项工具`}
            >
              <Icon size={29} />
              <span><strong>{group.label}</strong><small>{group.count} 项</small></span>
            </button>
          );
        })}
      </section>

      <main className="home-content">
        <section
          className="content-section material-start-section"
          ref={materialStartsRef}
          aria-labelledby="material-start-title"
        >
          <div className="material-start-heading">
            <div>
              <span className="eyebrow">材料优先入口</span>
              <h2 id="material-start-title">手上已经有文件？从材料直接开始。</h2>
              <p>不需要先整理成提示词。选最接近的一类，进入工具后可粘贴文字或一键导入文件。</p>
            </div>
            <span className="material-support-note">单文件最高 12 MB · 导入后先核对识别文字</span>
          </div>
          <div className="material-start-grid">
            {MATERIAL_STARTS.map((item) => {
              const Icon = item.icon;
              const tool = tools.find((candidate) => candidate.id === item.toolId);
              return (
                <button key={item.toolId} onClick={() => tool && onOpenTool(tool)} disabled={!tool}>
                  <span className="material-start-icon"><Icon size={25} /></span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                    <em>{item.formats}</em>
                  </span>
                  <ArrowRight size={19} />
                </button>
              );
            })}
          </div>
        </section>

        <section
          className={`content-section ${categoryMode ? "" : "featured-showcase"}`}
          ref={recommendationsRef}
          aria-labelledby="featured-tools-title"
        >
          <div className="section-heading">
            <div>
              <h2 id="featured-tools-title">
                {categoryMode ? `${activeGroupConfig.label}工具` : "教师常用工具展台"}
              </h2>
              <p>
                {categoryMode
                  ? `这里有 ${activeGroupConfig.count} 项${activeGroupConfig.label}相关工具`
                  : "10 个高频入口，覆盖备课、作业、考试、提分和家校沟通"}
              </p>
            </div>
            <div className="section-actions">
              {categoryMode ? (
                <>
                <button
                  className="underlined-action"
                  onClick={() => onOpenCatalog({
                    title: `${activeGroupConfig.label}工具`,
                    subtitle: `共 ${activeGroupConfig.count} 项，按教师工作场景整理`,
                    categories: activeGroupConfig.categories,
                  })}
                >
                  查看全部 {activeGroupConfig.count} 项<ArrowRight size={18} />
                </button>
                <button className="text-action" onClick={() => setShuffle((value) => value + 1)}>
                  换一批<ClockCounterClockwise size={19} />
                </button>
                </>
              ) : (
                <>
                  <button
                    className="showcase-toggle"
                    onClick={() => setShowcaseExpanded((value) => !value)}
                    aria-expanded={showcaseExpanded}
                    aria-controls="featured-tools-grid"
                  >
                    {showcaseExpanded ? "收起展台" : "展开全部 10 个"}
                    {showcaseExpanded ? <CaretUp size={18} /> : <CaretDown size={18} />}
                  </button>
                  <button
                    className="underlined-action"
                    onClick={() => onOpenCatalog({
                      title: "全部 120 项教师工作",
                      subtitle: "覆盖备课、课堂、作业、考试、家校、教研与教培运营",
                      categories: null,
                    })}
                  >
                    查看全部 120 项<ArrowRight size={18} />
                  </button>
                </>
              )}
            </div>
          </div>
          <div
            id="featured-tools-grid"
            className={`${categoryMode ? "recommend-grid" : "showcase-grid"} ${showcaseExpanded ? "expanded" : "collapsed"}`}
          >
            {visibleRecommendations.map((tool, index) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                onOpen={onOpenTool}
                featured={!categoryMode}
                displayIndex={index + 1}
              />
            ))}
          </div>
          {!categoryMode && (
            <p className="showcase-swipe-hint">
              {showcaseExpanded ? "左右滑动查看全部 10 个工具" : "左右滑动查看当前 5 个工具"}
              <ArrowRight size={16} />
            </p>
          )}
        </section>

        <section className="content-section scenes-section">
          <div className="section-heading">
            <div>
              <h2>全部场景分类 <span>（共 12 类）</span></h2>
              <p>按备课、课堂、作业、考试等工作整理</p>
            </div>
            <button
              className="underlined-action"
              onClick={() => onOpenCatalog({
                title: "全部 120 项教师工作",
                subtitle: "覆盖备课、课堂、作业、考试、家校、教研与教培运营",
                categories: null,
              })}
            >
              查看全部 120 项教师工作<ArrowRight size={19} />
            </button>
          </div>
          <div className="scene-grid">
            {[...categoryCounts.entries()].map(([category, count]) => {
              const Icon = SCENE_ICONS[category] || SquaresFour;
              return (
                <button
                  key={category}
                  onClick={() => onOpenCatalog({
                    title: category,
                    subtitle: `共 ${count} 项，进入具体工具前无需先填写年级或学科`,
                    categories: [category],
                  })}
                >
                  <Icon size={27} />
                  <span><strong>{category}</strong><small>{count} 项</small></span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="content-section home-paths-section">
          <div className="section-heading">
            <div>
              <h2>常见工作，从这里直接开始</h2>
              <p>选择一个接近的任务，我们会继续帮你匹配工具</p>
            </div>
          </div>
          <div className="home-paths-grid">
            {HOME_START_PATHS.map((path) => {
              const Icon = path.icon;
              return (
                <button key={path.title} onClick={() => onSearch(path.query)}>
                  <span className="home-path-icon"><Icon size={27} /></span>
                  <span className="home-path-copy">
                    <small>{path.label}</small>
                    <strong>{path.title}</strong>
                    <em>{path.description}</em>
                  </span>
                  <ArrowRight size={21} />
                </button>
              );
            })}
          </div>
        </section>

        <section className="content-section delivery-section" aria-labelledby="delivery-title">
          <div className="section-heading">
            <div>
              <h2 id="delivery-title">不是生成一段文字，而是交付一份能继续用的成果</h2>
              <p>把教师真实工作拆成清楚、可检查、可下载的四个阶段</p>
            </div>
          </div>
          <ol className="delivery-steps">
            {DELIVERY_STEPS.map((step) => (
              <li key={step.index}>
                <span>{step.index}</span>
                <strong>{step.title}</strong>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
          <div className="delivery-trust-row">
            <span><ShieldCheck size={20} />材料先在本地解析，敏感信息会提示隐藏</span>
            <span><PencilSimple size={20} />生成结果可以逐段编辑，不会锁死</span>
            <span><DownloadSimple size={20} />Word 使用真实 .docx 文件，不是改后缀</span>
          </div>
        </section>
      </main>

      <section className="home-help-section">
        <div className="home-help-inner">
          <div className="home-help-copy">
            <span className="eyebrow">服务与帮助</span>
            <h2>没找到答案，也不用停在这里。</h2>
            <p>可以查看完整手册、记录问题，或者告诉我们你还需要什么功能。</p>
          </div>
          <div className="home-help-actions">
            <button onClick={() => onOpenSupport("contact")}>
              <ChatCircleDots size={28} />
              <span><strong>联系客服</strong><small>记录使用、账号或支付问题</small></span>
              <ArrowRight size={20} />
            </button>
            <button onClick={onOpenManual}>
              <BookOpen size={28} />
              <span><strong>查看使用手册</strong><small>按章节找到具体操作方法</small></span>
              <ArrowRight size={20} />
            </button>
            <button onClick={() => onOpenSupport("feedback")}>
              <Lightbulb size={28} />
              <span><strong>提交功能建议</strong><small>告诉我们还缺少什么教师工具</small></span>
              <ArrowRight size={20} />
            </button>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="site-footer-main">
          <div>
            <span className="brand footer-brand">
              <span className="brand-icon"><BookOpen size={24} weight="fill" /></span>
              <span>教师AI工作站</span>
            </span>
            <p>把教师工作拆成清楚、可直接使用的 AI 工具入口。</p>
          </div>
          <nav aria-label="页脚导航">
            <button onClick={() => onOpenCatalog({
              title: "全部 120 项教师工作",
              subtitle: "按 8 大工作分组和 12 个具体场景查看全部工具",
              categories: null,
            })}>全部工具</button>
            <button onClick={onOpenManual}>使用手册</button>
            <button onClick={() => onOpenSupport("contact")}>联系客服</button>
            <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
              返回顶部<ArrowUp size={16} />
            </button>
          </nav>
        </div>
        <div className="site-footer-bottom">
          <span>© 2026 教师AI工作站</span>
          <span>当前为功能验证版本</span>
        </div>
      </footer>
    </>
  );
}

function ResultPage({
  tools,
  query,
  searchedQuery,
  setQuery,
  result,
  onSearch,
  onBack,
  onOpenTool,
}) {
  const [selectedClarification, setSelectedClarification] = useState(null);
  const [rewriteHint, setRewriteHint] = useState(false);
  const [activeSupplement, setActiveSupplement] = useState(null);
  const [supplements, setSupplements] = useState({});
  const searchInputRef = useRef(null);

  useEffect(() => {
    setSelectedClarification(null);
    setActiveSupplement(null);
    setSupplements({});
  }, [searchedQuery]);

  const applyClarification = (option) => {
    setSelectedClarification(option.label);
    onSearch(searchedQuery, {
      preferredIds: option.ids,
      skipClarification: true,
      refinementLabel: option.label,
    });
  };

  const startRewrite = () => {
    setQuery("");
    setRewriteHint(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  const applySupplement = (key, value) => {
    const nextSupplements = { ...supplements, [key]: value };
    setSupplements(nextSupplements);
    setActiveSupplement(null);
    const refinementLabel = Object.values(nextSupplements)
      .filter((item) => item && !item.startsWith("不限") && item !== "暂无材料")
      .join(" · ");
    onSearch(searchedQuery, {
      preferredIds: result.direct.map((tool) => tool.id),
      skipClarification: true,
      refinementLabel: refinementLabel || "通用场景",
    });
  };

  return (
    <main className="results-page" id="main-content" tabIndex={-1}>
      <div className="results-topbar">
        <button className="back-button" onClick={onBack}><ArrowLeft size={20} />返回首页</button>
        <SearchBox
          value={query}
          onChange={(value) => {
            setQuery(value);
            setRewriteHint(false);
          }}
          onSubmit={() => {
            setRewriteHint(false);
            onSearch();
          }}
          autoFocus={false}
          inputRef={searchInputRef}
          selectOnFocus
        />
      </div>
      {rewriteHint && (
        <p className="rewrite-hint" role="status">
          已清空上一次内容。请直接输入新的需求，本次搜索会重新开始。
        </p>
      )}

      <section className={`understanding-panel ${result.mode === "safety" ? "safety" : ""}`}>
        <div className="understanding-icon">
          {result.mode === "safety" ? <Question size={28} /> : <Sparkle size={28} />}
        </div>
        <div>
          <span className="eyebrow">我们理解你的需求是</span>
          <h1>{searchedQuery}</h1>
          <p>{result.message}</p>
          <div className="concept-tags">
            {result.concepts.length ? result.concepts.map((concept) => (
              <span key={concept}>{concept}</span>
            )) : <span>可以补充更多信息</span>}
            {Object.entries(SUPPLEMENT_OPTIONS).map(([key, config]) => (
              <button
                key={key}
                className={supplements[key] ? "selected" : ""}
                onClick={() => setActiveSupplement((current) => current === key ? null : key)}
                aria-expanded={activeSupplement === key}
              >
                {supplements[key] || `＋补充${config.label}`}
              </button>
            ))}
          </div>
          {activeSupplement && (
            <div className="context-editor" role="group" aria-label={`补充${SUPPLEMENT_OPTIONS[activeSupplement].label}`}>
              <strong>选择{SUPPLEMENT_OPTIONS[activeSupplement].label}</strong>
              <div>
                {SUPPLEMENT_OPTIONS[activeSupplement].options.map((option) => (
                  <button
                    key={option}
                    className={supplements[activeSupplement] === option ? "selected" : ""}
                    onClick={() => applySupplement(activeSupplement, option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {result.clarification && (
        <section className="clarification-card">
          <span className="eyebrow">还需要确认一项</span>
          <h2>{result.clarification.question}</h2>
          {result.clarification.options.length > 0 && (
            <div className="clarification-options">
              {result.clarification.options.map((option) => (
                <button
                  key={option.label}
                  className={selectedClarification === option.label ? "selected" : ""}
                  onClick={() => applyClarification(option)}
                >
                  {option.label}<ArrowRight size={18} />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {result.workflows.length > 0 && (
        <section className="workflow-section">
          <div className="result-section-heading">
            <div><span className="section-index">01</span><h2>推荐工作流</h2></div>
            <p>一个需求包含多项工作时，可以按这些步骤完成</p>
          </div>
          {result.workflows.map((workflow) => (
            <div className="workflow-card" key={workflow.name}>
              <div className="workflow-title">
                <Sparkle size={22} weight="fill" />
                <strong>{workflow.name}</strong>
                <span>{workflow.steps.length} 个步骤</span>
              </div>
              <div className="workflow-steps">
                {workflow.steps.map((step, index) => (
                  <div className="workflow-step" key={step.id}>
                    <button onClick={() => onOpenTool(step)}>
                      <small>{String(index + 1).padStart(2, "0")}</small>
                      <ToolIcon tool={step} size={23} />
                      <span>{step.title}</span>
                    </button>
                    {index < workflow.steps.length - 1 && <ArrowRight size={18} />}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {result.direct.length > 0 && (
        <section className="result-list-section">
          <div className="result-section-heading">
            <div><span className="section-index">{result.workflows.length ? "02" : "01"}</span><h2>直接相关</h2></div>
            <p>这些工具最符合你刚才描述的任务</p>
          </div>
          <div className="result-grid">
            {result.direct.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} compact />
            ))}
          </div>
        </section>
      )}

      {result.related.length > 0 && (
        <section className="result-list-section related-section">
          <div className="result-section-heading">
            <div><span className="section-index">{result.workflows.length ? "03" : "02"}</span><h2>可能相关</h2></div>
            <p>这些工具经常会在下一步用到</p>
          </div>
          <div className="related-list">
            {result.related.map((tool) => (
              <button key={tool.id} onClick={() => onOpenTool(tool)}>
                <span className="related-icon"><ToolIcon tool={tool} size={23} /></span>
                <span><strong>{tool.title}</strong><small>{tool.category} · {tool.output}</small></span>
                <ArrowRight size={19} />
              </button>
            ))}
          </div>
        </section>
      )}

      <button className="not-right" onClick={startRewrite}>
        结果不合适？重新描述<Question size={18} />
      </button>
    </main>
  );
}

function ManualPage({ onHome, onOpenCatalog, onTrySearch, onOpenSupport }) {
  return (
    <main className="manual-page" id="main-content" tabIndex={-1}>
      <section className="manual-hero">
        <button className="back-button" onClick={onHome}><ArrowLeft size={20} />返回首页</button>
        <div className="manual-hero-copy">
          <span className="eyebrow">教师 AI 工作站使用手册</span>
          <h1>想找什么，直接点目录。</h1>
          <p>从描述需求到进入工具，这里说明每个入口怎么用。第一次使用，先看“快速开始”就够了。</p>
          <div className="manual-hero-actions">
            <button className="manual-primary" onClick={() => onTrySearch("我要给初二数学月考做一份试卷讲评")}>
              查看搜索示例<ArrowRight size={20} />
            </button>
            <button className="manual-secondary" onClick={() => onOpenCatalog({
              title: "全部 120 项教师工作",
              subtitle: "按 8 大工作分组和 12 个具体场景查看全部工具",
              categories: null,
              returnPage: "manual",
              returnSection: "manual-start",
            })}>
              打开 120 项目录<SquaresFour size={20} />
            </button>
          </div>
        </div>
        <div className="manual-quick-note">
          <strong>最快的用法</strong>
          <p>在首页输入一句话，例如“帮我分析这次考试的错题”，系统会同时按任务目的、工具名称和关键词查找。</p>
        </div>
      </section>

      <div className="manual-layout">
        <aside className="manual-toc">
          <span>手册目录</span>
          <nav aria-label="使用手册目录">
            {MANUAL_SECTIONS.map((section, index) => (
              <a key={section.id} href={`#${section.id}`}>
                <small>{String(index + 1).padStart(2, "0")}</small>
                {section.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="manual-content">
          <section className="manual-section" id="manual-start">
            <div className="manual-section-heading">
              <span className="section-index">01</span>
              <div>
                <span className="eyebrow">快速开始</span>
                <h2>三步找到并使用工具</h2>
              </div>
            </div>
            <ol className="manual-steps">
              <li>
                <strong>描述工作</strong>
                <p>在首页输入你现在要做什么，写一句完整的话即可。</p>
              </li>
              <li>
                <strong>比较结果</strong>
                <p>先看“直接相关”，再看“可能相关”和推荐工作流。</p>
              </li>
              <li>
                <strong>进入工具</strong>
                <p>点击整张工具卡，确认产出内容后选择“开始使用这个工具”。</p>
              </li>
            </ol>
            <div className="manual-callout">
              <strong>不用先填年级或学科。</strong>
              <span>这些信息可以不填，也可以在看到结果后再补充。</span>
            </div>
          </section>

          <section className="manual-section" id="manual-search">
            <div className="manual-section-heading">
              <span className="section-index">02</span>
              <div>
                <span className="eyebrow">搜索</span>
                <h2>用一句话找工具</h2>
              </div>
            </div>
            <p>可以写任务，也可以直接输入工具名称。描述得越具体，排在前面的结果越准确。</p>
            <div className="manual-example-grid">
              <article>
                <span>只说任务</span>
                <strong>“做一份试卷”</strong>
                <p>会同时列出出卷、检查、批改分析和试卷讲评等方向。</p>
              </article>
              <article>
                <span>说明想得到什么</span>
                <strong>“把错题整理成讲评课件”</strong>
                <p>系统会优先匹配错题分析、讲评和课件制作工具。</p>
              </article>
              <article>
                <span>说明已有材料</span>
                <strong>“我有成绩表，想找出薄弱知识点”</strong>
                <p>已有材料会帮助系统判断下一步该用什么工具。</p>
              </article>
            </div>
            <button className="manual-inline-action" onClick={() => onTrySearch("试卷")}>
              试一下“试卷”会找到什么<ArrowRight size={18} />
            </button>
          </section>

          <section className="manual-section" id="manual-categories">
            <div className="manual-section-heading">
              <span className="section-index">03</span>
              <div>
                <span className="eyebrow">分类</span>
                <h2>不想搜索时，按工作分类浏览</h2>
              </div>
            </div>
            <p>首页上方有 8 个工作分组。点击任一分组，会先展示该分组里的常用工具，再进入完整目录。</p>
            <div className="manual-group-grid">
              {CATEGORY_GROUPS.map((group) => {
                const Icon = group.icon;
                return (
                  <button
                    key={group.label}
                    type="button"
                    onClick={() => onOpenCatalog({
                      title: `${group.label}工具`,
                      subtitle: `共 ${group.count} 项，按教师工作场景整理`,
                      categories: group.categories,
                      returnPage: "manual",
                      returnSection: "manual-categories",
                    })}
                    aria-label={`打开${group.label}的 ${group.count} 项工具`}
                  >
                    <Icon size={25} />
                    <div>
                      <strong>{group.label}<small>{group.count} 项</small></strong>
                      <p>{MANUAL_GROUP_COPY[group.label]}</p>
                    </div>
                    <ArrowRight className="manual-group-arrow" size={19} />
                  </button>
                );
              })}
            </div>
            <p className="manual-detail-note">
              8 个大分组下面还有 12 个具体场景，包括课前备课、课堂教学、作业与反馈、考试与评价、提分与个性化辅导、学生成长与心理支持、班级管理、家校沟通、教研与教师成长、教学资料与内容制作、教培招生与学员服务、机构与教务运营。
            </p>
          </section>

          <section className="manual-section" id="manual-catalog">
            <div className="manual-section-heading">
              <span className="section-index">04</span>
              <div>
                <span className="eyebrow">完整目录</span>
                <h2>20 项目录和 120 项目录怎么用</h2>
              </div>
            </div>
            <div className="manual-split">
              <article>
                <h3>查看全部 20 项</h3>
                <p>点击某个工作分组后，会出现“查看全部 20 项”等入口。打开后只看当前分组，更适合目标已经比较明确时使用。</p>
              </article>
              <article>
                <h3>查看全部 120 项教师工作</h3>
                <p>打开完整目录后，可以在“全部”和 8 个工作分组之间切换，也能继续按 12 个具体场景查看。</p>
              </article>
            </div>
            <ul className="manual-check-list">
              <li><CheckCircle size={19} />目录内搜索支持工具名称、工作场景和想得到的结果。</li>
              <li><CheckCircle size={19} />工具卡整块都能点击，不需要只点箭头。</li>
              <li><CheckCircle size={19} />点击顶部“全部”可以恢复完整目录。</li>
            </ul>
            <button className="manual-inline-action" onClick={() => onOpenCatalog({
              title: "全部 120 项教师工作",
              subtitle: "按 8 大工作分组和 12 个具体场景查看全部工具",
              categories: null,
              returnPage: "manual",
              returnSection: "manual-catalog",
            })}>
              现在打开完整目录<ArrowRight size={18} />
            </button>
          </section>

          <section className="manual-section" id="manual-results">
            <div className="manual-section-heading">
              <span className="section-index">05</span>
              <div>
                <span className="eyebrow">搜索结果</span>
                <h2>每一组结果分别表示什么</h2>
              </div>
            </div>
            <div className="manual-result-guide">
              <article>
                <span>01</span>
                <div><strong>推荐工作流</strong><p>当一个需求包含多项工作时，把它拆成可以按顺序完成的步骤。</p></div>
              </article>
              <article>
                <span>02</span>
                <div><strong>直接相关</strong><p>与当前任务、关键词或期望产出最接近的工具。</p></div>
              </article>
              <article>
                <span>03</span>
                <div><strong>可能相关</strong><p>不是同一件事，但经常会在前后步骤中一起使用。</p></div>
              </article>
            </div>
            <p>如果结果不合适，点页面底部的“结果不合适？重新描述”。搜索框会清空，新输入不会接在旧内容后面。</p>
          </section>

          <section className="manual-section" id="manual-context">
            <div className="manual-section-heading">
              <span className="section-index">06</span>
              <div>
                <span className="eyebrow">补充信息</span>
                <h2>年级、学科和已有材料都不是必填项</h2>
              </div>
            </div>
            <p>系统先根据你输入的任务给出结果。需要进一步缩小范围时，再补充年级、学科或已有材料。</p>
            <div className="manual-context-list">
              <article><strong>年级</strong><span>小学、初中、高中、中职，或不限年级。</span></article>
              <article><strong>学科</strong><span>语文、数学、英语、理化生、政史地，或不限学科。</span></article>
              <article><strong>已有材料</strong><span>教材、教案、试卷、作业、成绩表，或暂无材料。</span></article>
            </div>
            <div className="manual-callout">
              <strong>补充信息只调整排序。</strong>
              <span>不会把工具绑定到某个固定年级或学科。</span>
            </div>
          </section>

          <section className="manual-section" id="manual-favorites">
            <div className="manual-section-heading">
              <span className="section-index">07</span>
              <div>
                <span className="eyebrow">个人工具箱</span>
                <h2>收藏与使用记录</h2>
              </div>
            </div>
            <div className="manual-split">
              <article>
                <h3><BookmarkSimple size={20} />我的收藏</h3>
                <p>打开工具详情后点“收藏这个工具”。下次可从页面右上角的“我的收藏”直接进入。</p>
              </article>
              <article>
                <h3><ClockCounterClockwise size={20} />使用记录</h3>
                <p>点击“开始使用这个工具”后，系统会自动保存最近记录，重复使用时不用重新查找。</p>
              </article>
            </div>
            <p className="manual-detail-note">收藏、使用记录和个人设置目前都保存在当前浏览器。更换设备或清除浏览器数据后，这些内容不会自动同步。</p>
          </section>

          <section className="manual-section" id="manual-tool">
            <div className="manual-section-heading">
              <span className="section-index">08</span>
              <div>
                <span className="eyebrow">开始使用</span>
                <h2>从工具卡到成果生成</h2>
              </div>
            </div>
            <ol className="manual-plain-steps">
              <li><span>1</span><div><strong>打开工具卡</strong><p>点击卡片任意位置，查看这个工具解决什么问题、会得到什么内容。</p></div></li>
              <li><span>2</span><div><strong>确认是否收藏</strong><p>经常使用的工具可以先收藏，也可以直接继续。</p></div></li>
              <li><span>3</span><div><strong>描述这次任务</strong><p>点击“开始使用这个工具”，输入本次任务。年级、学科和材料仍然可以不填。</p></div></li>
              <li><span>4</span><div><strong>生成并继续修改</strong><p>120 项工具都按各自专业模板整理成果，生成后可以修改、保存、复制和下载。</p></div></li>
            </ol>
          </section>

          <section className="manual-section" id="manual-account">
            <div className="manual-section-heading">
              <span className="section-index">09</span>
              <div>
                <span className="eyebrow">账户</span>
                <h2>积分和个人设置</h2>
              </div>
            </div>
            <div className="manual-split">
              <article>
                <h3>积分</h3>
                <p>页面右上角显示积分余额。当前版本只是界面演示，不会真实扣费，也没有站内支付。</p>
              </article>
              <article>
                <h3>个人设置</h3>
                <p>可以保存默认身份、学段和学科。它们只用于减少重复填写，不会限制搜索范围。</p>
              </article>
            </div>
          </section>

          <section className="manual-section" id="manual-mobile">
            <div className="manual-section-heading">
              <span className="section-index">10</span>
              <div>
                <span className="eyebrow">手机端</span>
                <h2>在手机上也能完成主要操作</h2>
              </div>
            </div>
            <p>手机端会把搜索按钮放到输入框下方，分类和目录支持横向滑动。工具卡、收藏、记录、手册目录和任务准备功能都可以正常使用。</p>
            <div className="manual-callout">
              <strong>找不到某个分类？</strong>
              <span>在分类栏或目录分组栏上左右滑动即可。</span>
            </div>
          </section>

          <section className="manual-section" id="manual-help">
            <div className="manual-section-heading">
              <span className="section-index">11</span>
              <div>
                <span className="eyebrow">服务与帮助</span>
                <h2>联系客服或提交功能建议</h2>
              </div>
            </div>
            <p>首页底部提供客服和功能建议入口。当前演示版会把内容保存为本地草稿，不会向外发送。</p>
            <div className="manual-support-actions">
              <button onClick={() => onOpenSupport("contact")}>
                <ChatCircleDots size={24} />
                <span><strong>联系客服</strong><small>记录工具、功能、账号、积分或支付问题</small></span>
                <ArrowRight size={19} />
              </button>
              <button onClick={() => onOpenSupport("feedback")}>
                <Lightbulb size={24} />
                <span><strong>提交功能建议</strong><small>记录缺少的工具或希望改进的操作</small></span>
                <ArrowRight size={19} />
              </button>
            </div>
          </section>

          <section className="manual-section" id="manual-faq">
            <div className="manual-section-heading">
              <span className="section-index">12</span>
              <div>
                <span className="eyebrow">常见问题</span>
                <h2>使用中容易遇到的情况</h2>
              </div>
            </div>
            <div className="manual-faq">
              <details>
                <summary>没有年级或学科，还能搜索吗？<CaretDown size={18} /></summary>
                <p>可以。直接描述任务就能搜索，年级和学科只用于进一步调整结果顺序。</p>
              </details>
              <details>
                <summary>为什么输入“试卷”会出现多种工具？<CaretDown size={18} /></summary>
                <p>“试卷”可能代表出卷、检查、批改、分析或讲评。系统会同时给出这些相关方向，再由你选择。</p>
              </details>
              <details>
                <summary>搜索结果不准确怎么办？<CaretDown size={18} /></summary>
                <p>点“结果不合适？重新描述”，改为说明你想得到什么，或者说明手上已经有什么材料。</p>
              </details>
              <details>
                <summary>可以直接搜索工具名称吗？<CaretDown size={18} /></summary>
                <p>可以。工具名称、常见叫法、工作关键词和期望产出都会参与匹配。</p>
              </details>
              <details>
                <summary>收藏和记录会同步到其他设备吗？<CaretDown size={18} /></summary>
                <p>当前不会。数据只保存在正在使用的浏览器里，登录与跨设备同步需要后端服务。</p>
              </details>
              <details>
                <summary>现在可以上传材料、生成内容或支付吗？<CaretDown size={18} /></summary>
                <p>120 项工具支持粘贴文字，也可以直接导入 PDF、Word、Excel 和文本文件；图片或扫描版材料需要先经过 OCR。</p>
              </details>
            </div>
          </section>

          <section className="manual-section manual-boundary-section" id="manual-boundaries">
            <div className="manual-section-heading">
              <span className="section-index">13</span>
              <div>
                <span className="eyebrow">当前版本说明</span>
                <h2>已经能用的部分，以及还没有接入的部分</h2>
              </div>
            </div>
            <div className="manual-boundary-grid">
              <article>
                <CheckCircle size={24} />
                <h3>现在已经可以使用</h3>
                <p>需求搜索、关键词匹配、结果分组、工作流、120 项目录、收藏与记录；全部工具还支持专业成果生成、在线修改、本地草稿和真实 Word 下载。</p>
              </article>
              <article>
                <Question size={24} />
                <h3>需要后端后才能使用</h3>
                <p>账号登录、跨设备同步、文件上传、其他 119 个工具的专属生成流程、真实积分扣费、站内支付和支付自动到账。</p>
              </article>
            </div>
            <button className="manual-primary manual-bottom-action" onClick={onHome}>
              回到首页开始使用<ArrowRight size={20} />
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}

function CatalogPage({
  tools,
  config,
  onBack,
  onOpenTool,
  backLabel = "返回首页",
}) {
  const [catalogQuery, setCatalogQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState("all");

  const availableGroups = useMemo(() =>
    CATEGORY_GROUPS.filter((group) =>
      !config.categories || group.categories.some((category) => config.categories.includes(category)),
    ), [config.categories]);

  const scopedTools = useMemo(() => {
    let source = config.categories
      ? tools.filter((tool) => config.categories.includes(tool.category))
      : tools;
    if (activeGroup !== "all") {
      if (config.categories?.includes(activeGroup)) {
        source = source.filter((tool) => tool.category === activeGroup);
      } else {
        const group = CATEGORY_GROUPS.find((item) => item.label === activeGroup);
        source = source.filter((tool) => group?.categories.includes(tool.category));
      }
    }
    const normalizedQuery = catalogQuery.trim().toLowerCase();
    if (!normalizedQuery) return source;
    return source.filter((tool) =>
      [tool.title, tool.category, tool.userNeed, tool.output, ...(tool.aliases || [])]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [activeGroup, catalogQuery, config.categories, tools]);

  const visibleGroups = activeGroup === "all"
    ? availableGroups
    : availableGroups.filter((group) =>
      group.label === activeGroup || group.categories.includes(activeGroup),
    );

  const navigationItems = config.categories
    ? config.categories.map((category) => ({
      label: category,
      categories: [category],
      icon: SCENE_ICONS[category] || SquaresFour,
    }))
    : availableGroups;

  return (
    <main className="catalog-page" id="main-content" tabIndex={-1}>
      <section className="catalog-page-hero">
        <button className="back-button" onClick={onBack}><ArrowLeft size={20} />{backLabel}</button>
        <div className="catalog-page-heading">
          <span className="eyebrow">教师工作目录</span>
          <h1>{config.title}</h1>
          <p>{config.subtitle}</p>
        </div>
        <label className="catalog-page-search">
          <MagnifyingGlass size={25} />
          <input
            value={catalogQuery}
            onChange={(event) => setCatalogQuery(event.target.value)}
            placeholder="搜索工具名称、工作场景或想得到的结果"
            aria-label="搜索教师工作目录"
            autoFocus
          />
          {catalogQuery && (
            <button onClick={() => setCatalogQuery("")} aria-label="清空目录搜索"><X size={18} /></button>
          )}
          <span>找到 {scopedTools.length} 项</span>
        </label>
      </section>

      <nav className="catalog-group-nav" aria-label="教师工作分组">
        <button
          className={activeGroup === "all" ? "active" : ""}
          onClick={() => setActiveGroup("all")}
          aria-pressed={activeGroup === "all"}
        >
          全部<span>{config.categories ? tools.filter((tool) => config.categories.includes(tool.category)).length : tools.length}</span>
        </button>
        {navigationItems.map((group) => {
          const Icon = group.icon;
          const groupCount = tools.filter((tool) =>
            group.categories.includes(tool.category),
          ).length;
          return (
            <button
              key={group.label}
              className={activeGroup === group.label ? "active" : ""}
              onClick={() => setActiveGroup(group.label)}
              aria-pressed={activeGroup === group.label}
            >
              <Icon size={22} />
              {group.label}<span>{groupCount}</span>
            </button>
          );
        })}
      </nav>

      <div className="catalog-page-content">
        {visibleGroups.map((group, groupIndex) => {
          const groupTools = scopedTools.filter((tool) => group.categories.includes(tool.category));
          if (!groupTools.length) return null;
          const Icon = group.icon;
          return (
            <section className="catalog-page-group" key={group.label}>
              <div className="catalog-page-group-heading">
                <span className="section-index">{String(groupIndex + 1).padStart(2, "0")}</span>
                <Icon size={28} />
                <div>
                  <h2>{group.label}</h2>
                  <p>{groupTools.length} 项工具 · {group.categories.join("、")}</p>
                </div>
              </div>
              {group.categories.map((category) => {
                const categoryTools = groupTools.filter((tool) => tool.category === category);
                if (!categoryTools.length) return null;
                return (
                  <div className="catalog-category-block" key={category}>
                    <div className="catalog-category-heading">
                      <h3>{category}</h3>
                      <span>{categoryTools.length} 项</span>
                    </div>
                    <div className="catalog-page-grid">
                      {categoryTools.map((tool) => (
                        <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} compact />
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}

        {!scopedTools.length && (
          <div className="panel-empty catalog-page-empty">
            <MagnifyingGlass size={38} />
            <h3>当前分组里没有匹配结果</h3>
            <p>可以换一个工具名称、工作场景或产出类型再试试。</p>
          </div>
        )}
      </div>
    </main>
  );
}

function CatalogDrawer({
  panel,
  tools,
  favoriteIds,
  history,
  onClose,
  onOpenTool,
  onToggleFavorite,
}) {
  const [catalogQuery, setCatalogQuery] = useState("");
  const closeButtonRef = useRef(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  const visibleTools = useMemo(() => {
    let source = tools;
    if (panel.mode === "favorites") {
      source = tools.filter((tool) => favoriteIds.includes(tool.id));
    } else if (panel.mode === "history") {
      source = history
        .map((record) => tools.find((tool) => tool.id === record.id))
        .filter(Boolean);
    } else if (panel.categories) {
      source = tools.filter((tool) => panel.categories.includes(tool.category));
    }

    const normalizedQuery = catalogQuery.trim().toLowerCase();
    if (!normalizedQuery) return source;
    return source.filter((tool) =>
      [tool.title, tool.category, tool.userNeed, tool.output, ...(tool.aliases || [])]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [catalogQuery, favoriteIds, history, panel, tools]);

  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="catalog-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button ref={closeButtonRef} className="drawer-close" onClick={onClose} aria-label="关闭">
          <X size={22} />
        </button>
        <span className="eyebrow">教师工作目录</span>
        <h2 id="catalog-title">{panel.title}</h2>
        <p className="catalog-subtitle">{panel.subtitle}</p>

        <label className="catalog-search">
          <MagnifyingGlass size={21} />
          <input
            value={catalogQuery}
            onChange={(event) => setCatalogQuery(event.target.value)}
            placeholder="在当前目录里搜索工具"
            aria-label="在当前目录里搜索工具"
          />
          {catalogQuery && (
            <button onClick={() => setCatalogQuery("")} aria-label="清空目录搜索">
              <X size={17} />
            </button>
          )}
        </label>

        <div className="catalog-summary" aria-live="polite">
          <strong>{visibleTools.length}</strong>
          <span>项工具</span>
        </div>

        {visibleTools.length ? (
          <div className="catalog-list">
            {visibleTools.map((tool) => (
              <article key={tool.id}>
                <button className="catalog-tool-main" onClick={() => onOpenTool(tool)}>
                  <span className="catalog-tool-icon"><ToolIcon tool={tool} size={24} /></span>
                  <span>
                    <small>{tool.category}</small>
                    <strong>{tool.title}</strong>
                    <em>{tool.output}</em>
                  </span>
                  <ArrowRight size={19} />
                </button>
                <button
                  className={`catalog-favorite ${favoriteIds.includes(tool.id) ? "selected" : ""}`}
                  onClick={() => onToggleFavorite(tool)}
                  aria-label={`${favoriteIds.includes(tool.id) ? "取消收藏" : "收藏"}${tool.title}`}
                  aria-pressed={favoriteIds.includes(tool.id)}
                >
                  <BookmarkSimple size={20} weight={favoriteIds.includes(tool.id) ? "fill" : "regular"} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="panel-empty">
            <SquaresFour size={34} />
            <h3>{panel.mode === "favorites" ? "还没有收藏工具" : panel.mode === "history" ? "还没有使用记录" : "当前搜索没有结果"}</h3>
            <p>
              {panel.mode === "favorites"
                ? "打开任意工具，在详情里点“收藏”即可放到这里。"
                : panel.mode === "history"
                  ? "进入并开始使用工具后，最近记录会保存在这里。"
                  : "可以换一个工具名称、工作场景或想得到的结果。"}
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

function SupportDialog({ mode, onClose, onOpenManual }) {
  const isFeedback = mode === "feedback";
  const [topic, setTopic] = useState(isFeedback ? "功能建议" : "工具使用");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);

  const saveDraft = () => {
    if (!message.trim()) return;
    window.localStorage.setItem("teacher-ai-support-draft", JSON.stringify({
      type: mode,
      topic,
      message: message.trim(),
      savedAt: new Date().toISOString(),
    }));
    setSaved(true);
  };

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="support-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="drawer-close" onClick={onClose} aria-label="关闭" autoFocus>
          <X size={22} />
        </button>
        {saved ? (
          <div className="support-success" aria-live="polite">
            <CheckCircle size={42} weight="fill" />
            <span className="eyebrow">已保存</span>
            <h2 id="support-title">{isFeedback ? "功能建议已保存为草稿" : "问题已保存为草稿"}</h2>
            <p>内容已保存在当前浏览器。正式客服渠道接入后，可以从这里继续提交。</p>
            <button className="primary-wide" onClick={onClose}>完成</button>
          </div>
        ) : (
          <>
            <span className="eyebrow">{isFeedback ? "功能建议" : "服务与帮助"}</span>
            <h2 id="support-title">{isFeedback ? "你还希望增加什么？" : "联系客服"}</h2>
            <p className="support-intro">
              {isFeedback
                ? "可以写下缺少的工具、操作问题或使用建议。"
                : "先选择问题类型，再把遇到的情况写清楚。"}
            </p>

            {!isFeedback && (
              <div className="support-topics" role="group" aria-label="问题类型">
                {["工具使用", "功能异常", "账号、积分与支付"].map((item) => (
                  <button
                    key={item}
                    className={topic === item ? "selected" : ""}
                    onClick={() => setTopic(item)}
                    aria-pressed={topic === item}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}

            <label className="support-message">
              <span>{isFeedback ? "建议内容" : "问题描述"}</span>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={isFeedback
                  ? "例如：希望增加按教材版本生成单元复习计划的工具"
                  : "例如：我搜索“试卷”后，不知道应该选择哪一个工具"}
              />
            </label>

            <button className="primary-wide" disabled={!message.trim()} onClick={saveDraft}>
              保存问题草稿<ArrowRight size={20} />
            </button>
            <p className="support-boundary">当前演示版只会保存到本地，不会向外发送消息。</p>
            {!isFeedback && (
              <button
                className="support-manual-link"
                onClick={() => {
                  onClose();
                  onOpenManual();
                }}
              >
                也可以先查看使用手册<BookOpen size={18} />
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function UtilityDialog({ type, preferences, onSavePreferences, onClose }) {
  const isPoints = type === "points";
  const [draftPreferences, setDraftPreferences] = useState(preferences);
  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="utility-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="utility-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="drawer-close" onClick={onClose} aria-label="关闭" autoFocus><X size={22} /></button>
        <span className="eyebrow">{isPoints ? "账户积分" : "个人设置"}</span>
        <h2 id="utility-title">{isPoints ? "1,288 可用积分" : "李老师的工作偏好"}</h2>
        {isPoints ? (
          <>
            <p>接入正式生成服务后，部分工具会使用积分。当前版本不会真实扣费。</p>
            <div className="utility-stats">
              <span><strong>1,288</strong><small>当前积分</small></span>
              <span><strong>0</strong><small>本月消耗</small></span>
            </div>
          </>
        ) : (
          <div className="settings-list">
            <label>
              <span>默认身份</span>
              <select
                value={draftPreferences.role}
                onChange={(event) => setDraftPreferences((current) => ({ ...current, role: event.target.value }))}
              >
                <option>学科教师</option><option>班主任</option><option>教培教师</option>
              </select>
            </label>
            <label>
              <span>默认学段</span>
              <select
                value={draftPreferences.stage}
                onChange={(event) => setDraftPreferences((current) => ({ ...current, stage: event.target.value }))}
              >
                <option>暂不设置</option><option>小学</option><option>初中</option><option>高中</option>
              </select>
            </label>
            <label>
              <span>默认学科</span>
              <select
                value={draftPreferences.subject}
                onChange={(event) => setDraftPreferences((current) => ({ ...current, subject: event.target.value }))}
              >
                <option>暂不设置</option><option>语文</option><option>数学</option><option>英语</option>
              </select>
            </label>
            <p>这些设置只保存在当前浏览器，也不会限制你搜索其他年级或学科。</p>
          </div>
        )}
        <button
          className="primary-wide"
          onClick={() => isPoints ? onClose() : onSavePreferences(draftPreferences)}
        >
          {isPoints ? "知道了" : "保存本地设置"}
        </button>
      </section>
    </div>
  );
}

function lessonPlanDocument(result) {
  return {
    title: result.title,
    summary: result.overview,
    sections: [
      {
        title: "教学目标",
        content: result.objectives.map((item) =>
          `- ${item.dimension}：${item.content}\n  达成证据：${item.evidence}`).join("\n"),
      },
      {
        title: "教学重点与难点",
        content: `重点：${result.keyPoints.key}\n难点：${result.keyPoints.difficult}\n突破策略：${result.keyPoints.strategies}`,
      },
      {
        title: "课前准备",
        content: `教师准备：${result.preparation.teacher}\n学生准备：${result.preparation.student}`,
      },
      {
        title: "教学过程",
        content: result.flow.map((item, index) =>
          `${index + 1}. ${item.phase}（${item.minutes}）\n教师活动：${item.teacherActions}\n学生活动：${item.studentActions}\n设计意图：${item.purpose}`).join("\n\n"),
      },
      { title: "评价设计", content: result.assessment.map((item) => `- ${item}`).join("\n") },
      {
        title: "分层作业",
        content: result.homework.map((item) =>
          `- ${item.level}：${item.task}\n  目的：${item.purpose}`).join("\n"),
      },
      { title: "板书设计", content: result.boardDesign },
      { title: "课后反思", content: result.reflectionPrompts.map((item) => `- ${item}`).join("\n") },
    ],
    qualityNotes: [],
  };
}

function LessonPlanWorkspace({ tool, onClose }) {
  const [form, setForm] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem("teacher-ai-lesson-plan-form")) || {
        topic: "",
        task: "",
        grade: "初中",
        subject: "数学",
        duration: "45 分钟",
        lessonType: "新授课",
        learningNeeds: "",
        materialText: "",
      };
    } catch {
      return {
        topic: "",
        task: "",
        grade: "初中",
        subject: "数学",
        duration: "45 分钟",
        lessonType: "新授课",
        learningNeeds: "",
        materialText: "",
      };
    }
  });
  const [status, setStatus] = useState("editing");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [progressStep, setProgressStep] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [materialMeta, setMaterialMeta] = useState({});
  const [savedDraft, setSavedDraft] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("teacher-ai-lesson-plan-result") || "null");
      return saved?.result ? saved : null;
    } catch {
      return null;
    }
  });
  const [actionMessage, setActionMessage] = useState("");
  const generationAbortRef = useRef(null);

  useEffect(() => {
    window.localStorage.setItem("teacher-ai-lesson-plan-form", JSON.stringify(form));
  }, [form]);

  useEffect(() => {
    if (status !== "generating") return undefined;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSeconds(elapsed);
      setProgressStep(Math.min(Math.floor(elapsed / 6), 3));
    }, 500);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => () => generationAbortRef.current?.abort(), []);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const generate = async () => {
    if (!form.topic.trim() || !form.task.trim()) return;
    const controller = new AbortController();
    generationAbortRef.current = controller;
    setStatus("generating");
    setProgressStep(0);
    setElapsedSeconds(0);
    setError("");
    setActionMessage("");
    try {
      const response = await fetch("/api/generations/lesson-plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ toolId: tool.id, ...form, materialMeta }),
        signal: controller.signal,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "教案生成失败");
      setResult(payload.result);
      const draft = {
        version: 1,
        result: payload.result,
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem("teacher-ai-lesson-plan-result", JSON.stringify(draft));
      setSavedDraft(draft);
      setStatus("result");
    } catch (generationError) {
      if (generationError.name !== "AbortError") {
        setError(generationError.message || "教案生成失败，请稍后再试");
        setStatus("editing");
      }
    } finally {
      if (generationAbortRef.current === controller) generationAbortRef.current = null;
    }
  };

  const cancelGeneration = () => {
    generationAbortRef.current?.abort();
    generationAbortRef.current = null;
    setStatus("editing");
    setProgressStep(0);
    setElapsedSeconds(0);
    setActionMessage("已取消，可以修改后重新生成");
  };

  const closeWorkspace = () => {
    generationAbortRef.current?.abort();
    onClose();
  };

  const restoreDraft = () => {
    if (!savedDraft?.result) return;
    setResult(savedDraft.result);
    setStatus("result");
    setActionMessage("已恢复上次保存的教案");
  };

  const updateResult = (key, value) => {
    setResult((current) => ({ ...current, [key]: value }));
  };

  const updateNested = (section, key, value) => {
    setResult((current) => ({
      ...current,
      [section]: { ...current[section], [key]: value },
    }));
  };

  const updateListItem = (section, index, key, value) => {
    setResult((current) => ({
      ...current,
      [section]: current[section].map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item),
    }));
  };

  const saveDraft = () => {
    const draft = {
      version: 1,
      result,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem("teacher-ai-lesson-plan-result", JSON.stringify(draft));
    setSavedDraft(draft);
    setActionMessage("教案草稿已保存到当前浏览器");
  };

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(resultToPlainText(lessonPlanDocument(result)));
      setActionMessage("教案全文已复制");
    } catch {
      setActionMessage("复制失败，请选择文字后复制");
    }
  };

  const exportWord = async () => {
    try {
      setActionMessage("正在制作可编辑的 Word 文件…");
      const filename = await downloadDocx(lessonPlanDocument(result), "完整教案");
      setActionMessage(`已下载 ${filename}`);
    } catch {
      setActionMessage("Word 下载失败，请稍后重试或先下载纯文本");
    }
  };

  const exportText = () => {
    try {
      const filename = downloadText(lessonPlanDocument(result), "完整教案");
      setActionMessage(`已下载 ${filename}`);
    } catch {
      setActionMessage("文本下载失败，请稍后重试");
    }
  };

  const progressCopy = [
    "正在理解教学目标和课堂任务",
    "正在组织教学环节与时间分配",
    "正在补充评价方式和分层作业",
    "正在检查目标、活动与评价是否一致",
  ];

  if (status === "result" && result) {
    return (
      <div className="workspace-overlay lesson-result-overlay" role="dialog" aria-modal="true" aria-labelledby="lesson-result-title">
        <header>
          <button onClick={closeWorkspace}><ArrowLeft size={20} />返回工作站</button>
          <span>教师AI工作站 · 专业成果</span>
        </header>
        <main className="lesson-result-page">
          <div className="lesson-result-toolbar">
            <div>
              <span className="eyebrow">可继续修改</span>
              <h1 id="lesson-result-title">完整教案已生成</h1>
              <p>所有内容都可以直接编辑，修改后再保存或下载。</p>
            </div>
            <div>
              <button onClick={() => setStatus("editing")}><PencilSimple size={18} />修改生成条件</button>
              <button onClick={saveDraft}><FloppyDisk size={18} />保存草稿</button>
              <button onClick={copyResult}><Copy size={18} />复制全文</button>
              <button onClick={exportText}><TextT size={18} />下载纯文本</button>
              <button className="result-primary-action" onClick={exportWord}>
                <DownloadSimple size={19} />下载 Word（.docx）
              </button>
            </div>
          </div>

          {actionMessage && <div className="result-action-message" role="status">{actionMessage}</div>}

          <section className="lesson-result-sheet">
            <label className="lesson-title-editor">
              <span>教案标题</span>
              <input value={result.title} onChange={(event) => updateResult("title", event.target.value)} />
            </label>

            <article>
              <span className="result-section-index">01</span>
              <div>
                <h2>设计思路</h2>
                <textarea value={result.overview} onChange={(event) => updateResult("overview", event.target.value)} />
              </div>
            </article>

            <article>
              <span className="result-section-index">02</span>
              <div>
                <h2>教学目标</h2>
                <div className="objective-editor-grid">
                  {result.objectives.map((objective, index) => (
                    <section key={`${objective.dimension}-${index}`}>
                      <input
                        value={objective.dimension}
                        aria-label={`目标 ${index + 1} 维度`}
                        onChange={(event) => updateListItem("objectives", index, "dimension", event.target.value)}
                      />
                      <textarea
                        value={objective.content}
                        aria-label={`目标 ${index + 1} 内容`}
                        onChange={(event) => updateListItem("objectives", index, "content", event.target.value)}
                      />
                      <label>
                        达成证据
                        <textarea
                          value={objective.evidence}
                          onChange={(event) => updateListItem("objectives", index, "evidence", event.target.value)}
                        />
                      </label>
                    </section>
                  ))}
                </div>
              </div>
            </article>

            <article>
              <span className="result-section-index">03</span>
              <div>
                <h2>教学重点与难点</h2>
                <div className="lesson-pair-grid">
                  <label>教学重点<textarea value={result.keyPoints.key} onChange={(event) => updateNested("keyPoints", "key", event.target.value)} /></label>
                  <label>教学难点<textarea value={result.keyPoints.difficult} onChange={(event) => updateNested("keyPoints", "difficult", event.target.value)} /></label>
                </div>
                <label>突破策略<textarea value={result.keyPoints.strategies} onChange={(event) => updateNested("keyPoints", "strategies", event.target.value)} /></label>
              </div>
            </article>

            <article>
              <span className="result-section-index">04</span>
              <div>
                <h2>教学准备</h2>
                <div className="lesson-pair-grid">
                  <label>教师准备<textarea value={result.preparation.teacher} onChange={(event) => updateNested("preparation", "teacher", event.target.value)} /></label>
                  <label>学生准备<textarea value={result.preparation.student} onChange={(event) => updateNested("preparation", "student", event.target.value)} /></label>
                </div>
              </div>
            </article>

            <article>
              <span className="result-section-index">05</span>
              <div>
                <h2>教学过程</h2>
                <div className="lesson-flow-editor">
                  {result.flow.map((phase, index) => (
                    <section key={`${phase.phase}-${index}`}>
                      <div>
                        <input value={phase.phase} aria-label={`环节 ${index + 1} 名称`} onChange={(event) => updateListItem("flow", index, "phase", event.target.value)} />
                        <input value={phase.minutes} aria-label={`环节 ${index + 1} 时间`} onChange={(event) => updateListItem("flow", index, "minutes", event.target.value)} />
                      </div>
                      <label>教师活动<textarea value={phase.teacherActions} onChange={(event) => updateListItem("flow", index, "teacherActions", event.target.value)} /></label>
                      <label>学生活动<textarea value={phase.studentActions} onChange={(event) => updateListItem("flow", index, "studentActions", event.target.value)} /></label>
                      <label>设计意图<textarea value={phase.purpose} onChange={(event) => updateListItem("flow", index, "purpose", event.target.value)} /></label>
                    </section>
                  ))}
                </div>
              </div>
            </article>

            <article>
              <span className="result-section-index">06</span>
              <div>
                <h2>评价设计</h2>
                <textarea
                  value={result.assessment.join("\n")}
                  onChange={(event) => updateResult("assessment", event.target.value.split("\n"))}
                />
              </div>
            </article>

            <article>
              <span className="result-section-index">07</span>
              <div>
                <h2>分层作业</h2>
                <div className="homework-editor-grid">
                  {result.homework.map((homework, index) => (
                    <section key={`${homework.level}-${index}`}>
                      <input value={homework.level} aria-label={`作业 ${index + 1} 层次`} onChange={(event) => updateListItem("homework", index, "level", event.target.value)} />
                      <textarea value={homework.task} aria-label={`作业 ${index + 1} 内容`} onChange={(event) => updateListItem("homework", index, "task", event.target.value)} />
                      <textarea value={homework.purpose} aria-label={`作业 ${index + 1} 目的`} onChange={(event) => updateListItem("homework", index, "purpose", event.target.value)} />
                    </section>
                  ))}
                </div>
              </div>
            </article>

            <article>
              <span className="result-section-index">08</span>
              <div>
                <h2>板书设计与课后反思</h2>
                <label>板书设计<textarea value={result.boardDesign} onChange={(event) => updateResult("boardDesign", event.target.value)} /></label>
                <label>反思问题<textarea value={result.reflectionPrompts.join("\n")} onChange={(event) => updateResult("reflectionPrompts", event.target.value.split("\n"))} /></label>
              </div>
            </article>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="workspace-overlay" role="dialog" aria-modal="true" aria-labelledby="workspace-title">
      <header>
        <button onClick={closeWorkspace}><ArrowLeft size={20} />返回工作站</button>
        <span>教师AI工作站 · 完整教案生成</span>
      </header>
      <main className="tool-workspace lesson-plan-workspace">
        <section className="workspace-intro">
          <div className="drawer-icon"><ToolIcon tool={tool} size={32} /></div>
          <span className="eyebrow">{tool.category}</span>
          <h1 id="workspace-title">{tool.title}</h1>
          <p>先提供课题和这节课想解决的问题。年级、学科和材料可以按实际情况补充。</p>
          <ol className="generation-steps">
            <li className="active"><span>1</span>填写教学任务</li>
            <li className={status === "generating" ? "active" : ""}><span>2</span>整理完整教案</li>
            <li><span>3</span>修改并下载</li>
          </ol>
        </section>

        {status === "generating" ? (
          <section className="lesson-generating" aria-live="polite">
            <SpinnerGap size={48} />
            <span className="eyebrow">正在为你整理教案 · {elapsedSeconds} 秒</span>
            <h2>{progressCopy[progressStep]}</h2>
            <p>完整教案需要逐项组织目标、流程、评价和作业，你可以随时取消后修改条件。</p>
            <ol className="generation-stage-list compact">
              {progressCopy.map((stage, index) => (
                <li key={stage} className={index < progressStep ? "done" : index === progressStep ? "active" : ""}>
                  <span>{index < progressStep ? "✓" : index + 1}</span><strong>{stage}</strong>
                </li>
              ))}
            </ol>
            <button type="button" className="generation-cancel" onClick={cancelGeneration}>
              <StopCircle size={19} />取消生成并返回修改
            </button>
          </section>
        ) : (
          <section className="workspace-form lesson-plan-form">
            <span className="eyebrow">第一步 · 说明这节课</span>
            <h2>先把最重要的信息告诉我们</h2>

            {savedDraft?.result && (
              <aside className="saved-result-banner">
                <div><strong>发现上次保存的教案</strong><span>可以继续编辑或重新下载。</span></div>
                <button type="button" onClick={restoreDraft}>恢复教案</button>
              </aside>
            )}

            <div className="lesson-form-grid">
              <label className="wide">
                <span>课题名称 <b>必填</b></span>
                <input
                  value={form.topic}
                  onChange={(event) => updateForm("topic", event.target.value)}
                  placeholder="例如：一次函数的图像"
                  autoFocus
                />
              </label>
              <label>
                <span>年级</span>
                <select value={form.grade} onChange={(event) => updateForm("grade", event.target.value)}>
                  <option>小学</option><option>初中</option><option>高中</option><option>中职</option><option>暂不确定</option>
                </select>
              </label>
              <label>
                <span>学科</span>
                <select value={form.subject} onChange={(event) => updateForm("subject", event.target.value)}>
                  <option>语文</option><option>数学</option><option>英语</option><option>物理</option><option>化学</option><option>生物</option><option>政史地</option><option>其他</option>
                </select>
              </label>
              <label>
                <span>课时长度</span>
                <select value={form.duration} onChange={(event) => updateForm("duration", event.target.value)}>
                  <option>40 分钟</option><option>45 分钟</option><option>50 分钟</option><option>90 分钟</option>
                </select>
              </label>
              <label>
                <span>课型</span>
                <select value={form.lessonType} onChange={(event) => updateForm("lessonType", event.target.value)}>
                  <option>新授课</option><option>复习课</option><option>讲评课</option><option>实验课</option><option>探究课</option>
                </select>
              </label>
              <label className="wide">
                <span>这节课具体想完成什么 <b>必填</b></span>
                <textarea
                  value={form.task}
                  onChange={(event) => updateForm("task", event.target.value)}
                  placeholder="例如：让学生通过描点观察一次函数图像，理解斜率变化与图像方向的关系"
                />
              </label>
              <label className="wide">
                <span>学情或特殊要求 <em>选填</em></span>
                <textarea
                  value={form.learningNeeds}
                  onChange={(event) => updateForm("learningNeeds", event.target.value)}
                  placeholder="例如：学生会列函数表达式，但数形结合意识较弱；希望增加小组探究"
                />
              </label>
              <div className="wide lesson-material-field">
                <label htmlFor="lesson-material-text">已有文字材料 <em>选填</em></label>
                <textarea
                  id="lesson-material-text"
                  value={form.materialText}
                  onChange={(event) => updateForm("materialText", event.target.value)}
                  placeholder="可以粘贴教材要点、现有教案、课标要求或课堂素材；没有也可以生成"
                />
                <MaterialImport
                  value={form.materialText}
                  onChange={(value) => updateForm("materialText", value)}
                  onImported={(meta) => setMaterialMeta({ materialText: meta })}
                />
              </div>
            </div>

            {error && <div className="generation-error" role="alert">{error}</div>}
            <button
              className="primary-wide"
              disabled={!form.topic.trim() || !form.task.trim()}
              onClick={generate}
            >
              生成完整教案<ArrowRight size={20} />
            </button>
            <p className="generation-privacy">内容会发送至生成服务完成本次任务。导入材料后请先检查文字，并隐藏真实姓名、联系方式等个人信息。</p>
          </section>
        )}
      </main>
    </div>
  );
}

function GenericToolWorkspace({ tool, onClose }) {
  const [description, setDescription] = useState("");
  const [context, setContext] = useState([]);
  const [status, setStatus] = useState("editing");

  const toggleContext = (label) => {
    setContext((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  const confirmTask = () => {
    if (!description.trim()) return;
    setStatus("confirmed");
  };

  return (
    <div className="workspace-overlay" role="dialog" aria-modal="true" aria-labelledby="workspace-title">
      <header>
        <button onClick={onClose}><ArrowLeft size={20} />返回工作站</button>
        <span>教师AI工作站 · 任务准备</span>
      </header>
      <main className="tool-workspace">
        <section className="workspace-intro">
          <div className="drawer-icon"><ToolIcon tool={tool} size={32} /></div>
          <span className="eyebrow">{tool.category}</span>
          <h1 id="workspace-title">{tool.title}</h1>
          <p>{tool.userNeed}</p>
        </section>

        {status === "editing" ? (
          <section className="workspace-form">
            <span className="eyebrow">第一步 · 描述任务</span>
            <h2>这次你具体想完成什么？</h2>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={`例如：${tool.aliases?.[0] || tool.userNeed}`}
              autoFocus
            />
            <div className="workspace-context">
              <span>以下信息可选，不填写也能继续</span>
              <div>
                {["小学", "初中", "高中", "语文", "数学", "英语", "我有现成材料"].map((label) => (
                  <button
                    key={label}
                    className={context.includes(label) ? "selected" : ""}
                    onClick={() => toggleContext(label)}
                    aria-pressed={context.includes(label)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <button className="primary-wide" disabled={!description.trim()} onClick={confirmTask}>
              确认需求并继续<ArrowRight size={20} />
            </button>
          </section>
        ) : (
          <section className="workspace-success" aria-live="polite">
            <CheckCircle size={42} weight="fill" />
            <span className="eyebrow">需求已确认</span>
            <h2>已经准备好生成{tool.output}</h2>
            <p>{description}</p>
            {context.length > 0 && <div>{context.map((item) => <span key={item}>{item}</span>)}</div>}
            <p className="workspace-boundary">需求已保存在当前浏览器。接入生成服务后，可从这里继续生成。</p>
            <button className="primary-wide" onClick={() => setStatus("editing")}>返回修改需求</button>
          </section>
        )}
      </main>
    </div>
  );
}

function ToolWorkspace({ tool, onClose }) {
  return tool.id === "P06"
    ? <LessonPlanWorkspace tool={tool} onClose={onClose} />
    : <GenericGenerationWorkspace tool={tool} onClose={onClose} />;
}

function ToolDrawer({ tool, isFavorite, onToggleFavorite, onStart, onClose }) {
  if (!tool) return null;
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="tool-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tool-drawer-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="drawer-close" onClick={onClose} aria-label="关闭" autoFocus><X size={22} /></button>
        <div className="drawer-icon"><ToolIcon tool={tool} size={34} /></div>
        <span className="eyebrow">{tool.category}</span>
        <h2 id="tool-drawer-title">{tool.title}</h2>
        <p className="drawer-intro">{tool.userNeed}</p>
        <div className="drawer-info">
          <span>你将得到</span>
          <strong>{tool.output}</strong>
        </div>
        <div className="drawer-info">
          <span>可以补充</span>
          <strong>
            {tool.id === "P06"
              ? "课题和教学需求必填；年级、学科、学情和已有文字材料可以按需补充"
              : "直接描述需求即可开始；教材、试卷或成绩表可以之后再提供"}
          </strong>
        </div>
        <ol className="drawer-workflow" aria-label="工具使用流程">
          <li><span>1</span>补充任务信息</li>
          <li><span>2</span>生成专业初稿</li>
          <li><span>3</span>编辑并人工核对</li>
          <li><span>4</span>下载可编辑成果</li>
        </ol>
        <button className="drawer-favorite" onClick={() => onToggleFavorite(tool)} aria-pressed={isFavorite}>
          <BookmarkSimple size={19} weight={isFavorite ? "fill" : "regular"} />
          {isFavorite ? "已收藏" : "收藏这个工具"}
        </button>
        <button className="primary-wide" onClick={() => onStart(tool)}>
          {tool.id === "P06" ? "开始生成完整教案" : "开始生成专业成果"}<ArrowRight size={21} />
        </button>
        <p className="drawer-note">
          该工具已经接入专业生成服务，可按模板生成、修改并下载成果。
        </p>
      </aside>
    </div>
  );
}

export function App() {
  const [tools, setTools] = useState([]);
  const [query, setQuery] = useState("");
  const [searchedQuery, setSearchedQuery] = useState("");
  const [result, setResult] = useState(null);
  const [page, setPage] = useState("home");
  const [catalogPageConfig, setCatalogPageConfig] = useState(null);
  const [selectedTool, setSelectedTool] = useState(null);
  const [catalogPanel, setCatalogPanel] = useState(null);
  const [utilityDialog, setUtilityDialog] = useState(null);
  const [supportDialog, setSupportDialog] = useState(null);
  const [workspaceTool, setWorkspaceTool] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem("teacher-ai-favorites") || "[]");
    } catch {
      return [];
    }
  });
  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem("teacher-ai-history") || "[]");
    } catch {
      return [];
    }
  });
  const [preferences, setPreferences] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem("teacher-ai-preferences")) || {
        role: "学科教师",
        stage: "暂不设置",
        subject: "暂不设置",
      };
    } catch {
      return { role: "学科教师", stage: "暂不设置", subject: "暂不设置" };
    }
  });
  const [toast, setToast] = useState("");
  const overlayWasOpenRef = useRef(false);
  const previousFocusRef = useRef(null);
  const hasOverlay = Boolean(selectedTool || catalogPanel || utilityDialog || supportDialog || workspaceTool);

  useEffect(() => {
    fetch("/data/tool-search-index-v1.json")
      .then((response) => response.json())
      .then((payload) => setTools(payload.tools))
      .catch(() => setTools([]));
  }, []);

  useEffect(() => {
    window.localStorage.setItem("teacher-ai-favorites", JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    window.localStorage.setItem("teacher-ai-history", JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    window.localStorage.setItem("teacher-ai-preferences", JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!hasOverlay) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      if (workspaceTool) setWorkspaceTool(null);
      else if (selectedTool) setSelectedTool(null);
      else if (catalogPanel) setCatalogPanel(null);
      else if (utilityDialog) setUtilityDialog(null);
      else if (supportDialog) setSupportDialog(null);
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [catalogPanel, selectedTool, supportDialog, utilityDialog, workspaceTool]);

  useEffect(() => {
    if (!hasOverlay && overlayWasOpenRef.current) {
      const previousFocus = previousFocusRef.current;
      window.requestAnimationFrame(() => {
        if (previousFocus instanceof HTMLElement && document.contains(previousFocus)) {
          previousFocus.focus();
        }
      });
    }

    overlayWasOpenRef.current = hasOverlay;
  }, [hasOverlay]);

  const runSearch = (override, searchContext = {}) => {
    const actualQuery = typeof override === "string" ? override : query;
    if (!actualQuery.trim() || !tools.length) return;
    setQuery(actualQuery);
    setSearchedQuery(actualQuery);
    setResult(searchTools(actualQuery, tools, searchContext));
    setPage("results");
    setToast("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const rememberOverlayOrigin = () => {
    if (hasOverlay) return;
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) {
      previousFocusRef.current = activeElement;
    }
  };

  const openCatalogPanel = (panel) => {
    rememberOverlayOrigin();
    setCatalogPanel(panel);
  };

  const openUtilityDialog = (type) => {
    rememberOverlayOrigin();
    setUtilityDialog(type);
  };

  const openSupport = (mode) => {
    rememberOverlayOrigin();
    setSupportDialog(mode);
  };

  const openCatalog = (panel) => {
    setToast("");
    setCatalogPageConfig(panel);
    setPage("catalog");
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openManual = () => {
    setToast("");
    setCatalogPanel(null);
    setSelectedTool(null);
    setUtilityDialog(null);
    setSupportDialog(null);
    setPage("manual");
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const returnFromCatalog = () => {
    if (catalogPageConfig?.returnPage !== "manual") {
      setPage("home");
      return;
    }

    const returnSection = catalogPageConfig.returnSection || "manual-catalog";
    setPage("manual");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.history.replaceState(null, "", `#${returnSection}`);
        document.getElementById(returnSection)?.scrollIntoView({ block: "start" });
      });
    });
  };

  const openTool = (tool) => {
    rememberOverlayOrigin();
    setCatalogPanel(null);
    setSelectedTool(tool);
  };

  const toggleFavorite = (tool) => {
    setFavoriteIds((current) => {
      const isFavorite = current.includes(tool.id);
      setToast(isFavorite ? `已取消收藏“${tool.title}”` : `已收藏“${tool.title}”`);
      return isFavorite ? current.filter((id) => id !== tool.id) : [...current, tool.id];
    });
  };

  const startTool = (tool) => {
    setHistory((current) => [
      { id: tool.id, at: new Date().toISOString() },
      ...current.filter((record) => record.id !== tool.id),
    ].slice(0, 20));
    setSelectedTool(null);
    setToast("");
    setWorkspaceTool(tool);
  };

  const goHome = () => {
    setPage("home");
    setResult(null);
    setCatalogPageConfig(null);
    setCatalogPanel(null);
    setSelectedTool(null);
    setUtilityDialog(null);
    setSupportDialog(null);
  };

  return (
    <div className="app-shell">
      <div className="page-layer" inert={hasOverlay || undefined} aria-hidden={hasOverlay || undefined}>
        <a className="skip-link" href="#main-content">跳到主要内容</a>
        <Header
          role={preferences.role}
          onHome={goHome}
          onFavorites={() => openCatalogPanel({
            mode: "favorites",
            title: "我的收藏",
            subtitle: favoriteIds.length ? `已收藏 ${favoriteIds.length} 个常用工具` : "把常用工具放在这里，下次可以直接进入",
          })}
          onHistory={() => openCatalogPanel({
            mode: "history",
            title: "使用记录",
            subtitle: history.length ? `最近使用过 ${history.length} 个工具` : "开始使用工具后会自动记录在这里",
          })}
          onManual={openManual}
          onPoints={() => openUtilityDialog("points")}
          onSettings={() => openUtilityDialog("settings")}
        />
        {page === "home" ? (
          <HomePage
            tools={tools}
            query={query}
            setQuery={setQuery}
            onSearch={runSearch}
            onOpenTool={openTool}
            onOpenCatalog={openCatalog}
            onOpenManual={openManual}
            onOpenSupport={openSupport}
          />
        ) : page === "results" ? (
          <ResultPage
            tools={tools}
            query={query}
            searchedQuery={searchedQuery}
            setQuery={setQuery}
            result={result}
            onSearch={runSearch}
            onBack={() => setPage("home")}
            onOpenTool={openTool}
          />
        ) : page === "catalog" ? (
          <CatalogPage
            tools={tools}
            config={catalogPageConfig}
            onBack={returnFromCatalog}
            backLabel={catalogPageConfig?.returnPage === "manual" ? "返回使用手册" : "返回首页"}
            onOpenTool={openTool}
          />
        ) : (
          <ManualPage
            onHome={goHome}
            onOpenCatalog={openCatalog}
            onTrySearch={runSearch}
            onOpenSupport={openSupport}
          />
        )}
      </div>
      {catalogPanel && (
        <CatalogDrawer
          panel={catalogPanel}
          tools={tools}
          favoriteIds={favoriteIds}
          history={history}
          onClose={() => setCatalogPanel(null)}
          onOpenTool={openTool}
          onToggleFavorite={toggleFavorite}
        />
      )}
      <ToolDrawer
        tool={selectedTool}
        isFavorite={selectedTool ? favoriteIds.includes(selectedTool.id) : false}
        onToggleFavorite={toggleFavorite}
        onStart={startTool}
        onClose={() => setSelectedTool(null)}
      />
      {utilityDialog && (
        <UtilityDialog
          type={utilityDialog}
          preferences={preferences}
          onSavePreferences={(nextPreferences) => {
            setPreferences(nextPreferences);
            setUtilityDialog(null);
            setToast("本地偏好已保存");
          }}
          onClose={() => setUtilityDialog(null)}
        />
      )}
      {supportDialog && (
        <SupportDialog
          mode={supportDialog}
          onClose={() => setSupportDialog(null)}
          onOpenManual={openManual}
        />
      )}
      {workspaceTool && <ToolWorkspace tool={workspaceTool} onClose={() => setWorkspaceTool(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
