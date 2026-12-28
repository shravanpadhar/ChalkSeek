import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "ChalkSeek: find the moment it was explained";

/** A drawing of the course strip. The marks are decoration, not a real result. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#F2F5F3", color: "#17211D" }}>
        <div style={{ fontSize: 40, color: "#1F4D3F" }}>ChalkSeek</div>
        <div style={{ fontSize: 84, lineHeight: 1.1, maxWidth: 900 }}>Find the moment it was explained.</div>
        <div style={{ display: "flex", gap: 6, height: 90 }}>
          {Array.from({ length: 23 }, (_, i) => (
            <div key={i} style={{ flex: 1, display: "flex", justifyContent: "center", background: "#FFFFFF", border: "2px solid #75857D" }}>
              {[5, 16, 17].includes(i) && <div style={{ width: 12, background: "#F2C94C" }} />}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
