import type { MetadataRoute } from "next";
import { buildAbsoluteUrl } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-15T00:00:00Z");

  return [
    {
      url: buildAbsoluteUrl("/"),
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: buildAbsoluteUrl("/learn"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: buildAbsoluteUrl("/learn/1"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: buildAbsoluteUrl("/learn/2"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: buildAbsoluteUrl("/kana"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: buildAbsoluteUrl("/about"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: buildAbsoluteUrl("/contact"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: buildAbsoluteUrl("/privacy"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.65,
    },
    {
      url: buildAbsoluteUrl("/suggestions"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
}
