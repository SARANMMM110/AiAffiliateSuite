import * as cheerio from "cheerio";
import { env } from "../../config/env.js";
import { assertSafePublicHttpUrl } from "../../utils/ssrf.js";

export type ExtractedProduct = {
  url: string;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  notes: string[];
  fetched: boolean;
};

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

/** Keep enough page copy for accurate video scripts. */
const SUMMARY_MAX = 8_000;
/** Below this, treat the summary as too thin and enrich via readers. */
const MIN_USEFUL_SUMMARY = 500;

function absolutize(base: string, maybeRelative: string | undefined): string | null {
  if (!maybeRelative) return null;
  try {
    return new URL(maybeRelative, base).toString();
  } catch {
    return null;
  }
}

function cleanText(
  value: string | undefined | null,
  max = SUMMARY_MAX,
): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return cleaned.length ? cleaned.slice(0, max) : null;
}

/** Drop YAML frontmatter / Microlink metadata wrappers that pollute summaries. */
function stripReaderChrome(text: string | null | undefined): string | null {
  if (!text) return null;
  let body = text.trim();
  if (body.startsWith("---")) {
    const end = body.indexOf("\n---", 3);
    if (end !== -1) body = body.slice(end + 4).trim();
  }
  body = body
    .replace(/^Title:\s*.+$/im, "")
    .replace(/^URL Source:\s*.+$/im, "")
    .replace(/^Final URL:\s*.+$/im, "")
    .replace(/^Published Time:\s*.+$/im, "")
    .replace(/^Markdown Content:\s*/im, "")
    .replace(/^##\s*Table of Contents[\s\S]*?(?=^##\s|\n---\n|$)/gim, "")
    .replace(/^#{1,3}\s*(Shop|Quick Links|Footer|Menu|Navigation)\b[\s\S]*?(?=^#{1,3}\s|[^\n]*$)/gim, "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\*\s*\(Image\s+\d+:[^)]+\)\s*/gi, "")
    .replace(/\(Image\s+\d+:[^)]+\)/gi, "")
    .replace(/\[[^\]]*\]\((https?:[^)]+)\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Drop leading nav/link-farm lines before the first real heading/paragraph.
  const lines = body.split("\n");
  let start = 0;
  while (start < lines.length) {
    const line = lines[start]!.trim();
    if (!line) {
      start += 1;
      continue;
    }
    const isNavby =
      /^(\*|•|-)\s/.test(line) ||
      /^(product|features?|resources?|pricing|log in|get .+ free|request a demo)$/i.test(
        line,
      ) ||
      /^(see all|download the|agents,? rebuilt)/i.test(line);
    if (!isNavby) break;
    start += 1;
  }
  body = lines.slice(start).join("\n").trim();
  return cleanText(body);
}

function looksLikeBotWall(text: string | null | undefined): boolean {
  if (!text) return true;
  const t = text.toLowerCase();
  const signals = [
    "continue shopping",
    "conditions of use privacy policy",
    "enter the characters you see",
    "robot check",
    "captcha",
    "access denied",
    "pardon our interruption",
    "enable javascript",
    "please verify you are a human",
    "unusual traffic",
  ];
  const hits = signals.filter((s) => t.includes(s)).length;
  if (hits >= 1 && text.length < 1200) return true;
  if (hits >= 2) return true;
  // Microlink/nav-only shells with almost no product nouns
  if (
    text.length < 900 &&
    /table of contents|quick links|click the button below/i.test(text)
  ) {
    return true;
  }
  return false;
}

function titleQuality(title: string | null | undefined): number {
  if (!title) return 0;
  const t = title.trim();
  if (!t) return 0;
  const lower = t.toLowerCase();
  // Generic site names are useless for product identity.
  if (
    /^(amazon\.com|amazon|apple|google|walmart|target|ebay|etsy|shop|home|store)$/i.test(
      t,
    )
  ) {
    return 1;
  }
  if (/search results|page not found|access denied/i.test(lower)) return 1;
  let score = Math.min(t.length, 120);
  if (/\b(pro|kit|bundle|review|buy|official|premium)\b/i.test(t)) score += 15;
  if (t.split(/\s+/).length >= 3) score += 20;
  if (t.includes("|") || t.includes("–") || t.includes("-")) score += 5;
  return score;
}

function pickBetterTitle(
  a: string | null | undefined,
  b: string | null | undefined,
): string | null {
  const left = a?.trim() || "";
  const right = b?.trim() || "";
  if (!left) return right || null;
  if (!right) return left || null;
  return titleQuality(right) > titleQuality(left) ? right : left;
}

function descriptionQuality(text: string | null | undefined): number {
  if (!text || looksLikeBotWall(text)) return 0;
  const cleaned = stripReaderChrome(text) ?? "";
  if (cleaned.length < 80) return cleaned.length;
  let score = Math.min(cleaned.length, 4000);
  // Reward product-ish language.
  if (
    /\b(features?|benefits?|includes?|specs?|specifications|price|shipping|warranty|ingredients?)\b/i.test(
      cleaned,
    )
  ) {
    score += 400;
  }
  if (/^#{1,3}\s/m.test(cleaned) || /\n[-*•]\s/.test(cleaned)) score += 200;
  // Penalize nav chrome leftovers.
  if (/table of contents|quick links|footer|cookie settings/i.test(cleaned)) {
    score -= 300;
  }
  return Math.max(0, score);
}

function pickBetterDescription(
  a: string | null | undefined,
  b: string | null | undefined,
): string | null {
  const left = stripReaderChrome(a);
  const right = stripReaderChrome(b);
  if (!left) return right;
  if (!right) return left;
  return descriptionQuality(right) > descriptionQuality(left) ? right : left;
}

function walkJsonLdNodes(data: unknown): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const visit = (node: unknown) => {
    if (!node) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (typeof node !== "object") return;
    const obj = node as Record<string, unknown>;
    out.push(obj);
    if (obj["@graph"]) visit(obj["@graph"]);
    if (obj.mainEntity) visit(obj.mainEntity);
    if (obj.itemListElement) visit(obj.itemListElement);
  };
  visit(data);
  return out;
}

function parseJsonLdProduct(
  $: cheerio.CheerioAPI,
): { title: string | null; description: string | null; imageUrl: string | null } {
  let title: string | null = null;
  let description: string | null = null;
  let imageUrl: string | null = null;

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const raw = $(el).html();
      if (!raw) return;
      const data = JSON.parse(raw) as unknown;
      for (const obj of walkJsonLdNodes(data)) {
        const type = String(obj["@type"] ?? "");
        const isProduct =
          /Product|SoftwareApplication|ProductGroup|IndividualProduct/i.test(
            type,
          );
        if (!isProduct && !obj.name) continue;

        if (isProduct || (!title && obj.name)) {
          title = pickBetterTitle(
            title,
            cleanText(typeof obj.name === "string" ? obj.name : null, 500),
          );
        }

        const descCandidate =
          typeof obj.description === "string"
            ? obj.description
            : Array.isArray(obj.description)
              ? obj.description.filter((x) => typeof x === "string").join("\n")
              : null;
        description = pickBetterDescription(
          description,
          cleanText(descCandidate),
        );

        if (!imageUrl) {
          const image = obj.image;
          if (typeof image === "string") imageUrl = image;
          else if (Array.isArray(image) && typeof image[0] === "string") {
            imageUrl = image[0];
          } else if (image && typeof image === "object" && "url" in image) {
            imageUrl = cleanText(String((image as { url: unknown }).url), 2000);
          }
        }

        // Offer / aggregateOffer extras improve accuracy for scripts.
        const offers = obj.offers;
        if (offers && typeof offers === "object") {
          const offer = (
            Array.isArray(offers) ? offers[0] : offers
          ) as Record<string, unknown>;
          const priceBits = [
            offer.priceCurrency ? String(offer.priceCurrency) : null,
            offer.price != null ? String(offer.price) : null,
            typeof offer.availability === "string"
              ? offer.availability.replace(/^.*\//, "")
              : null,
          ].filter(Boolean);
          if (priceBits.length) {
            description = pickBetterDescription(
              description,
              cleanText(
                `${description ?? ""}\n\nPricing: ${priceBits.join(" ")}`.trim(),
              ),
            );
          }
        }
      }
    } catch {
      /* ignore bad JSON-LD */
    }
  });
  return { title, description, imageUrl };
}

