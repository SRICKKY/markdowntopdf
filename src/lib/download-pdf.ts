import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
/** Comfortable page margins so content is not flush to edges. */
const MARGIN_MM = 18;
const EXPORT_WIDTH_PX = 794;
const CAPTURE_SCALE = 2;
const JPEG_QUALITY = 0.92;

export type ExportProgressPhase = "preparing" | "rendering" | "saving";

export type ExportProgress = {
  phase: ExportProgressPhase;
  current: number;
  total: number;
};

function paintCloneWithComputedStyles(source: HTMLElement, clone: HTMLElement) {
  const sourceNodes = [source, ...Array.from(source.querySelectorAll<HTMLElement>("*"))];
  const cloneNodes = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];

  sourceNodes.forEach((srcNode, index) => {
    const dstNode = cloneNodes[index];
    if (!dstNode) return;

    const computed = getComputedStyle(srcNode);
    const isInlineCode =
      srcNode.tagName === "CODE" && srcNode.closest("pre") === null;

    dstNode.style.color = computed.color;
    // Inline code backgrounds are re-baked from glyph boxes for PDF fidelity.
    dstNode.style.backgroundColor = isInlineCode
      ? "transparent"
      : computed.backgroundColor === "rgba(0, 0, 0, 0)"
        ? "transparent"
        : computed.backgroundColor;
    dstNode.style.borderColor = computed.borderColor;
    dstNode.style.fontFamily = computed.fontFamily;
    dstNode.style.fontSize = computed.fontSize;
    dstNode.style.fontWeight = computed.fontWeight;
    dstNode.style.fontStyle = computed.fontStyle;
    if (!isInlineCode) {
      dstNode.style.lineHeight = computed.lineHeight;
    }
    dstNode.style.letterSpacing = computed.letterSpacing;
    dstNode.style.textAlign = computed.textAlign;
    dstNode.style.whiteSpace = computed.whiteSpace;
    dstNode.style.overflowWrap = computed.overflowWrap;
    dstNode.style.wordBreak = computed.wordBreak;
  });
}

/**
 * html2canvas mis-paints `background-color` on inline code. Strip those
 * fills and draw absolute highlight rects from measured glyph boxes so the
 * gray chip stays centered on the text in the PDF.
 */
function bakeInlineCodeHighlights(root: HTMLElement, source: HTMLElement) {
  const sourceCodes = Array.from(source.querySelectorAll("code")).filter(
    (node) => node.closest("pre") === null,
  );
  const cloneCodes = Array.from(root.querySelectorAll("code")).filter(
    (node) => node.closest("pre") === null,
  );
  if (cloneCodes.length === 0) return;

  const backgrounds = sourceCodes.map((node) => {
    const bg = getComputedStyle(node).backgroundColor;
    return bg && bg !== "rgba(0, 0, 0, 0)" ? bg : "#edf2f4";
  });

  for (const node of cloneCodes) {
    const code = node as HTMLElement;
    code.style.backgroundColor = "transparent";
    code.style.backgroundImage = "none";
    code.style.boxShadow = "none";
    code.style.padding = "0";
    code.style.margin = "0";
    code.style.borderRadius = "0";
    code.style.display = "inline";
    code.style.lineHeight = "inherit";
    code.style.position = "relative";
    code.style.zIndex = "1";
  }

  void root.offsetHeight;
  const rootRect = root.getBoundingClientRect();

  cloneCodes.forEach((node, index) => {
    const code = node as HTMLElement;
    const background = backgrounds[index] ?? "#edf2f4";
    const range = document.createRange();
    range.selectNodeContents(code);
    const rects = Array.from(range.getClientRects()).filter(
      (rect) => rect.width > 0 && rect.height > 0,
    );

    for (const rect of rects) {
      const padX = Math.max(3, rect.height * 0.22);
      const padY = Math.max(1.5, rect.height * 0.14);
      const highlight = document.createElement("span");
      highlight.className = "pdf-code-highlight";
      highlight.setAttribute("aria-hidden", "true");
      Object.assign(highlight.style, {
        position: "absolute",
        left: `${rect.left - rootRect.left - padX}px`,
        top: `${rect.top - rootRect.top - padY}px`,
        width: `${rect.width + padX * 2}px`,
        height: `${rect.height + padY * 2}px`,
        backgroundColor: background,
        borderRadius: "0.25rem",
        zIndex: "0",
        pointerEvents: "none",
        display: "block",
      });
      root.appendChild(highlight);
    }
  });
}

