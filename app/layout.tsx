import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Noto_Sans_JP, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { PwaRegister } from "@/components/PwaRegister";
import { resolveUserResumeLesson } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import {
  BRAND_NAME,
  CORE_KEYWORDS,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  ORG_LEGAL_NAME,
  SITE_URL,
  buildAbsoluteUrl,
} from "@/lib/seo/site";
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
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${BRAND_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  keywords: CORE_KEYWORDS,
  authors: [{ name: ORG_LEGAL_NAME, url: "https://jclinchtech.com" }],
  creator: ORG_LEGAL_NAME,
  publisher: ORG_LEGAL_NAME,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: BRAND_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    locale: "en_US",
    images: [
      {
        url: buildAbsoluteUrl("/opengraph-image"),
        width: 1200,
        height: 630,
        alt: "BENKYO Shimatsu - 60-Day Beginner Japanese Learning App & Guren AI",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [buildAbsoluteUrl("/opengraph-image")],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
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
  let activeLesson: { dayNumber: number; title: string } | null = null;
  if (session?.accountStatus === "active") {
    try {
      const resume = await resolveUserResumeLesson(session.userId, session.placementDay ?? 1);
      activeLesson = { dayNumber: resume.dayNumber, title: resume.title };
    } catch {
      activeLesson = null;
    }
  }

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${newsreader.variable} ${notoSansJp.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-[#1e3a5f] selection:text-white">
        <PwaRegister activeLesson={activeLesson} />
        <AppShell sessionSummary={session ? { name: session.name, role: session.role } : null}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