/** Marketplace-specific selectors when static HTML is available. */
function extractMarketplaceCopy(
  $: cheerio.CheerioAPI,
  host: string,
): { title: string | null; description: string | null; imageUrl: string | null } {
  let title: string | null = null;
  let description: string | null = null;
  let imageUrl: string | null = null;

  if (/amazon\./i.test(host)) {
    title = cleanText(
      $("#productTitle").text() ||
        $("#title").text() ||
        $("span#productTitle").text(),
      500,
    );
    const bullets = $("#feature-bullets li, #featurebullets_feature_div li")
      .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 20 && !/see more|see less/i.test(t));
    const about = $("#productDescription, #aplus, #aplus_feature_div")
      .text()
      .replace(/\s+/g, " ")
      .trim();
    description = cleanText(
      [bullets.length ? `Key features:\n- ${bullets.join("\n- ")}` : null, about]
        .filter(Boolean)
        .join("\n\n"),
    );
    imageUrl =
      $("#landingImage").attr("data-old-hires") ||
      $("#landingImage").attr("src") ||
      $('img[data-a-image-name="landingImage"]').attr("src") ||
      null;
  }

  if (/shopify|myshopify|\.store$/i.test(host) || $("meta[name='shopify-digital-wallet']").length) {
    title = pickBetterTitle(title, cleanText($("h1.product__title, .product-title, h1").first().text(), 500));
    const desc = cleanText(
      $(".product__description, .product-single__description, [data-product-description]")
        .first()
        .text(),
    );
    description = pickBetterDescription(description, desc);
  }

  return { title, description, imageUrl };
}

