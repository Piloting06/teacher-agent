import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  Copy,
  DownloadSimple,
  FloppyDisk,
  Lightbulb,
  PencilSimple,
  ShieldCheck,
  SpinnerGap,
  StopCircle,
  TextT,
  Trash,
} from "@phosphor-icons/react";
import { downloadDocx, downloadText, resultToPlainText } from "./exportDocuments.js";
import { MaterialImport } from "./MaterialImport.jsx";
import { StructuredContent } from "./StructuredContent.jsx";

const CORE_SECTION_OVERRIDES = {
  C01: "layeredQuestionChain",
};
const META_SECTION_PATTERN = /概况|总览|说明|定位|背景|依据|原则|现状|摘要|目标回顾|教学目标/;

function emptyInputs(template) {
  return Object.fromEntries(template.inputFields.map((field) => [field.key, ""]));
}

function readSavedInputs(template) {
  try {
    return {
      ...emptyInputs(template),
      ...JSON.parse(window.localStorage.getItem(`teacher-ai-tool-inputs-${template.id}`) || "{}"),
    };
  } catch {
    return emptyInputs(template);
  }
}

function readSavedResult(template) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(`teacher-ai-tool-result-${template.id}`) || "null");
    const result = saved?.result || saved?.payload?.result || null;
    if (!result?.sections?.length) return null;
    return {
      result,
      savedAt: saved.savedAt || null,
    };
  } catch {
    return null;
  }
}

function findCoreSectionKey(template, sections = []) {
  const override = CORE_SECTION_OVERRIDES[template.id];
  if (override && sections.some((section) => section.key === override)) return override;
  const nonMeta = sections.find((section) => !META_SECTION_PATTERN.test(section.title));
  return nonMeta?.key || sections[0]?.key || "";
}

function prioritizeResult(template, result) {
  if (!result?.sections?.length) return result;
  const coreKey = findCoreSectionKey(template, result.sections);
  return {
    ...result,
    sections: [
      ...result.sections.filter((section) => section.key === coreKey),
      ...result.sections.filter((section) => section.key !== coreKey),
    ],
    coreSectionKey: coreKey,
  };
}

function isMaterialField(field) {
  return field.type === "long_text"
    && (field.key.toLowerCase().includes("material")
      || /材料|试卷|教材|课件|成绩|记录|数据|文本|原文|名单/.test(`${field.label}${field.help}`));
}

