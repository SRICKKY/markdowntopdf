const FENCE_SPLIT = /(```[\s\S]*?```|~~~[\s\S]*?~~~)/g;
const SPACER = "\u00A0";

/**
 * Markdown collapses blank lines (and empty quote/list marker lines).
 * Rewrite them so the preview and PDF keep the vertical spacing the author typed.
 * Fenced code blocks are left unchanged.
 */
export function preserveExtraBlankLines(markdown: string): string {
  return markdown
    .split(FENCE_SPLIT)
    .map((chunk, index) => (index % 2 === 1 ? chunk : preserveInProse(chunk)))
    .join("");
}

function preserveInProse(chunk: string): string {
  return preserveBlankRuns(preserveEmptyStructureLines(chunk));
}

/** Empty `>`, `>>`, `-`, `*`, `1.` lines become spacer content. */
function preserveEmptyStructureLines(chunk: string): string {
  return chunk
    .split("\n")
    .map((line) => {
      if (/^[ \t]*>+[ \t]*$/.test(line)) {
        const markers = line.match(/>+/)?.[0] ?? ">";
        const indent = line.match(/^[ \t]*/)?.[0] ?? "";
        return `${indent}${markers} ${SPACER}`;
      }

      if (/^[ \t]*[-*+][ \t]*$/.test(line)) {
        const indent = line.match(/^[ \t]*/)?.[0] ?? "";
        const marker = line.trim()[0];
        return `${indent}${marker} ${SPACER}`;
      }

      if (/^[ \t]*\d+[.)][ \t]*$/.test(line)) {
        const indent = line.match(/^[ \t]*/)?.[0] ?? "";
        const marker = line.trim();
        return `${indent}${marker} ${SPACER}`;
      }

      return line;
    })
    .join("\n");
}

/** Runs of plain blank lines become spacer paragraphs. */
function preserveBlankRuns(chunk: string): string {
  return chunk.replace(/\n((?:[ \t]*\n){2,})/g, (_match, blanks: string) => {
    const newlineCount = (blanks.match(/\n/g) ?? []).length;
    // First blank line is the normal paragraph break; extras become spacers.
    const extraBlankLines = newlineCount - 1;
    if (extraBlankLines <= 0) return `\n${blanks}`;

    const spacers = Array.from({ length: extraBlankLines }, () => SPACER).join(
      "\n\n",
    );
    return `\n\n${spacers}\n\n`;
  });
}
