import { describe, expect, it } from "vitest";
import {
  createSuggestionSchema,
  sanitizePagePath,
  sanitizeSuggestionText,
  SUGGESTION_CATEGORIES,
  SUGGESTION_STATUSES,
  updateSuggestionStatusSchema,
} from "@/lib/suggestions/shared";

describe("suggestion box validation and sanitization", () => {
  it("validates valid learner suggestions and rejects short payloads", () => {
    expect(
      createSuggestionSchema.safeParse({
        category: "feature",
        title: "Add pitch accent marks",
        details: "Showing high/low pitch accent bars on vocabulary cards would help listening.",
        pagePath: "/learn/3",
      }).success
    ).toBe(true);

    expect(
      createSuggestionSchema.safeParse({
        category: "feature",
        title: "Hi",
        details: "Too short",
      }).success
    ).toBe(false);
  });

  it("strips angle brackets and constrains page paths cleanly", () => {
    expect(sanitizeSuggestionText("  Add <script>kanji</script> stroke hints  ")).toBe(
      "Add scriptkanji/script stroke hints"
    );
    expect(sanitizePagePath("/learn/12")).toBe("/learn/12");
    expect(sanitizePagePath("https://evil.example/phish")).toBe("/");
  });

  it("validates admin suggestion triage statuses and categories", () => {
    expect(SUGGESTION_CATEGORIES).toContain("lesson_content");
    expect(SUGGESTION_STATUSES).toEqual(["new", "planned", "added", "archived"]);
    expect(
      updateSuggestionStatusSchema.safeParse({
        suggestionId: "sug_1234",
        status: "planned",
        adminNote: "Queued for Module 2 update.",
      }).success
    ).toBe(true);
  });
});