/** Pull visible marketing copy from static HTML when OG tags are thin. */
function extractBodyCopy($: cheerio.CheerioAPI): string | null {
  const root =
    $("main").first().length > 0
      ? $("main").first()
      : $("article").first().length > 0
        ? $("article").first()
        : $("#content, #main-content, .product, .product-detail").first().length >
            0
          ? $("#content, #main-content, .product, .product-detail").first()
          : $("body");

  root
    .find("script, style, noscript, nav, footer, header, svg, iframe, form")
    .remove();

  const parts: string[] = [];
  root.find("h1, h2, h3, p, li").each((_, el) => {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length < 25) return;
    if (
      /cookie|privacy policy|sign in|log in|subscribe|add to cart|skip to|menu/i.test(
        text,
      )
    ) {
      return;
    }
    parts.push(text);
  });

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(part);
    if (unique.join("\n").length > SUMMARY_MAX) break;
  }
  return cleanText(unique.join("\n\n"));
}

async function fetchHtml(
  url: string,
  redirectDepth = 0,
): Promise<{ html: string | null; finalUrl: string }> {
  const safeUrl = await assertSafePublicHttpUrl(url);
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    env().PRODUCT_FETCH_TIMEOUT_MS,
  );
  try {
    const response = await fetch(safeUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "User-Agent": BROWSER_UA,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirectDepth >= 3) {
        return { html: null, finalUrl: url };
      }
      const next = await assertSafePublicHttpUrl(
        new URL(location, safeUrl).toString(),
      );
      clearTimeout(timeout);
      return fetchHtml(next.toString(), redirectDepth + 1);
    }

    if (!response.ok) return { html: null, finalUrl: url };

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return { html: null, finalUrl: url };
    }

    const raw = Buffer.from(await response.arrayBuffer());
    if (raw.byteLength > env().PRODUCT_FETCH_MAX_BYTES) {
      return { html: null, finalUrl: url };
    }
    return { html: raw.toString("utf8"), finalUrl: response.url || safeUrl.toString() };
  } catch {
    return { html: null, finalUrl: url };
  } finally {
    clearTimeout(timeout);
  }
}

