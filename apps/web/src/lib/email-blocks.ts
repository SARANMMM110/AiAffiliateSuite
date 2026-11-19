/**
 * Incremental visual email blocks → safe HTML/text.
 * Mirrors apps/api email-blocks; storage remains htmlContent/textContent.
 */

export type EmailBlock =
  | { id: string; type: "heading"; text: string }
  | { id: string; type: "text"; text: string }
  | { id: string; type: "button"; label: string; href: string }
  | { id: string; type: "image"; src: string; alt?: string }
  | { id: string; type: "divider" }
  | { id: string; type: "spacer"; height?: number }
  | { id: string; type: "link"; label: string; href: string };

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeHref(href: string): string | null {
  try {
    const u = new URL(href);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function newBlockId() {
  return `b_${Math.random().toString(36).slice(2, 10)}`;
}

export function blocksToEmailContent(blocks: EmailBlock[]): {
  htmlContent: string;
  textContent: string;
} {
  const htmlParts: string[] = [
    '<div style="font-family:Arial,sans-serif;line-height:1.5">',
  ];
  const textParts: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "heading":
        htmlParts.push(`<h2>${escapeHtml(block.text)}</h2>`);
        // Keep mustache vars case-sensitive for personalization validation.
        textParts.push(block.text, "");
        break;
      case "text":
        htmlParts.push(
          `<p>${escapeHtml(block.text).replaceAll("\n", "<br/>")}</p>`,
        );
        textParts.push(block.text, "");
        break;
      case "button": {
        const href = safeHref(block.href);
        if (!href) break;
        htmlParts.push(
          `<p><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 18px;background:#0f6b5c;color:#fff;text-decoration:none;border-radius:8px">${escapeHtml(block.label)}</a></p>`,
        );
        textParts.push(`${block.label}: ${href}`, "");
        break;
      }
      case "link": {
        const href = safeHref(block.href);
        if (!href) break;
        htmlParts.push(
          `<p><a href="${escapeHtml(href)}">${escapeHtml(block.label)}</a></p>`,
        );
        textParts.push(`${block.label}: ${href}`, "");
        break;
      }
      case "image": {
        const src = safeHref(block.src);
        if (!src) break;
        htmlParts.push(
          `<p><img src="${escapeHtml(src)}" alt="${escapeHtml(block.alt ?? "")}" style="max-width:100%;height:auto"/></p>`,
        );
        textParts.push(block.alt ? `[Image: ${block.alt}]` : "[Image]", "");
        break;
      }
      case "divider":
        htmlParts.push(
          '<hr style="border:none;border-top:1px solid #ddd;margin:16px 0"/>',
        );
        textParts.push("---", "");
        break;
      case "spacer":
        htmlParts.push(
          `<div style="height:${Math.min(Math.max(block.height ?? 24, 8), 120)}px"></div>`,
        );
        textParts.push("");
        break;
      default:
        break;
    }
  }

  htmlParts.push(
    '<p style="font-size:12px;color:#666"><a href="{{unsubscribe_url}}">Unsubscribe</a></p>',
  );
  htmlParts.push("</div>");
  textParts.push("", "Unsubscribe: {{unsubscribe_url}}");

  return {
    htmlContent: htmlParts.join("\n"),
    textContent: textParts.join("\n").trim(),
  };
}
