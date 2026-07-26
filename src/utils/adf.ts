/**
 * Convert Atlassian Document Format (ADF) JSON to plain text.
 *
 * Handles the common node types found in Jira issue descriptions:
 * doc, paragraph, heading, bulletList, orderedList, listItem, text, codeBlock, blockquote.
 * Unknown node types throw a clear error so callers can report gaps.
 */

type AdfNode = {
  type: string;
  content?: AdfNode[];
  text?: string;
  attrs?: Record<string, unknown>;
};

function renderNode(node: AdfNode, level: number): string {
  switch (node.type) {
    case "doc":
      return (node.content ?? []).map((c) => renderNode(c, level)).join("\n\n");

    case "paragraph":
      return (node.content ?? []).map((c) => renderNode(c, level)).join("");

    case "heading": {
      const headingLevel = (node.attrs?.level as number) ?? 1;
      const prefix = "#".repeat(headingLevel);
      const text = (node.content ?? []).map((c) => renderNode(c, level)).join("");
      return `${prefix} ${text}`;
    }

    case "bulletList":
      return (node.content ?? []).map((c) => renderNode(c, level)).join("\n");

    case "orderedList":
      return (node.content ?? []).map((c) => renderNode(c, level)).join("\n");

    case "listItem": {
      const text = (node.content ?? []).map((c) => renderNode(c, level)).join("");
      return `- ${text}`;
    }

    case "text":
      return node.text ?? "";

    case "codeBlock": {
      const lang = node.attrs?.language ? (node.attrs.language as string) : "";
      const code = (node.content ?? []).map((c) => renderNode(c, level)).join("");
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }

    case "blockquote":
      return (node.content ?? [])
        .map((c) =>
          renderNode(c, level)
            .split("\n")
            .map((l) => `> ${l}`)
            .join("\n"),
        )
        .join("\n");

    case "hardBreak":
      return "\n";

    case "inlineCard":
      return (node.content ?? []).map((c) => renderNode(c, level)).join("");

    case "mention":
      return `@${node.attrs?.text ?? "unknown"}`;

    default:
      throw new Error(`Unsupported ADF node type: "${node.type}". Please report this.`);
  }
}

/**
 * Convert an ADF JSON object (the `fields.description` value from Jira API v3)
 * to a plain text string. Returns empty string if description is null/undefined.
 */
export function adfToText(adf: unknown): string {
  if (!adf) return "";
  return renderNode(adf as AdfNode, 0).trim();
}