function extractFromHtml(
  productUrl: string,
  html: string,
): Omit<ExtractedProduct, "notes" | "fetched" | "url"> & { thin: boolean } {
    const $ = cheerio.load(html);
  const host = (() => {
    try {
      return new URL(productUrl).hostname;
    } catch {
      return "";
    }
  })();

  const jsonLd = parseJsonLdProduct($);
  const market = extractMarketplaceCopy($, host);

  const ogTitle = cleanText($('meta[property="og:title"]').attr("content"), 500);
    const twitterTitle = cleanText(
      $('meta[name="twitter:title"]').attr("content"),
    500,
    );
  const docTitle = cleanText($("title").first().text(), 500);
  const h1 = cleanText($("h1").first().text(), 500);

    const ogDescription = cleanText(
      $('meta[property="og:description"]').attr("content"),
    );
  const metaDescription = cleanText($('meta[name="description"]').attr("content"));
  const bodyCopy = extractBodyCopy($);

    const ogImage = absolutize(
      productUrl,
      $('meta[property="og:image"]').attr("content"),
    );

  let title =
    pickBetterTitle(
      pickBetterTitle(
        pickBetterTitle(jsonLd.title, market.title),
        pickBetterTitle(ogTitle, twitterTitle),
      ),
      pickBetterTitle(h1, docTitle),
    ) ?? null;

  let description =
    pickBetterDescription(
      pickBetterDescription(jsonLd.description, market.description),
      pickBetterDescription(ogDescription ?? metaDescription, bodyCopy),
    ) ?? null;

  if (looksLikeBotWall(description) || looksLikeBotWall(html.slice(0, 4000))) {
    description = null;
    if (titleQuality(title) <= 1) title = null;
  }

  const imageUrl =
    market.imageUrl
      ? absolutize(productUrl, market.imageUrl)
      : jsonLd.imageUrl
        ? absolutize(productUrl, jsonLd.imageUrl)
        : ogImage;

  const thin =
    html.length < 2500 ||
    !description ||
    descriptionQuality(description) < MIN_USEFUL_SUMMARY ||
    titleQuality(title) <= 1;

  return { title, description, imageUrl, thin };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function parseJinaMarkdown(text: string): {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
} {
  const titleMatch = text.match(/^Title:\s*(.+)$/m);
  const title = cleanText(titleMatch?.[1] ?? null, 500);
  const imageMatch = text.match(/!\[[^\]]*\]\((https?:[^)\s]+)\)/);
  const imageUrl = imageMatch?.[1] ?? null;
  const description = stripReaderChrome(text);
  if (looksLikeBotWall(description)) {
    return { title: titleQuality(title) > 1 ? title : null, description: null, imageUrl };
  }
  return { title, description, imageUrl };
}

async function extractViaJina(
  productUrl: string,
): Promise<Omit<ExtractedProduct, "fetched" | "url" | "notes"> | null> {
  const safeUrl = await assertSafePublicHttpUrl(productUrl);
  const readerUrl = `https://r.jina.ai/${safeUrl.toString()}`;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetchWithTimeout(
        readerUrl,
        {
          method: "GET",
          redirect: "follow",
          headers: {
            Accept: "text/plain",
            "User-Agent": BROWSER_UA,
            // Wait for richer rendered content on SPA / bot-gated stores.
            "X-Timeout": "45",
            "X-Retain-Images": "alt",
            "X-Retain-Links": "text",
            "X-With-Images-Summary": "false",
            "X-With-Links-Summary": "false",
            ...(attempt > 1 ? { "X-No-Cache": "1" } : {}),
            // On retry, ask Jina to use their proxy (helps Amazon soft-blocks).
            ...(attempt === 3 ? { "X-Proxy": "auto" } : {}),
          },
        },
        70_000,
      );
      if (response.ok) {
        const text = (await response.text()).trim();
        const parsed = parseJinaMarkdown(text);
        if (
          (parsed.description && descriptionQuality(parsed.description) >= 120) ||
          (parsed.title && titleQuality(parsed.title) > 1)
        ) {
          return parsed;
        }
        return null;
      }
      if (response.status !== 403 && response.status !== 429) return null;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    } catch {
      if (attempt === 3) return null;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  return null;
}

async function extractViaMicrolink(
  productUrl: string,
): Promise<Omit<ExtractedProduct, "fetched" | "url" | "notes"> | null> {
  const safeUrl = await assertSafePublicHttpUrl(productUrl);
  try {
    const microUrl =
      `https://api.microlink.io/?url=${encodeURIComponent(safeUrl.toString())}` +
      `&prerender=true&meta=true&palette=false&audio=false&video=false` +
      `&data.markdown.attr=markdown`;
    const response = await fetchWithTimeout(
      microUrl,
      { method: "GET", headers: { Accept: "application/json" } },
      55_000,
    );
    if (!response.ok) return null;
    const json = (await response.json()) as {
      status?: string;
      data?: {
        title?: string;
        description?: string;
        markdown?: string;
        image?: { url?: string } | string;
      };
    };
    if (json.status !== "success" || !json.data) return null;

    const title = cleanText(json.data.title ?? null, 500);
    let metaDesc = cleanText(json.data.description ?? null);
    if (metaDesc && /<!DOCTYPE html|<html/i.test(metaDesc)) metaDesc = null;
    const markdown = stripReaderChrome(json.data.markdown ?? "");
    const description = pickBetterDescription(markdown, metaDesc);
    if (looksLikeBotWall(description) && titleQuality(title) <= 1) return null;

    const imageRaw =
      typeof json.data.image === "string"
        ? json.data.image
        : json.data.image?.url;
    const imageUrl = imageRaw ? absolutize(productUrl, imageRaw) : null;
    if (!title && !description) return null;
    return {
      title: titleQuality(title) > 1 ? title : null,
      description: looksLikeBotWall(description) ? null : description,
      imageUrl,
    };
  } catch {
    return null;
  }
}

