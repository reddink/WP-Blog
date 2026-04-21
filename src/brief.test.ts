import { describe, expect, it } from "vitest";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { loadBrief } from "./brief.js";

async function withTempBrief(content: string, fn: (file: string) => Promise<void>) {
  const dir = await mkdtemp(path.join(tmpdir(), "wp-blog-brief-"));
  const file = path.join(dir, "brief.md");
  await writeFile(file, content, "utf8");
  try {
    await fn(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe("loadBrief", () => {
  it("parses a minimal valid brief", async () => {
    const md = `---
slug: my-post
working_title: My Post
---

Some notes.
`;
    await withTempBrief(md, async (file) => {
      const b = await loadBrief(file);
      expect(b.slug).toBe("my-post");
      expect(b.workingTitle).toBe("My Post");
      expect(b.notes).toBe("Some notes.");
      expect(b.links).toEqual([]);
      expect(b.mustMention).toEqual([]);
    });
  });

  it("rejects a non-kebab-case slug", async () => {
    const md = `---
slug: My_Post
working_title: My Post
---
`;
    await withTempBrief(md, async (file) => {
      await expect(loadBrief(file)).rejects.toThrow(/slug must be kebab-case/);
    });
  });

  it("rejects non-URL links", async () => {
    const md = `---
slug: my-post
working_title: My Post
links:
  - not-a-url
---
`;
    await withTempBrief(md, async (file) => {
      await expect(loadBrief(file)).rejects.toThrow();
    });
  });

  it("parses image_variant when present", async () => {
    const md = `---
slug: my-post
working_title: My Post
image_variant: colour
---
`;
    await withTempBrief(md, async (file) => {
      const b = await loadBrief(file);
      expect(b.imageVariant).toBe("colour");
    });
  });

  it("leaves imageVariant undefined when omitted (pipeline picks default)", async () => {
    const md = `---
slug: my-post
working_title: My Post
---
`;
    await withTempBrief(md, async (file) => {
      const b = await loadBrief(file);
      expect(b.imageVariant).toBeUndefined();
    });
  });

  it("rejects an invalid image_variant value", async () => {
    const md = `---
slug: my-post
working_title: My Post
image_variant: rainbow
---
`;
    await withTempBrief(md, async (file) => {
      await expect(loadBrief(file)).rejects.toThrow();
    });
  });

  it("parses eyebrow when present", async () => {
    const md = `---
slug: my-post
working_title: My Post
eyebrow: Release Notes
---
`;
    await withTempBrief(md, async (file) => {
      const b = await loadBrief(file);
      expect(b.eyebrow).toBe("Release Notes");
    });
  });

  it("rejects an empty or too-long eyebrow", async () => {
    const long = "x".repeat(50);
    const md = `---
slug: my-post
working_title: My Post
eyebrow: "${long}"
---
`;
    await withTempBrief(md, async (file) => {
      await expect(loadBrief(file)).rejects.toThrow();
    });
  });
});
