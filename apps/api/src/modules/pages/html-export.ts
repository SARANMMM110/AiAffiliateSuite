import type { PageDocument, PageElement } from "@aas/shared";
import { escapeHtml, sanitizeUserHtml } from "../../utils/sanitize.js";

function styleAttr(el: PageElement): string {
  const s = el.style ?? {};
  const parts: string[] = [];
  if (s.marginTop != null) parts.push(`margin-top:${s.marginTop}px`);
  if (s.marginBottom != null) parts.push(`margin-bottom:${s.marginBottom}px`);
  if (s.padding != null) parts.push(`padding:${s.padding}px`);
  if (s.textAlign) parts.push(`text-align:${s.textAlign}`);
  if (s.backgroundColor) parts.push(`background:${s.backgroundColor}`);
  if (s.color) parts.push(`color:${s.color}`);
  if (s.borderRadius != null) parts.push(`border-radius:${s.borderRadius}px`);
  if (s.fontSize != null) parts.push(`font-size:${s.fontSize}px`);
  if (s.fontWeight) parts.push(`font-weight:${s.fontWeight}`);
  if (s.widthPercent != null) parts.push(`width:${s.widthPercent}%`);
  return parts.length ? ` style="${parts.join(";")}"` : "";
}

function renderElement(el: PageElement): string {
  const wrap = (inner: string) =>
    `<div class="el el-${el.type}"${styleAttr(el)}>${inner}</div>`;

  switch (el.type) {
    case "image":
      return wrap(
        el.props.src
          ? `<img src="${escapeHtml(el.props.src)}" alt="${escapeHtml(el.props.alt)}" style="max-width:100%;height:auto;border-radius:12px;" />`
          : "",
      );
    case "text": {
      const tag =
        el.props.variant === "heading"
          ? "h1"
          : el.props.variant === "subheading"
            ? "h2"
            : "p";
      return wrap(
        `<${tag}>${escapeHtml(el.props.content).replaceAll("\n", "<br/>")}</${tag}>`,
      );
    }
    case "button": {
      const variant = el.props.variant ?? "primary";
      const btnClass =
        variant === "secondary"
          ? "btn btn-secondary"
          : variant === "ghost"
            ? "btn btn-ghost"
            : "btn btn-primary";
      return wrap(
        `<a class="${btnClass}" href="${escapeHtml(el.props.href)}"${el.props.openInNewTab ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(el.props.label)}</a>`,
      );
    }
    case "countdown":
      return wrap(
        `<div class="countdown" data-ends-at="${escapeHtml(el.props.endsAt ?? "")}"><strong>${escapeHtml(el.props.label)}</strong><div class="countdown-value" data-role="countdown-value">Loading…</div></div>`,
      );
    case "rating":
      return wrap(
        `<div class="rating"><strong>${escapeHtml(String(el.props.score))}/${escapeHtml(String(el.props.max))}</strong> · ${escapeHtml(el.props.label)}${el.props.reviewCount ? ` · ${el.props.reviewCount} reviews` : ""}</div>`,
      );
    case "video":
      return wrap(
        el.props.src
          ? `<video controls playsinline style="width:100%;border-radius:12px;"${el.props.poster ? ` poster="${escapeHtml(el.props.poster)}"` : ""} src="${escapeHtml(el.props.src)}"></video>`
          : "",
      );
    case "bonus":
      return wrap(
        `<div class="bonus"><div class="bonus-head"><h3>${escapeHtml(el.props.title)}</h3>${el.props.valueLabel ? `<span class="bonus-value">${escapeHtml(el.props.valueLabel)}</span>` : ""}</div><p>${escapeHtml(el.props.description)}</p>${el.props.imageSrc ? `<img src="${escapeHtml(el.props.imageSrc)}" alt="" style="max-width:100%;" />` : ""}</div>`,
      );
    case "spacer":
      return wrap(
        `<div class="spacer" style="height:${Math.min(240, Math.max(8, el.props.height ?? 32))}px" aria-hidden="true"></div>`,
      );
    case "divider":
      return wrap(
        el.props.label
          ? `<div class="divider"><span>${escapeHtml(el.props.label)}</span></div>`
          : `<hr class="divider-line" />`,
      );
    case "testimonial":
      return wrap(
        `<figure class="testimonial"><blockquote>${escapeHtml(el.props.quote)}</blockquote><figcaption><strong>${escapeHtml(el.props.author)}</strong>${el.props.role ? ` · ${escapeHtml(el.props.role)}` : ""}</figcaption></figure>`,
      );
    case "features":
      return wrap(
        `<div class="features"><h3>${escapeHtml(el.props.title)}</h3><ul>${el.props.items
          .map(
            (item) =>
              `<li><strong>${escapeHtml(item.title)}</strong>${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}</li>`,
          )
          .join("")}</ul></div>`,
      );
    case "faq":
      return wrap(
        `<div class="faq"><h3>${escapeHtml(el.props.title)}</h3>${el.props.items
          .map(
            (item) =>
              `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`,
          )
          .join("")}</div>`,
      );
    case "guarantee":
      return wrap(
        `<div class="guarantee"><h3>${escapeHtml(el.props.title)}</h3><p>${escapeHtml(el.props.description)}</p></div>`,
      );
    case "optin":
      return wrap(
        `<form class="optin" onsubmit="return false;"><h3>${escapeHtml(el.props.heading)}</h3><input type="email" placeholder="${escapeHtml(el.props.placeholder)}" disabled /><button type="button" disabled>${escapeHtml(el.props.buttonLabel)}</button><p class="hint">Form submission is disabled in exported HTML.</p></form>`,
      );
    case "html":
      return wrap(
        `<div class="custom-html">${sanitizeUserHtml(el.props.html)}</div>`,
      );
    default:
      return "";
  }
}

