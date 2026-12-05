import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "StudyRavenAI: AI study partner for IGCSE and IB, Grades 8–12";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Share card with the raven logo. Built at deploy time, no runtime cost.
export default function OpengraphImage() {
  const logo = `data:image/png;base64,${readFileSync(join(process.cwd(), "public/brand/studyraven-logo.png")).toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#FCFCFA",
          color: "#0B0B0C",
          padding: "72px 80px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", maxWidth: 680 }}>
          <div style={{ fontSize: 40, fontWeight: 600 }}>StudyRavenAI</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Your AI study partner for IGCSE and IB.</div>
            <div style={{ fontSize: 30, color: "#3D3D40" }}>Mocks marked against the mark scheme, study plans and a college guide.</div>
          </div>
          <div style={{ fontSize: 26, color: "#1F4FD8" }}>studyravenai.com</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={380} height={380} alt="" />
      </div>
    ),
    size,
  );
}
