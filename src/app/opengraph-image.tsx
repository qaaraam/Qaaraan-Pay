import { ImageResponse } from "next/og";

// The picture shown when a link to the site is shared (WhatsApp, Facebook, X, LinkedIn). Drawn in code, no file to keep.
export const alt = "Qaaraan Pay: save together, see every pound";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0b1f4d", color: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 36, background: "#2f6fed", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 700 }}>£</div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>Qaaraan Pay</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>Save together. See every pound.</div>
          <div style={{ fontSize: 34, color: "#c9d8ff", lineHeight: 1.3 }}>Group savings for families, mosques and friends. The money stays in your group&apos;s own bank account.</div>
        </div>
        <div style={{ display: "flex", gap: 40, fontSize: 28, color: "#f5b942" }}>
          <div>English and Somali</div>
          <div>www.qaaraanpay.com</div>
        </div>
      </div>
    ),
    size,
  );
}
