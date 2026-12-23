import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export const MATERIAL_ACCEPT = [
  ".pdf",
  ".docx",
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".html",
  ".htm",
  ".xlsx",
  ".xls",
].join(",");

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const MAX_TEXT_LENGTH = 24_000;
const TEXT_EXTENSIONS = new Set(["txt", "md", "csv", "json", "html", "htm"]);

function extensionOf(name = "") {
  return name.split(".").pop()?.toLowerCase() || "";
}

function cleanExtractedText(value = "") {
  return String(value)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function limitText(text) {
  const cleaned = cleanExtractedText(text);
  return {
    text: cleaned.slice(0, MAX_TEXT_LENGTH),
    truncated: cleaned.length > MAX_TEXT_LENGTH,
    originalCharacters: cleaned.length,
  };
}

async function readPdf(file) {
  const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str || "").join(" ");
    pages.push(`[第 ${pageNumber} 页]\n${text}`);
  }
  return {
    text: pages.join("\n\n"),
    pages: pdf.numPages,
  };
}

async function readDocx(file) {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return {
    text: result.value,
    warnings: result.messages.map((item) => item.message).filter(Boolean).slice(0, 5),
  };
}

async function readWorkbook(file) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const sheets = workbook.SheetNames.map((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
    return `[工作表：${sheetName}]\n${csv}`;
  });
  return {
    text: sheets.join("\n\n"),
    sheets: workbook.SheetNames.length,
  };
}

export function maskSensitiveText(value = "") {
  return String(value)
    .replace(/\b1[3-9]\d{9}\b/g, "[手机号已隐藏]")
    .replace(/\b\d{17}[\dXx]\b/g, "[身份证号已隐藏]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[邮箱已隐藏]");
}

export async function extractTeacherMaterial(file) {
  if (!file) throw new Error("请选择要导入的文件");
  if (file.size > MAX_FILE_BYTES) throw new Error("单个文件请控制在 12MB 以内");

  const extension = extensionOf(file.name);
  let extracted;
  if (TEXT_EXTENSIONS.has(extension)) {
    extracted = { text: await file.text() };
  } else if (extension === "pdf") {
    extracted = await readPdf(file);
  } else if (extension === "docx") {
    extracted = await readDocx(file);
  } else if (extension === "xlsx" || extension === "xls") {
    extracted = await readWorkbook(file);
  } else if (extension === "doc") {
    throw new Error("旧版 .doc 暂不能可靠读取，请另存为 .docx 后再导入");
  } else if (file.type.startsWith("image/")) {
    throw new Error("这是一张图片，当前不能保证准确识别。请先使用 OCR 转成文字，或上传可复制文字的 PDF／Word");
  } else {
    throw new Error("暂不支持这种文件，请上传 PDF、DOCX、Excel 或文本文件");
  }

  const limited = limitText(extracted.text);
  const isLikelyScannedPdf = extension === "pdf"
    && (extracted.pages || 0) > 0
    && limited.originalCharacters < Math.max(40, extracted.pages * 20);
  if (isLikelyScannedPdf) {
    throw new Error("这份 PDF 很可能是扫描图片，没有提取到足够文字。请先 OCR，或上传文字版试卷");
  }
  if (!limited.text) throw new Error("文件中没有读取到可分析的文字");

  return {
    text: limited.text,
    meta: {
      name: file.name,
      type: extension || file.type || "unknown",
      size: file.size,
      characters: limited.text.length,
      originalCharacters: limited.originalCharacters,
      truncated: limited.truncated,
      pages: extracted.pages || null,
      sheets: extracted.sheets || null,
      warnings: extracted.warnings || [],
    },
  };
}
