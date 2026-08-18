"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_MARKDOWN } from "@/lib/default-markdown";
import {
  downloadPreviewPdf,
  type ExportProgress,
} from "@/lib/download-pdf";
import ExportProgressModal from "@/components/ExportProgressModal";

const MARKDOWN_STORAGE_KEY = "markdowntopdf:content";
const RENDER_DEBOUNCE_MS = 200;

export default function MarkdownWorkspace() {
  const [markdown, setMarkdown] = useState(DEFAULT_MARKDOWN);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    phase: "preparing",
    current: 0,
    total: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState("");
  const [isRendering, setIsRendering] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MARKDOWN_STORAGE_KEY);
      if (saved !== null) {
        setMarkdown(saved);
      }
    } catch {
      // Ignore storage access errors (private mode, disabled storage, etc.)
    } finally {
      setHasLoadedStorage(true);
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedStorage) return;

    try {
      localStorage.setItem(MARKDOWN_STORAGE_KEY, markdown);
    } catch {
      // Ignore quota / storage write failures
    }
  }, [markdown, hasLoadedStorage]);

  useEffect(() => {
    if (!hasLoadedStorage) return;

    if (!markdown.trim()) {
      setPreviewHtml("");
      setIsRendering(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsRendering(true);
      try {
        const response = await fetch("/api/render", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ markdown }),
          signal: controller.signal,
        });
        const data = (await response.json()) as { html?: string; error?: string };
        if (!response.ok || typeof data.html !== "string") {
          throw new Error(data.error || "Could not render markdown");
        }
        setPreviewHtml(data.html);
        setError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : "Could not render markdown",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsRendering(false);
        }
      }
    }, RENDER_DEBOUNCE_MS);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [markdown, hasLoadedStorage]);

  const handleDownloadPdf = async () => {
    const element = previewRef.current;
    if (!element || isExporting) return;

    setError(null);
    setIsExporting(true);
    setExportProgress({ phase: "preparing", current: 0, total: 0 });

    try {
      const filename = `markdown-${new Date().toISOString().slice(0, 10)}.pdf`;
      await downloadPreviewPdf(element, filename, setExportProgress);
    } catch {
      setError("Could not generate the PDF. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <ExportProgressModal
        open={isExporting}
        phase={exportProgress.phase}
        current={exportProgress.current}
        total={exportProgress.total}
      />

      <header className="shrink-0 border-b border-[var(--line)] bg-[var(--surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-display)] text-xl tracking-tight text-[var(--ink)] sm:text-2xl">
              markdowntopdf
            </p>
            <p className="hidden text-sm text-[var(--muted)] sm:block">
              Write, preview, and export in one place
            </p>
          </div>

          <div className="flex items-center gap-3">
            {error ? (
              <p className="hidden max-w-[12rem] text-right text-xs text-red-700 sm:block">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting || !previewHtml.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <DownloadIcon className="h-4 w-4" />
              Download PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-2 lg:overflow-hidden">
        <section className="flex min-h-[70dvh] flex-col border-b border-[var(--line)] lg:min-h-0 lg:border-b-0 lg:border-r">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] px-4 py-3 sm:px-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
              Markdown
            </h2>
            <span className="text-xs text-[var(--muted)]">
              {markdown.length.toLocaleString()} chars
            </span>
          </div>
          <label htmlFor="markdown-input" className="sr-only">
            Markdown editor
          </label>
          <textarea
            id="markdown-input"
            value={markdown}
            onChange={(event) => setMarkdown(event.target.value)}
            spellCheck={false}
            className="min-h-[60dvh] flex-1 resize-none overflow-auto bg-[var(--editor)] px-4 py-5 font-[family-name:var(--font-mono)] text-[14px] leading-7 text-[var(--ink)] outline-none placeholder:text-[var(--muted)] sm:px-5 lg:min-h-0"
            placeholder="Start writing markdown…"
          />
        </section>

        <section className="flex min-h-[70dvh] flex-col bg-[var(--preview-bg)] lg:min-h-0">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] px-4 py-3 sm:px-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
              Preview
            </h2>
            <span className="text-xs text-[var(--muted)]">
              {isRendering ? "Rendering" : "Live"}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-4 py-6 sm:px-8 sm:py-8">
            {markdown.trim() && previewHtml ? (
              <article
                ref={previewRef}
                className="markdown-body mx-auto w-full max-w-3xl overflow-visible rounded-xl bg-white px-6 py-8 shadow-[0_1px_0_rgba(20,32,40,0.04),0_18px_40px_-28px_rgba(20,32,40,0.35)] sm:px-10 sm:py-10"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <article
                ref={previewRef}
                className="markdown-body mx-auto w-full max-w-3xl overflow-visible rounded-xl bg-white px-6 py-8 shadow-[0_1px_0_rgba(20,32,40,0.04),0_18px_40px_-28px_rgba(20,32,40,0.35)] sm:px-10 sm:py-10"
              >
                <p className="text-[var(--muted)] italic">
                  {markdown.trim()
                    ? "Rendering preview…"
                    : "Your preview will appear here."}
                </p>
              </article>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}
