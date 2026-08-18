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

    if (srcNode.closest("math")) return;

    const computed = getComputedStyle(srcNode);
    dstNode.style.color = computed.color;
    dstNode.style.backgroundColor =
      computed.backgroundColor === "rgba(0, 0, 0, 0)"
        ? "transparent"
        : computed.backgroundColor;
    dstNode.style.borderColor = computed.borderColor;
    dstNode.style.fontFamily = computed.fontFamily;
    dstNode.style.fontSize = computed.fontSize;
    dstNode.style.fontWeight = computed.fontWeight;
    dstNode.style.fontStyle = computed.fontStyle;
    dstNode.style.lineHeight = computed.lineHeight;
    dstNode.style.letterSpacing = computed.letterSpacing;
    dstNode.style.textAlign = computed.textAlign;
    dstNode.style.whiteSpace = computed.whiteSpace;
    dstNode.style.overflowWrap = computed.overflowWrap;
    dstNode.style.wordBreak = computed.wordBreak;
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

  return { host, viewport, clone };
}

/**
 * Build page start offsets that snap to block boundaries so lines
 * are not sliced in half across pages.
 */
function getPageStartOffsets(container: HTMLElement, maxPageHeight: number) {
  const totalHeight = Math.max(container.scrollHeight, container.offsetHeight, 1);
  const children = Array.from(container.children) as HTMLElement[];

  if (children.length === 0) {
    const offsets: number[] = [];
    for (let y = 0; y < totalHeight; y += maxPageHeight) offsets.push(y);
    return { offsets, totalHeight };
  }

  const offsets: number[] = [0];
  let pageStart = 0;

  for (const child of children) {
    const top = child.offsetTop;
    const bottom =
      top +
      child.offsetHeight +
      (Number.parseFloat(getComputedStyle(child).marginBottom) || 0);

    // Child fits on the current page
    if (bottom - pageStart <= maxPageHeight) {
      continue;
    }

    // Start a new page at this block (keeps previous blocks fully on prior page)
    if (top > pageStart && top - pageStart > 8) {
      offsets.push(top);
      pageStart = top;
    }

    // Oversized block: hard-slice remaining height into page-sized chunks
    while (bottom - pageStart > maxPageHeight) {
      pageStart += maxPageHeight;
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
