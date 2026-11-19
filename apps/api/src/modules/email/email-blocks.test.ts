import { describe, expect, it } from "vitest";
import { blocksToEmailContent } from "./email-blocks.js";

describe("email blocks renderer", () => {
  it("renders safe html/text and always includes unsubscribe", () => {
    const out = blocksToEmailContent([
      { id: "1", type: "heading", text: "Hello <script>" },
      { id: "2", type: "text", text: "Body" },
      { id: "3", type: "button", label: "Go", href: "https://example.com" },
      { id: "4", type: "button", label: "Bad", href: "javascript:alert(1)" },
      { id: "5", type: "divider" },
    ]);
    expect(out.htmlContent).toContain("Hello &lt;script&gt;");
    expect(out.htmlContent).not.toContain("javascript:");
    expect(out.htmlContent).toContain("{{unsubscribe_url}}");
    expect(out.textContent).toContain("Unsubscribe: {{unsubscribe_url}}");
    expect(out.htmlContent).toContain("https://example.com");
  });
});
