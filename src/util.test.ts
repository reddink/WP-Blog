import { describe, expect, it } from "vitest";
import { stripTags } from "./util.js";

describe("stripTags", () => {
  it("strips html tags", () => {
    expect(stripTags("<p>hello <b>world</b></p>")).toBe("hello world");
  });

  it("decodes the WP entities we see in practice", () => {
    expect(stripTags("Project Update &#8211; October &amp; November")).toBe(
      "Project Update – October & November",
    );
    expect(stripTags("a&#8217;s b&hellip;")).toBe("a's b…");
  });

  it("strips single emoji from text", () => {
    expect(stripTags("Major Progress 🚀 Ship it")).toBe("Major Progress Ship it");
  });

  it("strips compound emoji and variation selectors", () => {
    // family emoji = man + ZWJ + woman + ZWJ + girl + ZWJ + boy with FE0F variation selectors
    expect(stripTags("hello 👨‍👩‍👧‍👦 world")).toBe("hello world");
  });

  it("collapses orphaned colons/commas left by emoji removal", () => {
    // Real example from a Reddcoin post excerpt
    const input = "Major Achievements ⚠️ Significant Challenges: 🚀 Technical Progress: 💡 Bottom Line: September concludes";
    const out = stripTags(input);
    expect(out).not.toMatch(/  /); // no double spaces
    expect(out).toContain("Major Achievements Significant Challenges:");
    expect(out).toContain("Technical Progress:");
  });

  it("returns empty string for input that is only emoji + whitespace", () => {
    expect(stripTags(" 🎉 🚀 ")).toBe("");
  });
});
