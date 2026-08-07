import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";

export const alt = siteConfig.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(145deg, #eef2f4 0%, #dfe8eb 45%, #c9d9dc 100%)",
          color: "#142028",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 42,
            fontWeight: 700,
            letterSpacing: "-0.03em",
          }}
        >
          markdowntopdf
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              fontSize: 58,
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: 900,
            }}
          >
            Convert Markdown to PDF online
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "#5f6f7a",
              maxWidth: 820,
            }}
          >
            Free editor with live preview and one-click PDF export
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
