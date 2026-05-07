import { toPng } from 'html-to-image';

// Convert a DOM node to a base64 PNG suitable for inlining in markdown.
export async function nodeToPngDataUrl(node) {
  return toPng(node, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#f4ede0',
  });
}

// Find tables in markdown and return their string ranges so we can replace one.
export function findMarkdownTables(md) {
  // A markdown table is at minimum a header row and a separator row of |---|---|
  const lines = md.split('\n');
  const tables = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const next = lines[i + 1] || '';
    const isHeader = /^\s*\|.*\|\s*$/.test(line);
    const isSep = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(next);
    if (isHeader && isSep) {
      // collect rows
      const start = i;
      let end = i + 2;
      while (end < lines.length && /^\s*\|.*\|\s*$/.test(lines[end])) end++;
      tables.push({
        startLine: start,
        endLine: end - 1,
        firstLine: line,
        raw: lines.slice(start, end).join('\n'),
      });
      i = end;
    } else {
      i++;
    }
  }
  return tables;
}

// Insert a markdown image block AFTER a target table (matched by its first line).
// Returns the modified markdown.
export function insertImageAfterTable(md, tableFirstLine, imageMarkdown) {
  const tables = findMarkdownTables(md);
  // Match by first-line text, fallback to index-based if marker missing
  const match = tables.find((t) => t.firstLine.trim() === tableFirstLine.trim());
  if (!match) return md + '\n\n' + imageMarkdown; // append at end as fallback

  const lines = md.split('\n');
  lines.splice(match.endLine + 1, 0, '', imageMarkdown, '');
  return lines.join('\n');
}

// Embed multiple charts into the article markdown.
// charts = [{ insertion_marker, title, dataUrl }]
export function embedChartsIntoArticle(md, charts) {
  let out = md;
  charts.forEach((c, idx) => {
    if (!c.dataUrl) return;
    const figure = `![${c.title}](${c.dataUrl})\n*Figure ${idx + 1}: ${c.title}*`;
    out = insertImageAfterTable(out, c.insertion_marker || '', figure);
  });
  return out;
}
