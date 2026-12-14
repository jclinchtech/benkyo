import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Noto_Sans_JP, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { PwaRegister } from "@/components/PwaRegister";
import { getActiveUserSession } from "@/lib/auth/session";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const notoSansJp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-jp",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BENKYO Shimatsu - 60-Day Japanese Beginner LMS",
  description:
    "Structured 60-day Japanese beginner LMS combining voice, parallel kana/kanji script training, bounded AI roleplay Q&A, and FSRS spaced repetition.",
  icons: {
    icon: "/images/benkyo-sun-mark.png",
    apple: "/images/benkyo-sun-mark.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getActiveUserSession();

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${newsreader.variable} ${notoSansJp.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-[#1e3a5f] selection:text-white">
        <PwaRegister />
        <AppShell sessionSummary={session ? { name: session.name, role: session.role } : null}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
