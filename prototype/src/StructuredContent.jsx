function splitRow(line) {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

function parseBlocks(content = "") {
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
      const rows = tableLines.map(splitRow);
      const separator = rows[1]?.every((cell) => /^:?-{3,}:?$/.test(cell));
      if (rows.length >= 3 && separator) {
        blocks.push({ type: "table", header: rows[0], rows: rows.slice(2) });
      } else {
        tableLines.forEach((text) => blocks.push({ type: "paragraph", text }));
      }
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (cursor < lines.length && /^\s*[-*]\s+/.test(lines[cursor])) {
        items.push(lines[cursor].replace(/^\s*[-*]\s+/, ""));
        cursor += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }
    if (/^\s*\d+[.、]\s+/.test(line)) {
      const items = [];
      while (cursor < lines.length && /^\s*\d+[.、]\s+/.test(lines[cursor])) {
        items.push(lines[cursor].replace(/^\s*\d+[.、]\s+/, ""));
        cursor += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }
    if (/^#{1,3}\s+/.test(line)) {
      blocks.push({ type: "heading", text: line.replace(/^#{1,3}\s+/, "") });
    } else if (line.trim()) {
      blocks.push({ type: "paragraph", text: line });
    }
    cursor += 1;
  }
  return blocks;
}

export function StructuredContent({ content }) {
  const blocks = parseBlocks(content);
  return (
    <div className="structured-content">
      {blocks.map((block, index) => {
        if (block.type === "table") {
          return (
            <div className="structured-table-wrap" key={`table-${index}`}>
              <table>
                <thead><tr>{block.header.map((cell, cellIndex) => <th key={cellIndex}>{cell}</th>)}</tr></thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {block.header.map((_, cellIndex) => <td key={cellIndex}>{row[cellIndex] || ""}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return <List key={`list-${index}`}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</List>;
        }
        if (block.type === "heading") return <h3 key={`heading-${index}`}>{block.text}</h3>;
        return <p key={`paragraph-${index}`}>{block.text}</p>;
      })}
    </div>
  );
}
