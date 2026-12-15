import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

const PRIVATE_DISALLOW_PATHS = [
  "/api/auth/",
  "/api/billing/",
  "/api/voice/",
  "/api/onboarding",
  "/api/lessons/",
  "/api/review",
  "/api/roleplay/",
  "/api/exercises/",
  "/api/jobs/",
  "/dashboard",
  "/onboarding",
  "/review",
  "/billing",
];

const PUBLIC_ALLOW_PATHS = [
  "/",
  "/about",
  "/contact",
  "/privacy",
  "/learn",
  "/learn/1",
  "/learn/2",
  "/kana",
  "/suggestions",
  "/llms.txt",
  "/llms-full.txt",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "PerplexityBot",
          "ClaudeBot",
          "Claude-SearchBot",
          "Google-Extended",
          "Applebot",
          "Applebot-Extended",
          "anthropic-ai",
        ],
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_DISALLOW_PATHS,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
