import { deflateSync } from "node:zlib";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { createAIRegistry, setAIRegistryForTests } from "../../services/ai/registry.js";
import { testImageProvider } from "../../services/ai/test.media.provider.js";
import { testTextProvider } from "../../services/ai/test.provider.js";
import { AIProviderError } from "../../services/ai/types.js";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import {
  THUMBNAIL_TEMPLATE_CATEGORIES,
  blankDesign,
  ensureSystemTemplates,
} from "./thumbnail-templates.js";
import { parseHeadlines, readImageInfo } from "./thumbnail.service.js";

const emails: string[] = [];

afterEach(() => {
  setAIRegistryForTests(null);
  vi.restoreAllMocks();
});

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

/* ------------------------------ image fixtures ----------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Real, decodable solid grayscale PNG of the requested size. */
function makePng(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  const row = Buffer.alloc(1 + width, 0x40);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Minimal JPEG header (SOI + APP0 + SOF0 + EOI) enough for size inspection. */
function makeJpegHeader(width: number, height: number): Buffer {
  const app0 = Buffer.from([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00,
    0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ]);
  const sof = Buffer.from([
    0xff, 0xc0, 0x00, 0x0b, 0x08, height >> 8, height & 0xff, width >> 8,
    width & 0xff, 0x01, 0x01, 0x11, 0x00,
  ]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    app0,
    sof,
    Buffer.from([0xff, 0xd9]),
  ]);
}

/* --------------------------------- helpers --------------------------------- */

async function newUser(app: ReturnType<typeof buildTestApp>) {
  const user = await registerAndLogin(app);
  emails.push(user.email);
  return user;
}

type TestUser = Awaited<ReturnType<typeof newUser>>;

async function balanceOf(user: TestUser): Promise<number> {
  const res = await user.agent.get("/api/credits/balance");
  return res.body.data.balance as number;
}

async function createThumb(
  user: TestUser,
  body: Record<string, unknown> = {},
) {
  const res = await user.agent
    .post("/api/thumbnails")
    .set("X-CSRF-Token", user.csrf ?? "")
    .send(body);
  expect(res.status).toBe(201);
  return res.body.data.thumbnail as {
    id: string;
    name: string;
    width: number;
    height: number;
    status: string;
    templateKey: string | null;
    design: ReturnType<typeof blankDesign>;
    exportUrl: string | null;
    previewUrl: string | null;
  };
}

/* ---------------------------------- units ---------------------------------- */

describe("thumbnail helpers", () => {
  it("reads PNG and JPEG dimensions from headers", () => {
    expect(readImageInfo(makePng(1280, 720))).toMatchObject({
      format: "png",
      width: 1280,
      height: 720,
    });
    expect(readImageInfo(makeJpegHeader(1080, 1920))).toMatchObject({
      format: "jpeg",
      width: 1080,
      height: 1920,
    });
    expect(readImageInfo(Buffer.from("GIF89a....................."))).toBeNull();
    expect(readImageInfo(Buffer.from("not an image"))).toBeNull();
  });

  it("parses headlines from JSON arrays, objects and plain lists", () => {
    expect(parseHeadlines('["One", "Two", "One"]', 5)).toEqual(["One", "Two"]);
    expect(parseHeadlines('{"headlines":["A","B"]}', 1)).toEqual(["A"]);
    expect(parseHeadlines('{"headline":"Solo"}', 3)).toEqual(["Solo"]);
    expect(parseHeadlines("1. First\n2) Second\n- Third", 5)).toEqual([
      "First",
      "Second",
      "Third",
    ]);
    expect(parseHeadlines("   ", 3)).toEqual([]);
  });

  it("builds a blank design with a background layer", () => {
    const d = blankDesign(800, 600);
    expect(d.width).toBe(800);
    expect(d.elements[0]).toMatchObject({ type: "background", width: 800 });
  });
});