function buildPageCss(input: {
  document: PageDocument;
}): { accent: string; css: string; overlay: number; borderW: number; borderColor: string; customCss: string; bgUrl: string } {
  const { settings } = input.document;
  const bgUrl = settings.backgroundUrl?.trim() ?? "";
  const overlay = Math.min(100, Math.max(0, settings.overlayOpacity ?? 0)) / 100;
  const borderW = settings.borderThickness ?? 0;
  const borderColor = settings.borderColor ?? "#ffffff";
  const customCss = settings.customCss?.trim() ?? "";
  const accent = settings.accentColor?.trim() || "#2f6bff";

  const css = `
    .aas-landing { color-scheme: light; --accent:${escapeHtml(accent)}; margin:0; font-family: "Plus Jakarta Sans", system-ui, -apple-system, Segoe UI, sans-serif; background:${escapeHtml(settings.backgroundColor)}; color:#1c1917; position:relative; min-height:60vh; }
    .aas-landing .bg-frame { position:absolute; inset:0; width:100%; height:100%; border:0; pointer-events:none; z-index:0; opacity:.85; }
    .aas-landing .bg-overlay { position:absolute; inset:0; z-index:1; background:rgba(0,0,0,${overlay}); pointer-events:none; }
    .aas-landing .page { position:relative; z-index:2; max-width:${settings.containerMaxWidth}px; margin:0 auto; padding:${settings.containerPadding}px; background:${escapeHtml(settings.containerBackground)}; border-radius:${settings.containerRadius}px; border:${borderW}px solid ${escapeHtml(borderColor)}; }
    .aas-landing .btn { display:inline-block; text-decoration:none; padding:12px 20px; border-radius:999px; font-weight:600; }
    .aas-landing .btn-primary { background:var(--accent); color:#fff; }
    .aas-landing .btn-secondary { background:#fff; color:#1c1917; border:1px solid #ddd5cb; }
    .aas-landing .btn-ghost { background:#e8efff; color:var(--accent); }
    .aas-landing .bonus-head { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .aas-landing .bonus-value { display:inline-block; background:#e8efff; color:var(--accent); border-radius:999px; padding:2px 10px; font-size:11px; font-weight:600; }
    .aas-landing .divider { display:flex; align-items:center; gap:12px; color:#57534e; font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:.08em; }
    .aas-landing .divider::before, .aas-landing .divider::after { content:""; flex:1; height:1px; background:#ddd5cb; }
    .aas-landing .divider-line { border:0; border-top:1px solid #ddd5cb; margin:12px 0; }
    .aas-landing .testimonial { margin:0; padding:20px; border:1px solid #ddd5cb; border-radius:20px; background:#fff; }
    .aas-landing .testimonial blockquote { margin:0 0 12px; font-size:1.05rem; line-height:1.55; }
    .aas-landing .features ul { list-style:none; padding:0; margin:0; display:grid; gap:12px; }
    .aas-landing .features li { border:1px solid #ddd5cb; border-radius:16px; padding:14px; background:#f3f0eb; }
    .aas-landing .faq details { border:1px solid #ddd5cb; border-radius:16px; padding:14px; margin:0 0 10px; background:#fff; }
    .aas-landing .faq summary { cursor:pointer; font-weight:600; }
    .aas-landing .guarantee { text-align:center; border:1px solid #bbf7d0; border-radius:20px; padding:20px; background:#f0fdf4; }
    .aas-landing .hero-meta { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:8px; margin-bottom:16px; }
    .aas-landing .eyebrow { font-size:11px; font-weight:600; letter-spacing:.14em; text-transform:uppercase; color:var(--accent); }
    .aas-landing .hero-badge { display:inline-block; border:1px solid color-mix(in srgb, var(--accent) 20%, transparent); background:#e8efff; color:var(--accent); border-radius:999px; padding:2px 10px; font-size:11px; font-weight:600; }
    .aas-landing .optin input { width:100%; max-width:320px; padding:10px 12px; border:1px solid #ddd5cb; border-radius:12px; margin:8px 0; background:#fff; color:#1c1917; }
    .aas-landing .optin button { background:var(--accent); color:#fff; border:0; border-radius:12px; padding:10px 16px; }
    .aas-landing .hint { font-size:12px; opacity:.7; }
    .aas-landing .countdown-value { font-variant-numeric: tabular-nums; margin-top:6px; font-weight:600; }
    .aas-landing h1,.aas-landing h2,.aas-landing h3,.aas-landing p { margin:0 0 .6rem; }
    @media (max-width: 640px) {
      .aas-landing .page { border-radius:0; max-width:100% !important; }
    }
    ${customCss.replace(/<\/style/gi, "<\\/style")}
  `;

  return { accent, css, overlay, borderW, borderColor, customCss, bgUrl };
}

