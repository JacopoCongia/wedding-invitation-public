import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const GOOGLE_FONTS = /fonts\.(googleapis|gstatic)\.com/i;
const TEXT_FILE = /\.(css|html|js|json|svg|toml|ts|tsx|txt)$/;

const read = (path: string) => readFileSync(path, "utf8");

const listFiles = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) =>
    join(folder, file),
  );

const fontFaces = read("src/fonts/fonts.css").match(/@font-face\s*{[^}]*}/g)!;
// The fonts downloaded from the site, without the fallbacks found on the device
const webFonts = fontFaces.filter((face) => face.includes("url("));
const getFontFile = (face: string) =>
  join("src/fonts", face.match(/url\("(.+?)"\)/)![1]);

describe("fonts", () => {
  it("never come from Google", () => {
    const files = [
      "index.html",
      "vite.config.ts",
      "netlify.toml",
      ...listFiles("src"),
      ...listFiles("public"),
    ].filter((file) => TEXT_FILE.test(file));

    expect(files).toContain(join("src", "index.css"));
    expect(files.filter((file) => GOOGLE_FONTS.test(read(file)))).toEqual([]);
  });

  it("are files of this site that hide the text while they load", () => {
    expect(webFonts.length).toBeGreaterThan(0);
    for (const face of webFonts) {
      expect(existsSync(getFontFile(face)), face).toBe(true);
      expect(face).toContain("font-display: block;");
    }
  });

  it("are preloaded from the same files the CSS uses", () => {
    const preloads = read("index.html").match(/<link\s[^>]*as="font"[^>]*>/g)!;
    const preloaded = preloads.map((link) => link.match(/href="\/(.+?)"/)![1]);

    expect(preloaded).toEqual([
      "src/fonts/montserrat-latin.woff2",
      "src/fonts/great-vibes-latin.woff2",
    ]);
    for (const file of preloaded) {
      expect(webFonts.map(getFontFile)).toContain(join(file));
    }
    // Without "crossorigin" the browser would download each font twice
    for (const link of preloads) {
      expect(link).toMatch(/rel="preload"/);
      expect(link).toMatch(/\bcrossorigin\b/);
    }
  });

  it("are published with their licenses", () => {
    for (const face of webFonts) {
      const family = face.match(/font-family: "(.+?)"/)![1];
      const license = `public/licenses/${family.toLowerCase().replaceAll(" ", "-")}-OFL.txt`;
      expect(read(license)).toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
  });
});