function createExportDocument(source: HTMLElement) {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: `${EXPORT_WIDTH_PX}px`,
    background: "#ffffff",
    zIndex: "40",
    pointerEvents: "none",
  });

  const viewport = document.createElement("div");
  Object.assign(viewport.style, {
    position: "relative",
    width: `${EXPORT_WIDTH_PX}px`,
    overflow: "hidden",
    background: "#ffffff",
  });

  const clone = source.cloneNode(true) as HTMLElement;
  clone.classList.add("markdown-body");
  Object.assign(clone.style, {
    position: "relative",
    left: "0",
    top: "0",
    width: `${EXPORT_WIDTH_PX}px`,
    maxWidth: `${EXPORT_WIDTH_PX}px`,
    margin: "0",
    padding: "32px 40px",
    borderRadius: "0",
    boxShadow: "none",
    overflow: "visible",
    background: "#ffffff",
    color: "#142028",
    height: "auto",
    maxHeight: "none",
  });

  paintCloneWithComputedStyles(source, clone);
  clone.style.background = "#ffffff";
  clone.style.color = "#142028";
  clone.style.overflow = "visible";
  clone.style.boxShadow = "none";
  clone.style.borderRadius = "0";
  clone.style.padding = "32px 40px";

  viewport.appendChild(clone);
  host.appendChild(viewport);
  document.body.appendChild(host);

  bakeInlineCodeHighlights(clone, source);

  return { host, viewport, clone };
}

/**
 * Collect line-box tops/bottoms inside an element, relative to `container`.
 * Used so oversized blocks (e.g. tall <pre>) break between lines, not through them.
 */
function getLineBoxes(
  element: HTMLElement,
  container: HTMLElement,
): { top: number; bottom: number }[] {
  const containerRect = container.getBoundingClientRect();
  const boxes: { top: number; bottom: number }[] = [];
  const seen = new Set<string>();

  const pushBox = (top: number, bottom: number) => {
    if (bottom - top < 1) return;
    const key = `${Math.round(top)}:${Math.round(bottom)}`;
    if (seen.has(key)) return;
    seen.add(key);
    boxes.push({ top, bottom });
  };

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const text = node.textContent ?? "";
    if (text.length > 0) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of Array.from(range.getClientRects())) {
        pushBox(
          rect.top - containerRect.top,
          rect.bottom - containerRect.top,
        );
      }
    }
    node = walker.nextNode();
  }

  // Fallback for elements without measurable text line boxes.
  if (boxes.length === 0) {
    const rect = element.getBoundingClientRect();
    pushBox(rect.top - containerRect.top, rect.bottom - containerRect.top);
  }

  boxes.sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  return boxes;
}

function findInternalPageBreak(
  element: HTMLElement,
  container: HTMLElement,
  pageStart: number,
  maxPageHeight: number,
): number {
  const limit = pageStart + maxPageHeight;
  const lines = getLineBoxes(element, container);
  const minProgress = Math.min(24, Math.floor(maxPageHeight * 0.15));

  // First line that does not fully fit on this page → start next page there.
  for (const line of lines) {
    if (line.bottom <= pageStart + 0.5) continue;
    if (line.bottom <= limit + 0.5) continue;
    if (line.top > pageStart + minProgress && line.top <= limit + 0.5) {
      return Math.max(pageStart + 1, Math.round(line.top));
    }
    break;
  }

  // Otherwise break after the last line that fully fits.
  let lastFittingBottom = pageStart;
  for (const line of lines) {
    if (line.bottom <= pageStart + 0.5) continue;
    if (line.bottom <= limit + 0.5) {
      lastFittingBottom = line.bottom;
      continue;
    }
    break;
  }

  if (lastFittingBottom > pageStart + minProgress) {
    return Math.round(lastFittingBottom);
  }

  // Single line taller than a page (or no usable boxes): hard slice.
  return Math.round(limit);
}

/**
 * Build page start offsets that snap to block and line boundaries so
 * content is not sliced through the middle of a line across pages.
 */
