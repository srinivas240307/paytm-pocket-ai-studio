import { ImageResponse } from "next/og";

export const alt = "Paytm Pocket AI, a hackathon concept with simulated money";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        background: "#002970",
        color: "#ffffff",
      }}
    >
      <div style={{ fontSize: 80 }}>Paytm Pocket AI</div>
      <div style={{ fontSize: 40, color: "#00BAF2", marginTop: 20 }}>
        One Wallet. Multiple Pockets. Smarter Money.
      </div>
      <div style={{ fontSize: 28, marginTop: 60 }}>
        Hackathon Concept Prototype · Simulated Money
      </div>
    </div>,
    size,
  );
}
