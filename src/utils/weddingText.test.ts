import { expect, test } from "vitest";
import { getWeddingText, parseContent } from "./weddingText";

const EMPTY = { it: {}, en: {} };

test("keeps what the couple wrote", () => {
  const content = {
    it: { us: "Ciao", picture_alt: "Noi" },
    en: { us: "Hi", gift: "Nothing" },
    picture_url: "https://example.com/us.jpg",
    picture_credit: "Zia Carla",
  };
  expect(parseContent(content)).toEqual(content);
});

test.each([undefined, null, "text", 3, [], ["us"], {}])(
  "%j instead of the content counts as empty",
  (value) => {
    expect(parseContent(value)).toEqual(EMPTY);
  },
);

test.each([null, 12, true, "", "  ", "\n", "\\n", ["Hi"], { text: "Hi" }])(
  "%j instead of a text counts as missing, and the rest stays",
  (value) => {
    const content = {
      it: { us: value, menu: "Pasta" },
      en: value,
      picture_url: value,
      picture_credit: value,
    };
    expect(parseContent(content)).toEqual({ it: { menu: "Pasta" }, en: {} });
  },
);

test("unknown fields are left out", () => {
  expect(parseContent({ it: { bank: "x" }, en: {}, fr: {}, x: 1 })).toEqual(
    EMPTY,
  );
});

test("prefers the page's language, then the other one", () => {
  const content = { it: { us: "Ciao", menu: "Pasta" }, en: { us: "Hi" } };
  expect(getWeddingText(content, "us", "en")).toEqual({
    paragraphs: ["Hi"],
    language: "en",
  });
  expect(getWeddingText(content, "menu", "en")).toEqual({
    paragraphs: ["Pasta"],
    language: "it",
  });
  expect(getWeddingText(content, "gift", "en")).toBeUndefined();
});

test("a line break, real or typed as \\n, starts a new paragraph", () => {
  const content = { it: { us: "Uno\\nDue \\n\\n Tre\n\nQuattro\\n" }, en: {} };
  expect(getWeddingText(content, "us", "it")?.paragraphs).toEqual([
    "Uno",
    "Due",
    "Tre",
    "Quattro",
  ]);
});