function getPageStartOffsets(container: HTMLElement, maxPageHeight: number) {
  const totalHeight = Math.max(container.scrollHeight, container.offsetHeight, 1);
  const children = Array.from(container.children).filter(
    (node) =>
      node instanceof HTMLElement &&
      !node.classList.contains("pdf-code-highlight"),
  ) as HTMLElement[];

  if (children.length === 0) {
    const offsets: number[] = [];
    for (let y = 0; y < totalHeight; y += maxPageHeight) offsets.push(y);
    return { offsets, totalHeight };
  }

  const containerRect = container.getBoundingClientRect();
  const offsets: number[] = [0];
  let pageStart = 0;

  for (const child of children) {
    const childRect = child.getBoundingClientRect();
    const top = childRect.top - containerRect.top;
    const marginBottom = Number.parseFloat(getComputedStyle(child).marginBottom) || 0;
    const bottom = childRect.bottom - containerRect.top + marginBottom;

    // Child fits on the current page
    if (bottom - pageStart <= maxPageHeight + 0.5) {
      continue;
    }

    // Start a new page at this block (keeps previous blocks fully on prior page)
    if (top > pageStart + 8 && top - pageStart <= maxPageHeight + 0.5) {
      offsets.push(Math.round(top));
      pageStart = Math.round(top);

      if (bottom - pageStart <= maxPageHeight + 0.5) {
        continue;
      }
    }

    // Oversized block: slice at line boundaries inside the block
    while (bottom - pageStart > maxPageHeight + 0.5) {
      const nextStart = findInternalPageBreak(
        child,
        container,
        pageStart,
        maxPageHeight,
      );
      if (nextStart <= pageStart) {
        pageStart += maxPageHeight;
      } else {
        pageStart = nextStart;
      }
      offsets.push(pageStart);
    }
  }

  return { offsets, totalHeight };
}


async function captureSlice(
  viewport: HTMLElement,
  clone: HTMLElement,
  offsetY: number,
  sliceHeight: number,
) {
  clone.style.position = "absolute";
  viewport.style.height = `${sliceHeight}px`;
  clone.style.top = `${-offsetY}px`;

  // Force layout before capture
  void viewport.offsetHeight;
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

  return html2canvas(viewport, {
    scale: CAPTURE_SCALE,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    logging: false,
    scrollX: 0,
    scrollY: 0,
    x: 0,
    y: 0,
    width: EXPORT_WIDTH_PX,
    height: sliceHeight,
    windowWidth: EXPORT_WIDTH_PX,
    windowHeight: sliceHeight,
  });
}

export async function downloadPreviewPdf(
  source: HTMLElement,
  filename: string,
  onProgress?: (progress: ExportProgress) => void,
) {
  onProgress?.({ phase: "preparing", current: 0, total: 0 });
  const { host, viewport, clone } = createExportDocument(source);

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));

    const contentWidthMm = A4_WIDTH_MM - MARGIN_MM * 2;
    const contentHeightMm = A4_HEIGHT_MM - MARGIN_MM * 2;
    const pxPerMm = EXPORT_WIDTH_PX / contentWidthMm;
    const pageHeightPx = Math.max(1, Math.floor(contentHeightMm * pxPerMm));

    // Measure with natural flow layout
    viewport.style.height = "auto";
    clone.style.position = "relative";
    clone.style.top = "0";
    void clone.offsetHeight;

    const { offsets, totalHeight } = getPageStartOffsets(clone, pageHeightPx);
    const totalPages = offsets.length;

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    for (let pageIndex = 0; pageIndex < offsets.length; pageIndex += 1) {
      const offsetY = offsets[pageIndex];
      const nextOffset = offsets[pageIndex + 1] ?? totalHeight;
      const sliceHeight = Math.max(1, nextOffset - offsetY);

      onProgress?.({
        phase: "rendering",
        current: pageIndex + 1,
        total: totalPages,
      });

      const canvas = await captureSlice(viewport, clone, offsetY, sliceHeight);

      if (!canvas.width || !canvas.height) {
        throw new Error("Failed to capture preview content");
      }

      const imgData = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
      const imgHeightMm = Math.min(contentHeightMm, sliceHeight / pxPerMm);

      if (pageIndex > 0) {
        pdf.addPage();
      }

      pdf.addImage(
        imgData,
        "JPEG",
        MARGIN_MM,
        MARGIN_MM,
        contentWidthMm,
        imgHeightMm,
        undefined,
        "FAST",
      );
    }

    onProgress?.({ phase: "saving", current: totalPages, total: totalPages });
    pdf.save(filename);
  } finally {
    host.remove();
  }
}