/** Free textise / readable fallback when Jina+Microlink are blocked. */
async function extractViaTextise(
  productUrl: string,
): Promise<Omit<ExtractedProduct, "fetched" | "url" | "notes"> | null> {
  try {
    const safeUrl = await assertSafePublicHttpUrl(productUrl);
    // textise.pro strips chrome and returns readable text for many stores.
    const textiseUrl = `https://www.textise.net/showText.aspx?strURL=${encodeURIComponent(safeUrl.toString())}`;
    const { html } = await fetchHtml(textiseUrl);
    if (!html) return null;
    const $ = cheerio.load(html);
    $("script, style, noscript").remove();
    const title = cleanText($("title").first().text() || $("h1").first().text(), 500);
    const body = cleanText($("body").text().replace(/\s+/g, " "));
    if (!body || looksLikeBotWall(body) || body.length < 200) return null;
    return {
      title: titleQuality(title) > 1 ? title : null,
      description: body.slice(0, SUMMARY_MAX),
      imageUrl: null,
    };
  } catch {
    return null;
  }
}

function mergeExtracted(
  ...parts: Array<Omit<ExtractedProduct, "fetched" | "url" | "notes"> | null>
): Omit<ExtractedProduct, "fetched" | "url" | "notes"> {
  let title: string | null = null;
  let description: string | null = null;
  let imageUrl: string | null = null;
  for (const part of parts) {
    if (!part) continue;
    title = pickBetterTitle(title, part.title);
    description = pickBetterDescription(description, part.description);
    if (!imageUrl && part.imageUrl) imageUrl = part.imageUrl;
  }
  return {
    title,
    description: stripReaderChrome(description),
    imageUrl,
  };
}

export async function extractProductFromUrl(
  productUrl: string,
): Promise<ExtractedProduct> {
  const direct = await fetchHtml(productUrl);
  const fromHtml = direct.html
    ? extractFromHtml(direct.finalUrl || productUrl, direct.html)
    : null;

  const needsRichCopy =
    !fromHtml ||
    fromHtml.thin ||
    !fromHtml.description ||
    descriptionQuality(fromHtml.description) < MIN_USEFUL_SUMMARY ||
    titleQuality(fromHtml.title) <= 1;

  let fromJina: Awaited<ReturnType<typeof extractViaJina>> = null;
  let fromMicro: Awaited<ReturnType<typeof extractViaMicrolink>> = null;
  let fromTextise: Awaited<ReturnType<typeof extractViaTextise>> = null;

  if (needsRichCopy) {
    // Fetch readers in parallel for accuracy + speed.
    const [jina, micro] = await Promise.all([
      extractViaJina(productUrl),
      extractViaMicrolink(productUrl),
    ]);
    fromJina = jina;
    fromMicro = micro;

    const bestSoFar = mergeExtracted(
      fromHtml
        ? {
            title: fromHtml.title,
            description: fromHtml.description,
            imageUrl: fromHtml.imageUrl,
          }
        : null,
      fromJina,
      fromMicro,
    );
    if (
      descriptionQuality(bestSoFar.description) < MIN_USEFUL_SUMMARY ||
      titleQuality(bestSoFar.title) <= 1
    ) {
      fromTextise = await extractViaTextise(productUrl);
    }
  } else if (fromHtml && !fromHtml.imageUrl) {
    fromMicro = await extractViaMicrolink(productUrl);
  }

  const merged = mergeExtracted(
    fromHtml
      ? {
          title: fromHtml.title,
          description: fromHtml.description,
          imageUrl: fromHtml.imageUrl,
        }
      : null,
    fromJina,
    fromMicro,
    fromTextise,
  );

  if (
    (merged.title && titleQuality(merged.title) > 1) ||
    (merged.description && descriptionQuality(merged.description) >= 120)
  ) {
    return {
      url: productUrl,
      title: merged.title,
      description: merged.description,
      imageUrl: merged.imageUrl,
      notes: [],
      fetched: true,
    };
  }

  const host = (() => {
    try {
      return new URL(productUrl).hostname;
    } catch {
      return productUrl;
    }
  })();

    return {
      url: productUrl,
      title: null,
    description: `Product page at ${host}. Source URL: ${productUrl}.`,
      imageUrl: null,
    notes: [
      "Could not extract rich product details from this URL (site may block automated readers). Paste a public landing page or enter a summary manually.",
    ],
      fetched: false,
    };
}
