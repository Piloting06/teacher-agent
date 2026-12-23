const A4_WIDTH = 11_906;
const A4_HEIGHT = 16_838;
const PAGE_MARGIN = 1_260;
const CONTENT_WIDTH = A4_WIDTH - PAGE_MARGIN * 2;

export function safeDownloadName(value = "教师工作成果") {
  return String(value)
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "教师工作成果";
}

export function resultToPlainText(document) {
  return [
    document.title,
    document.summary ? `\n使用说明\n${document.summary}` : "",
    ...document.sections.flatMap((section, index) => [
      `\n${index + 1}. ${section.title}`,
      section.content,
    ]),
    document.qualityNotes?.length
      ? `\n教师复核提示\n${document.qualityNotes.map((item) => `- ${item}`).join("\n")}`
      : "",
  ].filter(Boolean).join("\n");
}

function parseMarkdownTable(lines) {
  if (lines.length < 2 || !lines[0].includes("|")) return null;
  const rows = lines.map((line) => line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim()));
  const separatorIndex = rows.findIndex((row) =>
    row.length > 1 && row.every((cell) => /^:?-{3,}:?$/.test(cell)));
  if (separatorIndex !== 1) return null;
  return [rows[0], ...rows.slice(2)].filter((row) => row.some(Boolean));
}

function splitContentBlocks(content = "") {
  const lines = String(content).replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let cursor = 0;
  while (cursor < lines.length) {
    const line = lines[cursor];
    if (line.trim().startsWith("|")) {
      const tableLines = [];
      while (cursor < lines.length && lines[cursor].trim().startsWith("|")) {
        tableLines.push(lines[cursor]);
        cursor += 1;
      }
      const table = parseMarkdownTable(tableLines);
      if (table) blocks.push({ type: "table", rows: table });
      else tableLines.forEach((text) => blocks.push({ type: "paragraph", text }));
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      blocks.push({ type: "bullet", text: line.replace(/^\s*[-*]\s+/, "") });
    } else if (/^\s*\d+[.、]\s+/.test(line)) {
      blocks.push({ type: "number", text: line.replace(/^\s*\d+[.、]\s+/, "") });
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
    cursor += 1;
  }
  return blocks;
}

async function createDocument(document) {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    HeadingLevel,
    LevelFormat,
    PageNumber,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import("docx");

  const border = { style: BorderStyle.SINGLE, size: 1, color: "C8CEC9" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const body = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 360 },
      children: [new TextRun({ text: document.title, bold: true, size: 38 })],
    }),
  ];

  if (document.summary) {
    body.push(new Paragraph({
      border: { left: { style: BorderStyle.SINGLE, size: 18, color: "F2C94C", space: 10 } },
      shading: { fill: "F5F1E8", type: ShadingType.CLEAR },
      spacing: { after: 320 },
      children: [new TextRun({ text: document.summary, color: "44534E" })],
    }));
  }

  for (const section of document.sections) {
    body.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: section.title, bold: true, size: 28 })],
    }));
    for (const block of splitContentBlocks(section.content)) {
      if (block.type === "table") {
        const columnCount = Math.max(...block.rows.map((row) => row.length));
        const baseWidth = Math.floor(CONTENT_WIDTH / columnCount);
        const columnWidths = Array.from({ length: columnCount }, (_, index) =>
          index === columnCount - 1
            ? CONTENT_WIDTH - baseWidth * (columnCount - 1)
            : baseWidth);
        body.push(new Table({
          width: { size: CONTENT_WIDTH, type: WidthType.DXA },
          columnWidths,
          rows: block.rows.map((row, rowIndex) => new TableRow({
            children: columnWidths.map((width, columnIndex) => new TableCell({
              width: { size: width, type: WidthType.DXA },
              borders,
              margins: { top: 90, bottom: 90, left: 120, right: 120 },
              shading: rowIndex === 0
                ? { fill: "E9EEE9", type: ShadingType.CLEAR }
                : undefined,
              children: [new Paragraph({
                children: [new TextRun({
                  text: row[columnIndex] || "",
                  bold: rowIndex === 0,
                  size: 20,
                })],
              })],
            })),
          })),
        }));
        body.push(new Paragraph(""));
      } else if (block.type === "bullet" || block.type === "number") {
        body.push(new Paragraph({
          numbering: {
            reference: block.type === "bullet" ? "teacher-bullets" : "teacher-numbers",
            level: 0,
          },
          children: [new TextRun(block.text)],
        }));
      } else {
        body.push(new Paragraph({
          spacing: { after: 110, line: 360 },
          children: [new TextRun(block.text || " ")],
        }));
      }
    }
  }

  if (document.qualityNotes?.length) {
    body.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: "教师复核提示", bold: true, size: 28 })],
    }));
    document.qualityNotes.forEach((note) => {
      body.push(new Paragraph({
        numbering: { reference: "teacher-bullets", level: 0 },
        children: [new TextRun(note)],
      }));
    });
  }

  const doc = new Document({
    styles: {
      default: {
        document: { run: { font: "Microsoft YaHei", size: 22, color: "10241F" } },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Microsoft YaHei", size: 28, bold: true, color: "123D34" },
          paragraph: { spacing: { before: 300, after: 160 }, outlineLevel: 0 },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "teacher-bullets",
          levels: [{
            level: 0,
            format: LevelFormat.BULLET,
            text: "•",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 540, hanging: 280 } } },
          }],
        },
        {
          reference: "teacher-numbers",
          levels: [{
            level: 0,
            format: LevelFormat.DECIMAL,
            text: "%1.",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 540, hanging: 280 } } },
          }],
        },
      ],
    },
    sections: [{
      properties: {
        page: {
          size: { width: A4_WIDTH, height: A4_HEIGHT },
          margin: {
            top: PAGE_MARGIN,
            right: PAGE_MARGIN,
            bottom: PAGE_MARGIN,
            left: PAGE_MARGIN,
          },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: "教师AI工作站 · 第 ", color: "75807B", size: 18 }),
              new TextRun({ children: [PageNumber.CURRENT], color: "75807B", size: 18 }),
              new TextRun({ text: " 页", color: "75807B", size: 18 }),
            ],
          })],
        }),
      },
      children: body,
    }],
  });
  return { doc, Packer };
}

export async function buildDocxBuffer(document) {
  const { doc, Packer } = await createDocument(document);
  return Packer.toBuffer(doc);
}

export async function buildDocxBlob(document) {
  const { doc, Packer } = await createDocument(document);
  return Packer.toBlob(doc);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function downloadDocx(document, fallbackName) {
  const blob = await buildDocxBlob(document);
  const filename = `${safeDownloadName(document.title || fallbackName)}.docx`;
  downloadBlob(blob, filename);
  return filename;
}

export function downloadText(document, fallbackName) {
  const filename = `${safeDownloadName(document.title || fallbackName)}.txt`;
  downloadBlob(new Blob(["\ufeff", resultToPlainText(document)], {
    type: "text/plain;charset=utf-8",
  }), filename);
  return filename;
}
