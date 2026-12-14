import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BENKYO Shimatsu - 60-Day Japanese LMS",
    short_name: "BENKYO",
    description:
      "Structured 60-day Japanese beginner LMS combining voice, parallel kana/kanji, bounded AI roleplay Q&A, and FSRS spaced repetition.",
    start_url: "/learn",
    display: "standalone",
    background_color: "#faf8f4",
    theme_color: "#1e3a5f",
    icons: [
      {
        src: "/images/benkyo-sun-mark.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
