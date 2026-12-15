import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  buildHomeJsonLd,
  resolveMarkdownForPath,
  SITE_URL,
  wantsMarkdownResponse,
} from "@/lib/seo/site";

describe("SEO & AI agentic discovery metadata", () => {
  it("generates robots.txt rules allowing public discovery and protecting private routes", () => {
    const config = robots();
    expect(config.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(config.host).toBe(SITE_URL);
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    expect(rules.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(rules)).toContain("OAI-SearchBot");
    expect(JSON.stringify(rules)).toContain("Googlebot");
    expect(JSON.stringify(rules)).toContain("/api/auth/");
    expect(JSON.stringify(rules)).toContain("/dashboard");
  });

  it("generates an XML sitemap with canonical public trust and lesson preview routes", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/learn`);
    expect(urls).toContain(`${SITE_URL}/learn/1`);
    expect(urls).toContain(`${SITE_URL}/learn/2`);
    expect(urls).toContain(`${SITE_URL}/kana`);
    expect(urls).toContain(`${SITE_URL}/about`);
    expect(urls).toContain(`${SITE_URL}/contact`);
    expect(urls).toContain(`${SITE_URL}/privacy`);
    expect(urls).toContain(`${SITE_URL}/suggestions`);
  });

  it("produces complete Organization, WebSite, WebApplication, and Course JSON-LD without em-dashes", () => {
    const jsonLd = buildHomeJsonLd();
    const serialized = JSON.stringify(jsonLd);
    expect(serialized).not.toContain("\u2014");
    expect(serialized).toContain("Jclinch Technologies LTD");
    expect(serialized).toContain("info@jclinchtech.com");
    expect(serialized).toContain("PostalAddress");
    expect(serialized).toContain("Lagos");
    expect(serialized).toContain("Course");
    expect(serialized).toContain("Guren AI");
  });

  it("detects Markdown Accept negotiation accurately while leaving standard HTML requests intact", () => {
    expect(wantsMarkdownResponse("text/markdown")).toBe(true);
    expect(wantsMarkdownResponse("text/markdown, text/html;q=0.8")).toBe(true);
    expect(wantsMarkdownResponse("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(
      false
    );
    expect(wantsMarkdownResponse("text/html, text/markdown;q=0.5")).toBe(false);
    expect(wantsMarkdownResponse(null)).toBe(false);
  });

  it("returns 200 Markdown for public routes and 404 Markdown with discovery links for missing routes", () => {
    const home = resolveMarkdownForPath("/");
    expect(home.status).toBe(200);
    expect(home.body).toContain("BENKYO Shimatsu");
    expect(home.body).toContain("/llms.txt");

    const missing = resolveMarkdownForPath("/__ora-404-probe-nonexistent");
    expect(missing.status).toBe(404);
    expect(missing.body.length).toBeGreaterThan(20);
    expect(missing.body).toContain("/llms.txt");
    expect(missing.body).toContain("/sitemap.xml");
  });

  it("ships valid public/llms.txt and public/llms-full.txt with When to Use guidance and zero em-dashes", () => {
    const llmsTxt = fs.readFileSync(path.join(process.cwd(), "public", "llms.txt"), "utf8");
    const llmsFull = fs.readFileSync(path.join(process.cwd(), "public", "llms-full.txt"), "utf8");

    expect(llmsTxt).toContain("## When to Use This");
    expect(llmsTxt).toContain("Guren");
    expect(llmsTxt).toContain("https://benkyo.jclinchtech.com/about");
    expect(llmsTxt).not.toContain("\u2014");
    expect(llmsFull).not.toContain("\u2014");
  });
});
