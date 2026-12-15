import { ImageResponse } from "next/og";

export const alt = "BENKYO Shimatsu - 60-Day Beginner Japanese Learning App & Guren AI";
export const size = {
  width: 1200,
  height: 630,
};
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
          padding: "56px 64px",
          backgroundColor: "#141E25",
          color: "#FAF8F4",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "999px",
                backgroundColor: "#C94A38",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FAF8F4",
                fontSize: "26px",
                fontWeight: 800,
              }}
            >
              日
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "0.06em" }}>
                BENKYO Shimatsu
              </span>
              <span style={{ fontSize: "16px", color: "#D6CBBF" }}>
                benkyo.jclinchtech.com
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#C94A38",
              color: "#FFFFFF",
              padding: "10px 20px",
              borderRadius: "999px",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            Days 1 & 2 Free - No Sign-Up
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div style={{ fontSize: "66px", fontWeight: 800, lineHeight: 1.06 }}>
            Learn Japanese, day by day.
          </div>
          <div style={{ fontSize: "28px", color: "#E6DDD2", lineHeight: 1.4 }}>
            Clear Japanese audio, guided Kana Lab stroke writing, Smart Memory Review, and Guren AI conversation practice across 60 daily lessons.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #2D3E4A",
            paddingTop: "22px",
            fontSize: "20px",
            color: "#C4CDD5",
          }}
        >
          <span>Listen & Speak  |  Read & Write  |  Practice with Guren AI</span>
          <span style={{ color: "#E46B54", fontWeight: 700 }}>Jclinch Technologies LTD</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
