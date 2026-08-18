import { renderMarkdownWithPandoc } from "@/lib/pandoc-markdown";

export const maxDuration = 60;

const MAX_MARKDOWN_CHARS = 400_000;

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const markdown =
    typeof body === "object" && body !== null && "markdown" in body
      ? (body as { markdown: unknown }).markdown
      : null;

  if (typeof markdown !== "string") {
    return Response.json({ error: "markdown is required" }, { status: 400 });
  }

  if (markdown.length > MAX_MARKDOWN_CHARS) {
    return Response.json({ error: "Markdown is too long" }, { status: 413 });
  }

  try {
    const html = await renderMarkdownWithPandoc(markdown);
    return Response.json({ html });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not render markdown";
    return Response.json({ error: message }, { status: 500 });
  }
}