/* ---------------------------------- API ------------------------------------ */

describe("thumbnails API", () => {
  const app = buildTestApp();

  it("requires authentication", async () => {
    const { default: request } = await import("supertest");
    const res = await request(app).get("/api/thumbnails");
    expect(res.status).toBe(401);
  });

  it("seeds SYSTEM templates for every category as editable layers", async () => {
    const user = await newUser(app);
    await ensureSystemTemplates();
    await ensureSystemTemplates(); // idempotent upsert by key

    const res = await user.agent.get("/api/thumbnails/templates");
    expect(res.status).toBe(200);
    const items = res.body.data.items as Array<{
      key: string;
      category: string;
      width: number;
      height: number;
      isSystem: boolean;
      design: { elements: Array<{ type: string }> };
    }>;
    for (const category of THUMBNAIL_TEMPLATE_CATEGORIES) {
      const t = items.find((i) => i.category === category);
      expect(t, `template for ${category}`).toBeDefined();
      expect(t!.isSystem).toBe(true);
      expect([t!.width, t!.height]).toEqual([1280, 720]);
      const types = new Set(t!.design.elements.map((e) => e.type));
      expect(types.has("text")).toBe(true);
      expect(types.has("rect")).toBe(true);
      expect(types.has("background")).toBe(true);
    }
    const keys = items.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(await prisma.thumbnailTemplate.count({ where: { key: { in: keys } } })).toBe(
      keys.length,
    );

    const filtered = await user.agent.get(
      "/api/thumbnails/templates?category=tutorial",
    );
    expect(filtered.body.data.items.every((i: { category: string }) => i.category === "tutorial")).toBe(true);
    expect(filtered.body.data.items.length).toBeGreaterThanOrEqual(1);

    const presets = await user.agent.get("/api/thumbnails/presets");
    expect(presets.body.data.items.some((p: { key: string }) => p.key === "youtube")).toBe(true);
  });

  it("creates, edits, persists design, and deletes a thumbnail", async () => {
    const user = await newUser(app);
    const created = await createThumb(user, { name: "My Thumb" });
    expect(created.status).toBe("DRAFT");
    expect([created.width, created.height]).toEqual([1280, 720]);
    expect(created.design.elements[0]).toMatchObject({ type: "background" });

    const design = {
      ...created.design,
      background: "#ff0000",
      elements: [
        ...created.design.elements,
        {
          id: "headline",
          type: "text",
          x: 40,
          y: 40,
          width: 600,
          height: 120,
          rotation: 0,
          opacity: 1,
          zIndex: 3,
          text: "Hello Thumbnail",
          fontSize: 96,
          color: "#ffffff",
        },
      ],
    };
    const patched = await user.agent
      .patch(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ name: "Renamed", design });
    expect(patched.status).toBe(200);
    expect(patched.body.data.thumbnail.name).toBe("Renamed");

    const fetched = await user.agent.get(`/api/thumbnails/${created.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.thumbnail.design.background).toBe("#ff0000");
    expect(
      fetched.body.data.thumbnail.design.elements.find(
        (e: { id: string }) => e.id === "headline",
      ).text,
    ).toBe("Hello Thumbnail");

    // Invalid design rejected, nothing persisted.
    const bad = await user.agent
      .patch(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ design: { version: 1, width: 10, height: 10, elements: [] } });
    expect(bad.status).toBe(400);

    // Script-capable image sources are rejected.
    const unsafe = await user.agent
      .patch(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        design: {
          ...design,
          elements: [
            ...design.elements,
            {
              id: "evil",
              type: "image",
              x: 0,
              y: 0,
              width: 10,
              height: 10,
              src: "javascript:alert(1)",
            },
          ],
        },
      });
    expect(unsafe.status).toBe(400);

    // Cannot mark COMPLETED without an export.
    const premature = await user.agent
      .patch(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ status: "COMPLETED" });
    expect(premature.status).toBe(400);

    const archived = await user.agent
      .patch(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ status: "ARCHIVED" });
    expect(archived.body.data.thumbnail.status).toBe("ARCHIVED");

    const del = await user.agent
      .delete(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "");
    expect(del.status).toBe(200);
    expect(del.body.data.deleted).toBe(true);
    const gone = await user.agent.get(`/api/thumbnails/${created.id}`);
    expect(gone.status).toBe(404);
    const badId = await user.agent.get("/api/thumbnails/not-a-uuid");
    expect(badId.status).toBe(404);
  });

  it("creates from a template by cloning its designJson", async () => {
    const user = await newUser(app);
    const tpl = await user.agent.get(
      "/api/thumbnails/templates/sys_comparison",
    );
    expect(tpl.status).toBe(200);
    const templateDesign = tpl.body.data.template.design;

    const created = await createThumb(user, {
      name: "From template",
      templateKey: "sys_comparison",
    });
    expect(created.templateKey).toBe("sys_comparison");
    expect(created.design).toEqual(templateDesign);

    // Editing the clone never touches the SYSTEM template.
    const edited = {
      ...created.design,
      elements: created.design.elements.slice(0, 2),
    };
    const patch = await user.agent
      .patch(`/api/thumbnails/${created.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ design: edited });
    expect(patch.status).toBe(200);
    const tplAfter = await user.agent.get(
      "/api/thumbnails/templates/sys_comparison",
    );
    expect(tplAfter.body.data.template.design.elements.length).toBe(
      templateDesign.elements.length,
    );

    // Different canvas size rescales the layers.
    const shorts = await createThumb(user, {
      templateKey: "sys_tutorial",
      preset: "instagram_post",
    });
    expect([shorts.width, shorts.height]).toEqual([1080, 1080]);
    expect([shorts.design.width, shorts.design.height]).toEqual([1080, 1080]);

    const missing = await user.agent
      .post("/api/thumbnails")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ templateKey: "does_not_exist" });
    expect(missing.status).toBe(404);
  });

  it("lists with filters/pagination and duplicates", async () => {
    const user = await newUser(app);
    const a = await createThumb(user, { name: "Alpha review" });
    await createThumb(user, { name: "Beta tutorial" });
    await createThumb(user, { name: "Gamma tutorial" });

    await user.agent
      .patch(`/api/thumbnails/${a.id}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ status: "ARCHIVED" });

    const all = await user.agent.get("/api/thumbnails");
    expect(all.status).toBe(200);
    expect(all.body.meta.total).toBe(3);
    expect(all.body.data.items[0].design).toBeUndefined();

    const q = await user.agent.get("/api/thumbnails?q=TUTORIAL");
    expect(q.body.data.items.map((i: { name: string }) => i.name).sort()).toEqual([
      "Beta tutorial",
      "Gamma tutorial",
    ]);

    const archived = await user.agent.get("/api/thumbnails?status=ARCHIVED");
    expect(archived.body.data.items).toHaveLength(1);

    const page = await user.agent.get(
      "/api/thumbnails?pageSize=2&page=2&sort=name&order=asc",
    );
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.meta.totalPages).toBe(2);

    const dup = await user.agent
      .post(`/api/thumbnails/${a.id}/duplicate`)
      .set("X-CSRF-Token", user.csrf ?? "");
    expect(dup.status).toBe(201);
    expect(dup.body.data.thumbnail.name).toBe("Alpha review (copy)");
    expect(dup.body.data.thumbnail.status).toBe("DRAFT");
    expect(dup.body.data.thumbnail.id).not.toBe(a.id);
    expect(dup.body.data.thumbnail.design).toEqual(a.design);
  });

  it("enforces ownership on every thumbnail route", async () => {
    const owner = await newUser(app);
    const other = await newUser(app);
    const thumb = await createThumb(owner, { name: "Private" });
    const csrf = other.csrf ?? "";
    const base = `/api/thumbnails/${thumb.id}`;

    expect((await other.agent.get(base)).status).toBe(403);
    expect(
      (await other.agent.patch(base).set("X-CSRF-Token", csrf).send({ name: "x" }))
        .status,
    ).toBe(403);
    expect(
      (await other.agent.post(`${base}/duplicate`).set("X-CSRF-Token", csrf)).status,
    ).toBe(403);
    expect(
      (
        await other.agent
          .post(`${base}/ai`)
          .set("X-CSRF-Token", csrf)
          .send({ mode: "headlines", prompt: "steal" })
      ).status,
    ).toBe(403);
    expect(
      (
        await other.agent
          .post(`${base}/export`)
          .set("X-CSRF-Token", csrf)
          .attach("file", makePng(1280, 720), {
            filename: "t.png",
            contentType: "image/png",
          })
      ).status,
    ).toBe(403);
    expect((await other.agent.delete(base).set("X-CSRF-Token", csrf)).status).toBe(
      403,
    );

    // Not in the other user's list; still intact for the owner.
    const list = await other.agent.get("/api/thumbnails");
    expect(list.body.data.items).toHaveLength(0);
    expect((await owner.agent.get(base)).status).toBe(200);
  });

  it("exports PNG/JPEG, validates mime and dimensions, stores an asset", async () => {
    const user = await newUser(app);
    const thumb = await createThumb(user, { name: "Export me" });
    const url = `/api/thumbnails/${thumb.id}/export`;
    const csrf = user.csrf ?? "";

    const badMime = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .attach("file", Buffer.from("<svg/>"), {
        filename: "t.svg",
        contentType: "image/svg+xml",
      });
    expect(badMime.status).toBe(400);

    const textFile = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .attach("file", Buffer.from("hello"), {
        filename: "t.txt",
        contentType: "text/plain",
      });
    expect(textFile.status).toBe(400);

    const spoofed = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .attach("file", Buffer.from("definitely not a png"), {
        filename: "t.png",
        contentType: "image/png",
      });
    expect(spoofed.status).toBe(400);

    const mismatch = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .attach("file", makePng(1280, 720), {
        filename: "t.jpg",
        contentType: "image/jpeg",
      });
    expect(mismatch.status).toBe(400);

    const wrongDims = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .attach("file", makePng(640, 360), {
        filename: "t.png",
        contentType: "image/png",
      });
    expect(wrongDims.status).toBe(400);
    expect(wrongDims.body.error.message).toMatch(/dimensions/i);

    const noFile = await user.agent.post(url).set("X-CSRF-Token", csrf);
    expect(noFile.status).toBe(400);

    const stillDraft = await user.agent.get(`/api/thumbnails/${thumb.id}`);
    expect(stillDraft.body.data.thumbnail.status).toBe("DRAFT");
    expect(stillDraft.body.data.thumbnail.exportUrl).toBeNull();

    const png = makePng(1280, 720);
    const ok = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .field("format", "png")
      .field("width", "1280")
      .field("height", "720")
      .attach("file", png, { filename: "t.png", contentType: "image/png" });
    expect(ok.status).toBe(201);
    const exported = ok.body.data.thumbnail;
    expect(exported.status).toBe("COMPLETED");
    expect(exported.exportFormat).toBe("png");
    expect(exported.exportUrl).toBe(`/api/uploads/${ok.body.data.asset.id}`);
    expect(exported.previewUrl).toBe(exported.exportUrl);

    const asset = await prisma.generatedAsset.findUniqueOrThrow({
      where: { id: ok.body.data.asset.id },
    });
    expect(asset).toMatchObject({
      kind: "IMAGE",
      status: "READY",
      mimeType: "image/png",
      userId: (await prisma.user.findUniqueOrThrow({ where: { email: user.email } })).id,
    });
    const download = await user.agent.get(exported.exportUrl);
    expect(download.status).toBe(200);
    expect(download.headers["content-type"]).toContain("image/png");
    expect(Buffer.compare(download.body as Buffer, png)).toBe(0);

    // Declared metadata that contradicts the file is rejected.
    const lying = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .field("width", "999")
      .attach("file", png, { filename: "t.png", contentType: "image/png" });
    expect(lying.status).toBe(400);

    // Re-export as JPEG replaces the previous asset.
    const jpeg = await user.agent
      .post(url)
      .set("X-CSRF-Token", csrf)
      .attach("file", makeJpegHeader(1280, 720), {
        filename: "t.jpg",
        contentType: "image/jpeg",
      });
    expect(jpeg.status).toBe(201);
    expect(jpeg.body.data.thumbnail.exportFormat).toBe("jpeg");
    const old = await prisma.generatedAsset.findUniqueOrThrow({
      where: { id: asset.id },
    });
    expect(old.status).toBe("DELETED");

    // Editing the design after export returns the thumbnail to DRAFT.
    const edit = await user.agent
      .patch(`/api/thumbnails/${thumb.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ design: { ...thumb.design, background: "#123456" } });
    expect(edit.body.data.thumbnail.status).toBe("DRAFT");
  });

  it("validates export against non-default canvas sizes", async () => {
    const user = await newUser(app);
    const thumb = await createThumb(user, { preset: "facebook_landscape" });
    expect([thumb.width, thumb.height]).toEqual([1200, 630]);
    const res = await user.agent
      .post(`/api/thumbnails/${thumb.id}/export`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .attach("file", makePng(1280, 720), {
        filename: "t.png",
        contentType: "image/png",
      });
    expect(res.status).toBe(400);
    const ok = await user.agent
      .post(`/api/thumbnails/${thumb.id}/export`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .attach("file", makePng(1200, 630), {
        filename: "t.png",
        contentType: "image/png",
      });
    expect(ok.status).toBe(201);
  });

  describe("AI assist", () => {
    it("debits CREDIT_COST_SCENE_IMAGE for background and returns a stored image URL", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const before = await balanceOf(user);

      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "background", prompt: "neon gadget on dark desk" });
      expect(res.status).toBe(201);
      expect(res.body.data.mode).toBe("background");
      expect(res.body.data.images).toHaveLength(1);
      expect(res.body.data.creditCost).toBe(2);
      expect(await balanceOf(user)).toBe(before - 2);

      const img = res.body.data.images[0];
      expect(img.url).toBe(`/api/uploads/${img.assetId}`);
      const file = await user.agent.get(img.url);
      expect(file.status).toBe(200);
      expect(file.headers["content-type"]).toContain("image/png");

      const ledger = await prisma.creditTransaction.findFirstOrThrow({
        where: { id: res.body.data.creditTransactionId },
      });
      expect(ledger).toMatchObject({ type: "AI_GENERATION", amount: -2 });

      const stored = await user.agent.get(`/api/thumbnails/${thumb.id}`);
      expect(stored.body.data.thumbnail.metadata.aiImages[0].assetId).toBe(
        img.assetId,
      );
    });

    it("charges per image for concept and variations", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const before = await balanceOf(user);
      const send = (body: Record<string, unknown>) =>
        user.agent
          .post(`/api/thumbnails/${thumb.id}/ai`)
          .set("X-CSRF-Token", user.csrf ?? "")
          .send(body);

      const concept = await send({ mode: "concept", prompt: "unboxing" });
      expect(concept.status).toBe(201);
      expect(concept.body.data.images).toHaveLength(1);

      const variations = await send({
        mode: "variations",
        prompt: "unboxing",
        count: 3,
      });
      expect(variations.status).toBe(201);
      expect(variations.body.data.images).toHaveLength(3);
      expect(variations.body.data.creditCost).toBe(6);
      expect(await balanceOf(user)).toBe(before - 2 - 6);
    });

    it("debits CREDIT_COST_WRITE_POST for headlines and returns a string array", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const before = await balanceOf(user);
      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "headlines", prompt: "standing desk review", count: 3 });
      expect(res.status).toBe(201);
      const headlines = res.body.data.headlines as unknown[];
      expect(Array.isArray(headlines)).toBe(true);
      expect(headlines.length).toBeGreaterThanOrEqual(1);
      expect(headlines.every((h) => typeof h === "string" && h.length > 0)).toBe(true);
      expect(res.body.data.creditCost).toBe(1);
      expect(await balanceOf(user)).toBe(before - 1);
    });

    it("rejects invalid AI input without charging", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const before = await balanceOf(user);
      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "nope", prompt: "" });
      expect(res.status).toBe(400);
      expect(await balanceOf(user)).toBe(before);
    });

    it("refunds image generation on provider failure and never retries", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const generateImage = vi
        .fn()
        .mockRejectedValue(new AIProviderError("PROVIDER_ERROR", "boom"));
      setAIRegistryForTests(
        createAIRegistry({ image: { ...testImageProvider, generateImage } }),
      );
      const before = await balanceOf(user);

      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "background", prompt: "will fail" });
      expect(res.status).toBe(400);
      expect(generateImage).toHaveBeenCalledTimes(1);
      expect(await balanceOf(user)).toBe(before);

      const userRow = await prisma.user.findUniqueOrThrow({
        where: { email: user.email },
      });
      const refunds = await prisma.creditTransaction.findMany({
        where: { userId: userRow.id, type: "REFUND" },
      });
      expect(refunds).toHaveLength(1);
      expect(refunds[0]!.amount).toBe(2);
    });

    it("refunds only the failed part of a variations batch", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const generateImage = vi
        .fn()
        .mockImplementationOnce(testImageProvider.generateImage)
        .mockRejectedValue(new AIProviderError("PROVIDER_ERROR", "second fails"));
      setAIRegistryForTests(
        createAIRegistry({ image: { ...testImageProvider, generateImage } }),
      );
      const before = await balanceOf(user);

      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "variations", prompt: "partial", count: 3 });
      expect(res.status).toBe(201);
      expect(res.body.data.images).toHaveLength(1);
      expect(res.body.data.partial).toBe(true);
      expect(res.body.data.refunded).toBe(4);
      expect(generateImage).toHaveBeenCalledTimes(2); // stops after first failure
      expect(await balanceOf(user)).toBe(before - 2);
    });

    it("refunds headlines when the text provider fails", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const generateText = vi
        .fn()
        .mockRejectedValue(new AIProviderError("PROVIDER_ERROR", "text boom"));
      setAIRegistryForTests(
        createAIRegistry({ text: { ...testTextProvider, generateText } }),
      );
      const before = await balanceOf(user);
      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "headlines", prompt: "fails" });
      expect(res.status).toBe(400);
      expect(generateText).toHaveBeenCalledTimes(1);
      expect(await balanceOf(user)).toBe(before);
    });

    it("returns 402 and skips the provider when credits are insufficient", async () => {
      const user = await newUser(app);
      const thumb = await createThumb(user);
      const userRow = await prisma.user.findUniqueOrThrow({
        where: { email: user.email },
      });
      await prisma.creditAccount.update({
        where: { userId: userRow.id },
        data: { balance: 1 },
      });
      const generateImage = vi.fn(testImageProvider.generateImage);
      setAIRegistryForTests(
        createAIRegistry({ image: { ...testImageProvider, generateImage } }),
      );
      const res = await user.agent
        .post(`/api/thumbnails/${thumb.id}/ai`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({ mode: "background", prompt: "no money" });
      expect(res.status).toBe(402);
      expect(generateImage).not.toHaveBeenCalled();
      expect(await balanceOf(user)).toBe(1);
    });
  });
});