function FieldControl({ field, id, value, onChange, onImported }) {
  if (field.type === "select") {
    return (
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">暂不填写</option>
        {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  }
  if (field.type === "long_text") {
    return (
      <>
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
        />
        {isMaterialField(field) && (
          <MaterialImport value={value} onChange={onChange} onImported={onImported} />
        )}
      </>
    );
  }
  return (
    <input
      id={id}
      type={field.type === "number" ? "number" : "text"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={field.placeholder}
    />
  );
}

function generationStages(tool, hasMaterial) {
  const title = `${tool.title}${tool.category}`;
  if (/成绩|课时|核对|统计|费用|分析|试卷|批改|诊断/.test(title)) {
    return [
      hasMaterial ? "整理材料与原始记录" : "梳理任务中的原始信息",
      "逐项核对证据与数字",
      "生成核心结论和明细",
      "检查计算、遗漏与使用边界",
    ];
  }
  if (/家长|沟通|谈话|心理|成长|班会/.test(title)) {
    return [
      "确认沟通对象与目标",
      "组织可直接使用的表达",
      "预判不同回应与后续动作",
      "检查语气、隐私与风险",
    ];
  }
  return [
    hasMaterial ? "读取材料并锁定核心任务" : "理解你最想解决的问题",
    "搭建核心成果的结构",
    "补充可直接使用的内容",
    "核对完整性和专业边界",
  ];
}

function savedTimeLabel(value) {
  if (!value) return "上次保存的成果";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return "上次保存的成果";
  }
}

export function GenericGenerationWorkspace({ tool, onClose }) {
  const [template, setTemplate] = useState(null);
  const [templateError, setTemplateError] = useState("");
  const [inputs, setInputs] = useState({});
  const [materialMeta, setMaterialMeta] = useState({});
  const [status, setStatus] = useState("editing");
  const [result, setResult] = useState(null);
  const [savedDraft, setSavedDraft] = useState(null);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [progressStep, setProgressStep] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [editingSections, setEditingSections] = useState({});
  const abortRef = useRef(null);

  const missingFields = useMemo(() => template
    ? template.inputFields.filter((field) => field.required && !String(inputs[field.key] || "").trim())
    : [], [inputs, template]);
  const stages = useMemo(
    () => generationStages(tool, Object.keys(materialMeta).length > 0),
    [materialMeta, tool],
  );

  useEffect(() => {
    let active = true;
    fetch(`/data/tool-templates/${tool.id}.json`)
      .then((response) => {
        if (!response.ok) throw new Error("模板加载失败");
        return response.json();
      })
      .then((payload) => {
        if (!active) return;
        setTemplate(payload);
        setInputs(readSavedInputs(payload));
        setSavedDraft(readSavedResult(payload));
      })
      .catch(() => {
        if (active) setTemplateError("该工具模板加载失败，请刷新后重试。");
      });
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, [tool.id]);

  useEffect(() => {
    if (status !== "generating") return undefined;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSeconds(elapsed);
      setProgressStep(Math.min(Math.floor(elapsed / 6), stages.length - 1));
    }, 500);
    return () => window.clearInterval(timer);
  }, [stages.length, status]);

  if (!template) {
    return (
      <div className="workspace-overlay" role="dialog" aria-modal="true">
        <header><button onClick={onClose}><ArrowLeft size={20} />返回工作站</button></header>
        <main className="tool-workspace">
          {templateError
            ? <div className="generation-error">{templateError}</div>
            : <div className="generic-template-loading"><SpinnerGap size={34} />正在加载专业模板…</div>}
        </main>
      </div>
    );
  }

  const updateInput = (key, value) => {
    setInputs((current) => {
      const next = { ...current, [key]: value };
      window.localStorage.setItem(`teacher-ai-tool-inputs-${tool.id}`, JSON.stringify(next));
      return next;
    });
  };

  const fillExample = () => {
    const next = { ...emptyInputs(template), ...template.exampleInput };
    setInputs(next);
    setMaterialMeta({});
    window.localStorage.setItem(`teacher-ai-tool-inputs-${tool.id}`, JSON.stringify(next));
  };

  const cancelGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("editing");
    setProgressStep(0);
    setElapsedSeconds(0);
    setActionMessage("已取消，本次内容没有提交完成");
  };

  const closeWorkspace = () => {
    abortRef.current?.abort();
    onClose();
  };

  const generate = async () => {
    if (missingFields.length) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("generating");
    setProgressStep(0);
    setElapsedSeconds(0);
    setError("");
    setActionMessage("");
    try {
      const response = await fetch("/api/generations/tool", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ toolId: tool.id, inputs, materialMeta }),
        signal: controller.signal,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "生成失败");
      const nextResult = prioritizeResult(template, payload.result);
      setResult(nextResult);
      const draft = {
        version: 1,
        result: nextResult,
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(`teacher-ai-tool-result-${tool.id}`, JSON.stringify(draft));
      setSavedDraft(draft);
      setStatus("result");
    } catch (generationError) {
      if (generationError.name !== "AbortError") {
        setError(generationError.message || "生成失败，请稍后重试");
        setStatus("editing");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const restoreDraft = () => {
    if (!savedDraft?.result) return;
    setResult(prioritizeResult(template, savedDraft.result));
    setStatus("result");
    setActionMessage(`已恢复${savedTimeLabel(savedDraft.savedAt)}`);
  };

  const removeDraft = () => {
    window.localStorage.removeItem(`teacher-ai-tool-result-${tool.id}`);
    setSavedDraft(null);
    setActionMessage("已删除上次保存的成果");
  };

  const saveDraft = () => {
    const draft = {
      version: 1,
      result,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`teacher-ai-tool-result-${tool.id}`, JSON.stringify(draft));
    setSavedDraft(draft);
    setActionMessage("成果草稿已保存到当前浏览器");
  };

  const documentPayload = () => ({
    title: result.title,
    summary: result.summary,
    sections: result.sections,
    qualityNotes: result.qualityNotes,
  });

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(resultToPlainText(documentPayload()));
      setActionMessage("成果全文已复制");
    } catch {
      setActionMessage("复制失败，请选择文字后复制");
    }
  };

  const exportWord = async () => {
    try {
      setActionMessage("正在制作可编辑的 Word 文件…");
      const filename = await downloadDocx(documentPayload(), template.resultName);
      setActionMessage(`已下载 ${filename}`);
    } catch {
      setActionMessage("Word 下载失败，请稍后重试或先下载纯文本");
    }
  };

  const exportText = () => {
    try {
      const filename = downloadText(documentPayload(), template.resultName);
      setActionMessage(`已下载 ${filename}`);
    } catch {
      setActionMessage("文本下载失败，请稍后重试");
    }
  };

  const updateSection = (index, changes) => {
    setResult((current) => ({
      ...current,
      sections: current.sections.map((section, sectionIndex) =>
        sectionIndex === index ? { ...section, ...changes } : section),
    }));
  };

  const removeQualityNote = (index) => {
    setResult((current) => ({
      ...current,
      qualityNotes: current.qualityNotes.filter((_, noteIndex) => noteIndex !== index),
    }));
  };

  if (status === "result" && result) {
    return (
      <div className="workspace-overlay lesson-result-overlay" role="dialog" aria-modal="true" aria-labelledby="generic-result-title">
        <header>
          <button onClick={closeWorkspace}><ArrowLeft size={20} />返回工作站</button>
          <span>教师AI工作站 · 专业成果</span>
        </header>
        <main className="lesson-result-page">
          <div className="lesson-result-toolbar">
            <div>
              <span className="eyebrow">已生成，可继续修改</span>
              <h1 id="generic-result-title">{template.resultName}</h1>
              <p>先检查核心成果；需要调整时，可以直接编辑任何章节。</p>
            </div>
            <div>
              <button onClick={() => setStatus("editing")}><PencilSimple size={18} />修改条件</button>
              <button onClick={saveDraft}><FloppyDisk size={18} />保存草稿</button>
              <button onClick={copyResult}><Copy size={18} />复制全文</button>
              <button onClick={exportText}><TextT size={18} />下载纯文本</button>
              <button className="result-primary-action" onClick={exportWord}>
                <DownloadSimple size={19} />下载 Word（.docx）
              </button>
            </div>
          </div>

          {actionMessage && <div className="result-action-message" role="status">{actionMessage}</div>}
          {result.reviewRequired && (
            <div className="result-review-required">
              <ShieldCheck size={24} />
              <div>
                <strong>这是一份需要教师确认的专业初稿</strong>
                <span>
                  {result.reviewScope === "source_grounding"
                    ? "部分结论可能超出当前材料可直接证明的范围，请先看下方复核提示，再对照完整原文修改。"
                    : "涉及题目、答案、成绩、课时或费用时，请对照原文件检查题号、选项、算式和合计，再下载使用。"}
                </span>
              </div>
            </div>
          )}

          <section className="lesson-result-sheet generic-result-sheet">
            <label className="lesson-title-editor">
              <span>成果标题</span>
              <input
                value={result.title}
                onChange={(event) => setResult((current) => ({ ...current, title: event.target.value }))}
              />
            </label>

            {result.sections.map((section, index) => {
              const isCore = section.key === result.coreSectionKey || index === 0;
              const editing = Boolean(editingSections[section.key]);
              return (
                <article key={section.key} className={isCore ? "core-result-section" : ""}>
                  <span className="result-section-index">{isCore ? "核心" : String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="result-section-heading">
                      {editing
                        ? <input value={section.title} onChange={(event) => updateSection(index, { title: event.target.value })} />
                        : <h2>{section.title}</h2>}
                      <button
                        type="button"
                        onClick={() => setEditingSections((current) => ({
                          ...current,
                          [section.key]: !current[section.key],
                        }))}
                      >
                        {editing ? <><Check size={17} />完成编辑</> : <><PencilSimple size={17} />编辑本段</>}
                      </button>
                    </div>
                    {editing
                      ? <>
                        <p className="generic-format-hint">建议格式：{section.formatHint}</p>
                        <textarea value={section.content} onChange={(event) => updateSection(index, { content: event.target.value })} />
                      </>
                      : <StructuredContent content={section.content} />}
                  </div>
                </article>
              );
            })}

            {result.summary && (
              <details className="result-usage-details">
                <summary>查看使用说明</summary>
                <textarea
                  value={result.summary}
                  onChange={(event) => setResult((current) => ({ ...current, summary: event.target.value }))}
                />
              </details>
            )}

            {result.qualityNotes.length > 0 && (
              <article>
                <span className="result-section-index">复核</span>
                <div>
                  <h2>使用前请确认</h2>
                  <ul className="generic-quality-notes">
                    {result.qualityNotes.map((note, index) => (
                      <li key={`${note}-${index}`}>
                        <span>{note}</span>
                        <button type="button" onClick={() => removeQualityNote(index)} aria-label={`删除提示：${note}`}>
                          <Trash size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="workspace-overlay" role="dialog" aria-modal="true" aria-labelledby="generic-workspace-title">
      <header>
        <button onClick={closeWorkspace}><ArrowLeft size={20} />返回工作站</button>
        <span>教师AI工作站 · {tool.title}</span>
      </header>
      <main className="tool-workspace generic-generation-workspace">
        <section className="workspace-intro">
          <span className="eyebrow">{tool.category}</span>
          <h1 id="generic-workspace-title">{tool.title}</h1>
          <p>{tool.userNeed}</p>
          <div className="template-contract">
            <CheckCircle size={21} weight="fill" />
            <span>完成后先呈现核心成果：{template.resultName}</span>
          </div>
        </section>

        <ol className="workspace-process-rail" aria-label="当前任务进度">
          <li className={status === "editing" ? "active" : "done"}>
            <span>{status === "editing" ? "1" : <Check size={15} />}</span>
            <div><strong>补充信息</strong><small>只填写这次任务真正需要的内容</small></div>
          </li>
          <li className={status === "generating" ? "active" : ""}>
            <span>2</span>
            <div><strong>整理与生成</strong><small>按专业模板处理并检查完整性</small></div>
          </li>
          <li>
            <span>3</span>
            <div><strong>编辑与下载</strong><small>人工核对后导出可编辑成果</small></div>
          </li>
        </ol>

        {status === "generating" ? (
          <section className="workspace-form generic-generating-state" aria-live="polite">
            <div className="generation-status-heading">
              <SpinnerGap size={42} className="generation-spinner" />
              <div>
                <span className="eyebrow">正在为你整理成果 · {elapsedSeconds} 秒</span>
                <h2>{stages[progressStep]}</h2>
                <p>你可以留在这里查看处理阶段，也可以随时取消后修改条件。</p>
              </div>
            </div>
            <ol className="generation-stage-list">
              {stages.map((stage, index) => (
                <li key={stage} className={index < progressStep ? "done" : index === progressStep ? "active" : ""}>
                  <span>{index < progressStep ? <Check size={15} /> : index + 1}</span>
                  <strong>{stage}</strong>
                </li>
              ))}
            </ol>
            <button type="button" className="generation-cancel" onClick={cancelGeneration}>
              <StopCircle size={19} />取消生成并返回修改
            </button>
          </section>
        ) : (
          <section className="workspace-form generic-template-form">
            <div className="template-form-heading">
              <div>
                <span className="eyebrow">第一步 · 补充任务信息</span>
                <h2>先说清楚最想解决的问题</h2>
              </div>
              <button className="secondary-button" onClick={fillExample}>
                <Lightbulb size={18} />填入示例
              </button>
            </div>

            {savedDraft?.result && (
              <aside className="saved-result-banner">
                <div>
                  <strong>发现{savedTimeLabel(savedDraft.savedAt)}</strong>
                  <span>可以继续编辑、复制或重新下载。</span>
                </div>
                <button type="button" onClick={restoreDraft}>恢复成果</button>
                <button type="button" onClick={removeDraft}>删除</button>
              </aside>
            )}

            <div className="template-field-grid">
              {template.inputFields.map((field) => {
                const fieldId = `tool-${tool.id}-${field.key}`;
                return (
                <div key={field.key} className={`template-field${field.type === "long_text" ? " wide" : ""}`}>
                  <label htmlFor={fieldId}>{field.label}{field.required ? <b>必填</b> : <em>选填</em>}</label>
                  <FieldControl
                    field={field}
                    id={fieldId}
                    value={inputs[field.key] || ""}
                    onChange={(value) => updateInput(field.key, value)}
                    onImported={(meta) => setMaterialMeta((current) => ({ ...current, [field.key]: meta }))}
                  />
                  <small>{field.help}</small>
                </div>
                );
              })}
            </div>

            <aside className="template-clarifications">
              <strong>想让结果更准确，可以再想想</strong>
              {template.clarifyingQuestions.map((item) => (
                <p key={`${item.targetField}-${item.question}`}>
                  <span>{item.question}</span>
                  <small>{item.why}</small>
                </p>
              ))}
            </aside>

            {error && <div className="generation-error" role="alert">{error}</div>}
            {actionMessage && <div className="result-action-message" role="status">{actionMessage}</div>}
            {missingFields.length > 0 && (
              <p className="template-required-note">
                还需填写：{missingFields.map((field) => field.label).join("、")}
              </p>
            )}
            <button className="primary-wide" disabled={missingFields.length > 0} onClick={generate}>
              生成{template.resultName}<ArrowRight size={20} />
            </button>
            <p className="generation-privacy">
              内容会发送至生成服务完成本次任务。导入材料后请先检查文字，并隐藏真实姓名、联系方式等个人信息。
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
