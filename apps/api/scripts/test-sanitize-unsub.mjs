import sanitizeHtml from "sanitize-html";

const html =
  '<p>Hello</p>\n<hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />\n<p style="font-size:12px;color:#666;"><a href="{{unsubscribe_url}}">Unsubscribe</a></p>';

const out = sanitizeHtml(html, {
  allowedTags: [
    "a",
    "b",
    "br",
    "div",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "hr",
    "i",
    "img",
    "li",
    "ol",
    "p",
    "span",
    "strong",
    "table",
    "tbody",
    "td",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel", "style"],
    img: ["src", "alt", "width", "height", "style"],
    "*": ["style", "align", "width", "height", "bgcolor", "valign"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
});

console.log(out);
console.log({
  hasToken: out.includes("{{unsubscribe_url}}"),
  hasWord: /unsubscribe/i.test(out),
});