function buildPageBody(input: { document: PageDocument }): string {
  const { settings, elements } = input.document;
  const sorted = [...elements].sort((a, b) => a.order - b.order);
  const body = sorted.map(renderElement).join("\n");
  return `
  ${settings.eyebrow || settings.heroBadge ? `<div class="hero-meta">${settings.eyebrow ? `<span class="eyebrow">${escapeHtml(settings.eyebrow)}</span>` : ""}${settings.heroBadge ? `<span class="hero-badge">${escapeHtml(settings.heroBadge)}</span>` : ""}</div>` : ""}
${body}`;
}

const COUNTDOWN_SCRIPT = `<script>
  (function () {
    function tick() {
      document.querySelectorAll(".aas-landing .countdown[data-ends-at]").forEach(function (node) {
        var ends = Date.parse(node.getAttribute("data-ends-at") || "");
        var value = node.querySelector('[data-role="countdown-value"]');
        if (!value) return;
        if (!isFinite(ends)) {
          value.textContent = "Set an end time";
          return;
        }
        var remaining = Math.max(0, ends - Date.now());
        var days = Math.floor(remaining / 86400000);
        var hours = Math.floor((remaining % 86400000) / 3600000);
        var minutes = Math.floor((remaining % 3600000) / 60000);
        var seconds = Math.floor((remaining % 60000) / 1000);
        value.textContent = days + "d " + hours + "h " + minutes + "m " + seconds + "s" + (remaining === 0 ? " · ended" : "");
      });
    }
    tick();
    setInterval(tick, 1000);
  })();
  </script>`;

/** Self-contained HTML fragment for WordPress page content. */
export function renderPageHtmlForWordpress(input: {
  title: string;
  document: PageDocument;
}): string {
  const { css, bgUrl } = buildPageCss(input);
  const body = buildPageBody(input);
  return `<div class="aas-landing">
<style>${css}</style>
  ${bgUrl ? `<iframe class="bg-frame" src="${escapeHtml(bgUrl)}" sandbox title="Background"></iframe><div class="bg-overlay"></div>` : ""}
  <main class="page">
${body}
  </main>
  ${COUNTDOWN_SCRIPT}
</div>`;
}

export function renderPageHtmlDocument(input: {
  title: string;
  document: PageDocument;
}): string {
  const { settings } = input.document;
  const { css, bgUrl } = buildPageCss(input);
  const body = buildPageBody(input);

  const seoTitle = settings.seoTitle?.trim() || input.title;
  const seoDescription = settings.seoDescription?.trim() ?? "";
  const seoKeywords = settings.seoKeywords?.trim() ?? "";
  const ogImage = settings.ogImage?.trim() ?? "";
  const favicon = settings.faviconUrl?.trim() ?? "";
  const canonical = settings.canonicalUrl?.trim() ?? "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(seoTitle)}</title>
  ${seoDescription ? `<meta name="description" content="${escapeHtml(seoDescription)}" />` : ""}
  ${seoKeywords ? `<meta name="keywords" content="${escapeHtml(seoKeywords)}" />` : ""}
  ${settings.noIndex ? `<meta name="robots" content="noindex,nofollow" />` : ""}
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" />` : ""}
  ${favicon ? `<link rel="icon" href="${escapeHtml(favicon)}" />` : ""}
  ${ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />` : ""}
  <meta property="og:title" content="${escapeHtml(seoTitle)}" />
  ${seoDescription ? `<meta property="og:description" content="${escapeHtml(seoDescription)}" />` : ""}
  <style>
    body { margin:0; }
    ${css.replaceAll(".aas-landing ", "").replace(".aas-landing {", "body {").replaceAll(".aas-landing.", ".")}
  </style>
</head>
<body class="aas-landing">
  ${bgUrl ? `<iframe class="bg-frame" src="${escapeHtml(bgUrl)}" sandbox title="Background"></iframe><div class="bg-overlay"></div>` : ""}
  <main class="page">
${body}
  </main>
  ${COUNTDOWN_SCRIPT}
</body>
</html>`;
}
