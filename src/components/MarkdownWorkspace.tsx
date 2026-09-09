"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeSanitize from "rehype-sanitize";
import { DEFAULT_MARKDOWN } from "@/lib/default-markdown";
import { preserveExtraBlankLines } from "@/lib/preserve-blank-lines";
import {
  downloadPreviewPdf,
  type ExportProgress,
} from "@/lib/download-pdf";
import ExportProgressModal from "@/components/ExportProgressModal";

const MARKDOWN_STORAGE_KEY = "markdowntopdf:content";
const SPLIT_STORAGE_KEY = "markdowntopdf:split";
const DEFAULT_SPLIT = 50;
const MIN_SPLIT = 22;
const MAX_SPLIT = 78;
const remarkPlugins = [remarkGfm, remarkBreaks];

function clampSplit(value: number) {
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, value));
}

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
  const [splitPercent, setSplitPercent] = useState(DEFAULT_SPLIT);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLElement>(null);
  const previewMarkdown = useMemo(
    () => preserveExtraBlankLines(markdown),
    [markdown],
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MARKDOWN_STORAGE_KEY);
      if (saved !== null) {
        setMarkdown(saved);
      }

      const savedSplit = localStorage.getItem(SPLIT_STORAGE_KEY);
      if (savedSplit !== null) {
        const parsed = Number.parseFloat(savedSplit);
        if (Number.isFinite(parsed)) {
          setSplitPercent(clampSplit(parsed));
        }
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

    try {
      localStorage.setItem(SPLIT_STORAGE_KEY, String(splitPercent));
    } catch {
      // Ignore quota / storage write failures
    }
  }, [splitPercent, hasLoadedStorage]);

  useEffect(() => {
    if (!isDraggingSplit) return;

    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    return () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
    };
  }, [isDraggingSplit]);

  const updateSplitFromClientX = (clientX: number) => {
    const container = splitContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;

    setSplitPercent(clampSplit(((clientX - rect.left) / rect.width) * 100));
  };

  const handleSplitPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    setIsDraggingSplit(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateSplitFromClientX(event.clientX);
  };

  const handleSplitPointerMove = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    if (!isDraggingSplit) return;
    updateSplitFromClientX(event.clientX);
  };

  const handleSplitPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit) return;
    setIsDraggingSplit(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleSplitKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplitPercent((value) => clampSplit(value - 2));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplitPercent((value) => clampSplit(value + 2));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSplitPercent(DEFAULT_SPLIT);
    }
  };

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
              disabled={isExporting || !markdown.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <DownloadIcon className="h-4 w-4" />
              Download PDF
            </button>
          </div>
        </div>
      </header>

      <main
        ref={splitContainerRef}
        className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden"
        style={
          {
            "--editor-split": `${splitPercent}%`,
          } as CSSProperties
        }
      >
        <section className="flex min-h-[70dvh] w-full flex-col border-b border-[var(--line)] lg:min-h-0 lg:min-w-0 lg:w-[var(--editor-split)] lg:shrink-0 lg:grow-0 lg:border-b-0 lg:overflow-hidden">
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

        <div
          role="separator"
          aria-orientation="vertical"
          aria-valuemin={MIN_SPLIT}
          aria-valuemax={MAX_SPLIT}
          aria-valuenow={Math.round(splitPercent)}
          aria-label="Resize editor and preview"
          tabIndex={0}
          onKeyDown={handleSplitKeyDown}
          onPointerDown={handleSplitPointerDown}
          onPointerMove={handleSplitPointerMove}
          onPointerUp={handleSplitPointerUp}
          onPointerCancel={handleSplitPointerUp}
          className={`relative hidden w-3 shrink-0 cursor-col-resize touch-none items-stretch justify-center lg:flex ${
            isDraggingSplit
              ? "bg-[var(--accent)]/15"
              : "bg-transparent hover:bg-[var(--accent)]/10"
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 ${
              isDraggingSplit ? "bg-[var(--accent)]" : "bg-[var(--line)]"
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute top-1/2 left-1/2 flex h-10 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] shadow-sm ${
              isDraggingSplit ? "border-[var(--accent)]" : ""
            }`}
          >
            <span className="flex flex-col gap-0.5">
              <span className="h-0.5 w-0.5 rounded-full bg-[var(--muted)]" />
              <span className="h-0.5 w-0.5 rounded-full bg-[var(--muted)]" />
              <span className="h-0.5 w-0.5 rounded-full bg-[var(--muted)]" />
            </span>
          </span>
        </div>

        <section className="flex min-h-[70dvh] w-full flex-col bg-[var(--preview-bg)] lg:min-h-0 lg:min-w-0 lg:flex-1 lg:overflow-hidden">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] px-4 py-3 sm:px-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
              Preview
            </h2>
            <span className="text-xs text-[var(--muted)]">Live</span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-4 py-6 sm:px-8 sm:py-8">
            <article
              ref={previewRef}
              className="markdown-body mx-auto w-full max-w-3xl overflow-visible rounded-xl bg-white px-6 py-8 shadow-[0_1px_0_rgba(20,32,40,0.04),0_18px_40px_-28px_rgba(20,32,40,0.35)] sm:px-10 sm:py-10"
            >
              {markdown.trim() ? (
                <ReactMarkdown
                  remarkPlugins={remarkPlugins}
                  rehypePlugins={[rehypeSanitize]}
                >
                  {previewMarkdown}
                </ReactMarkdown>
              ) : (
                <p className="text-[var(--muted)] italic">
                  Your preview will appear here.
                </p>
              )}
            </article>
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
