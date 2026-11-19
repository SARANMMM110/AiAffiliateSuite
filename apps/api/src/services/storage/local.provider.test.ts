import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { LocalStorageProvider } from "./local.provider.js";

describe("LocalStorageProvider persistence", () => {
  const roots: string[] = [];

  afterAll(async () => {
    for (const root of roots) {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("puts, gets, exists, rejects traversal, and survives new provider instance", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "aas-storage-"));
    roots.push(root);
    const key = "phase910/test-asset.bin";
    const body = Buffer.from("phase910-storage-bytes");

    const a = new LocalStorageProvider(root);
    const stored = await a.putObject({
      key,
      body,
      mimeType: "application/octet-stream",
    });
    expect(stored.byteSize).toBe(body.byteLength);
    expect(await a.exists(key)).toBe(true);
    expect(await a.getObject(key)).toEqual(body);

    await expect(a.putObject({ key: "../escape.bin", body, mimeType: "application/octet-stream" })).rejects.toThrow(
      /Invalid storage key/,
    );

    // Simulate process restart: new provider, same root.
    const b = new LocalStorageProvider(root);
    expect(await b.exists(key)).toBe(true);
    expect(await b.getObject(key)).toEqual(body);

    await b.deleteObject(key);
    expect(await b.exists(key)).toBe(false);
  });
});
