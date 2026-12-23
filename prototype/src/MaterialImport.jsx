import { useRef, useState } from "react";
import {
  FileArrowUp,
  FileText,
  ShieldCheck,
  SpinnerGap,
  X,
} from "@phosphor-icons/react";
import {
  extractTeacherMaterial,
  maskSensitiveText,
  MATERIAL_ACCEPT,
} from "./teacherMaterial.js";

export function MaterialImport({ value, onChange, onImported }) {
  const inputRef = useRef(null);
  const [status, setStatus] = useState("idle");
  const [fileMeta, setFileMeta] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const importFile = async (file) => {
    if (!file) return;
    setStatus("reading");
    setError("");
    try {
      const payload = await extractTeacherMaterial(file);
      const nextText = String(value || "").trim()
        ? `${String(value).trim()}\n\n[导入文件：${payload.meta.name}]\n${payload.text}`
        : `[导入文件：${payload.meta.name}]\n${payload.text}`;
      onChange(nextText);
      onImported?.(payload.meta);
      setFileMeta(payload.meta);
      setStatus("ready");
    } catch (importError) {
      setError(importError.message || "文件读取失败，请改用粘贴文字");
      setStatus("error");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    importFile(event.dataTransfer.files?.[0]);
  };

  const maskContacts = () => {
    const next = maskSensitiveText(value);
    onChange(next);
    setStatus("ready");
  };

  const clearImported = () => {
    setFileMeta(null);
    setError("");
    setStatus("idle");
  };

  return (
    <div className="material-import">
      <input
        ref={inputRef}
        type="file"
        aria-label="选择要导入的教学材料"
        accept={MATERIAL_ACCEPT}
        onChange={(event) => importFile(event.target.files?.[0])}
        hidden
      />
      <div
        className={`material-dropzone${dragging ? " dragging" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <button type="button" onClick={() => inputRef.current?.click()} disabled={status === "reading"}>
          {status === "reading"
            ? <SpinnerGap size={19} className="generation-spinner" />
            : <FileArrowUp size={19} />}
          {status === "reading" ? "正在读取文件…" : "一键导入文件"}
        </button>
        <span>支持 PDF、Word、Excel、TXT，可拖到这里</span>
      </div>

      {fileMeta && (
        <div className="material-file-status" role="status">
          <FileText size={20} />
          <div>
            <strong>{fileMeta.name}</strong>
            <span>
              已读取 {fileMeta.characters.toLocaleString()} 字
              {fileMeta.pages ? ` · ${fileMeta.pages} 页` : ""}
              {fileMeta.sheets ? ` · ${fileMeta.sheets} 个工作表` : ""}
              {fileMeta.truncated ? " · 已保留前 24,000 字" : ""}
            </span>
          </div>
          <button type="button" aria-label="关闭文件状态" onClick={clearImported}><X size={17} /></button>
        </div>
      )}

      {error && <p className="material-import-error" role="alert">{error}</p>}

      {String(value || "").trim() && (
        <button type="button" className="material-mask-action" onClick={maskContacts}>
          <ShieldCheck size={17} />隐藏文本中的手机号、身份证号和邮箱
        </button>
      )}
      <p className="material-import-note">
        导入后会先显示为可编辑文字，请确认题号、公式和表格没有错读，再开始生成。
      </p>
    </div>
  );
}
