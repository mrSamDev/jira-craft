import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adfToText } from "./adf.js";

describe("adfToText", () => {
  it("converts a simple paragraph", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Hello world" }],
        },
      ],
    };
    assert.equal(adfToText(adf), "Hello world");
  });

  it("converts multiple paragraphs", () => {
    const adf = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "First para" }] },
        { type: "paragraph", content: [{ type: "text", text: "Second para" }] },
      ],
    };
    assert.equal(adfToText(adf), "First para\n\nSecond para");
  });

  it("converts headings with level", () => {
    const adf = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Subheading" }] },
      ],
    };
    assert.equal(adfToText(adf), "## Subheading");
  });

  it("converts bullet list", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "bulletList",
          content: [
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Item one" }] }] },
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Item two" }] }] },
          ],
        },
      ],
    };
    assert.equal(adfToText(adf), "- Item one\n- Item two");
  });

  it("converts ordered list", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "orderedList",
          content: [
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "First" }] }] },
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Second" }] }] },
          ],
        },
      ],
    };
    assert.equal(adfToText(adf), "- First\n- Second");
  });

  it("converts code block with language", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "codeBlock",
          attrs: { language: "typescript" },
          content: [{ type: "text", text: "const x = 1;" }],
        },
      ],
    };
    assert.equal(adfToText(adf), "```typescript\nconst x = 1;\n```");
  });

  it("converts blockquote", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "blockquote",
          content: [{ type: "paragraph", content: [{ type: "text", text: "A wise quote" }] }],
        },
      ],
    };
    assert.equal(adfToText(adf), "> A wise quote");
  });

  it("returns empty string for null/undefined", () => {
    assert.equal(adfToText(null), "");
    assert.equal(adfToText(undefined), "");
  });

  it("throws on unknown node type", () => {
    const adf = {
      type: "doc",
      content: [{ type: "unknownNodeType", content: [] }],
    };
    assert.throws(() => adfToText(adf), /Unsupported ADF node type: "unknownNodeType"/);
  });

  it("converts hardBreak to newline", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Line one" },
            { type: "hardBreak" },
            { type: "text", text: "Line two" },
          ],
        },
      ],
    };
    assert.equal(adfToText(adf), "Line one\nLine two");
  });

  it("converts mention", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "mention", attrs: { text: "jdoe" } }, { type: "text", text: " please review" }],
        },
      ],
    };
    assert.equal(adfToText(adf), "@jdoe please review");
  });

  it("converts inlineCard (ignores content)", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "inlineCard", content: [{ type: "text", text: "link text" }] }],
        },
      ],
    };
    assert.equal(adfToText(adf), "link text");
  });
});
