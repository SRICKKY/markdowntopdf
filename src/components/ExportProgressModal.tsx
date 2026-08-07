"use client";

type ExportProgressModalProps = {
  open: boolean;
  current: number;
  total: number;
  phase: "preparing" | "rendering" | "saving";
};

export default function ExportProgressModal({
  open,
  current,
  total,
  phase,
}: ExportProgressModalProps) {
  if (!open) return null;

  const progress =
    phase === "preparing"
      ? 4
      : phase === "saving"
        ? 100
        : total > 0
          ? Math.min(99, Math.round((current / total) * 100))
          : 8;

  const title =
    phase === "preparing"
      ? "Preparing your PDF"
      : phase === "saving"
        ? "Saving file"
        : "Building pages";

  const detail =
    phase === "preparing"
      ? "Measuring content and laying out pages…"
      : phase === "saving"
        ? "Almost done — downloading your file…"
        : total > 0
          ? `Rendering page ${current} of ${total}`
          : "Rendering pages…";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(20,32,40,0.45)] px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-progress-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[0_24px_60px_-28px_rgba(20,32,40,0.55)]">
        <div className="mb-5 flex items-start gap-4">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]">
            <SpinnerIcon className="h-5 w-5 animate-spin" />
          </div>
          <div className="min-w-0">
            <h2
              id="export-progress-title"
              className="font-[family-name:var(--font-display)] text-lg tracking-tight text-[var(--ink)]"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{detail}</p>
          </div>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-[var(--muted)]">
          <span>{progress}%</span>
          {phase === "rendering" && total > 0 ? (
            <span>
              {current} / {total} pages
            </span>
          ) : (
            <span>Please keep this tab open</span>
          )}
        </div>
      </div>
    </div>
  );
}

function SpinnerIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 3a9 9 0 1 1-9 9" />
    </svg>
  );
}
