import "server-only";
import { convert } from "pandoc-wasm";
import DOMPurify from "isomorphic-dompurify";

const PANDOC_FROM =
  "markdown+tex_math_single_backslash+tex_math_double_backslash";

export async function renderMarkdownWithPandoc(markdown: string): Promise<string> {
  const result = await convert(
    {
      from: PANDOC_FROM,
      to: "html5",
      wrap: "none",
      "html-math-method": { method: "mathml" },
    },
    markdown,
    {},
  );

  if (result.stderr?.startsWith("ERROR:")) {
    throw new Error(result.stderr.replace(/^ERROR:\s*/, "").trim());
  }

  return sanitizePandocHtml(result.stdout ?? "");
}

const MATHML_TAGS = [
  "math",
  "semantics",
  "annotation",
  "annotation-xml",
  "mrow",
  "mi",
  "mo",
  "mn",
  "ms",
  "mtext",
  "mspace",
  "mfrac",
  "msqrt",
  "mroot",
  "msub",
  "msup",
  "msubsup",
  "munder",
  "mover",
  "munderover",
  "mtable",
  "mtr",
  "mtd",
  "mstyle",
  "merror",
  "mpadded",
  "mphantom",
  "menclose",
  "maction",
  "mmultiscripts",
  "mprescripts",
  "none",
];

function sanitizePandocHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true, mathMl: true },
    ADD_TAGS: [...MATHML_TAGS, "input", "label"],
    ADD_ATTR: [
      "checked",
      "class",
      "colspan",
      "disabled",
      "display",
      "encoding",
      "fence",
      "mathvariant",
      "rowspan",
      "separator",
      "stretchy",
      "type",
      "xmlns",
    ],
  });
}
