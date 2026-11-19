import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  PutObjectInput,
  SignedUrlOptions,
  StorageProvider,
  StoredObject,
} from "./types.js";

function assertSafeKey(key: string): void {
  if (
    !key ||
    key.includes("..") ||
    path.isAbsolute(key) ||
    key.startsWith("/") ||
    key.startsWith("\\")
  ) {
    throw new Error("Invalid storage key");
  }
}

export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";

  constructor(private readonly root: string) {}

  private resolve(key: string): string {
    assertSafeKey(key);
    return path.join(this.root, key);
  }

  async putObject(input: PutObjectInput): Promise<StoredObject> {
    const full = this.resolve(input.key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, input.body);
    const checksum =
      input.checksum ?? createHash("sha256").update(input.body).digest("hex");
    return {
      key: input.key,
      mimeType: input.mimeType,
      byteSize: input.body.byteLength,
      checksum,
    };
  }

  async getObject(key: string): Promise<Buffer> {
    return fs.readFile(this.resolve(key));
  }

  async deleteObject(key: string): Promise<void> {
    await fs.rm(this.resolve(key), { force: true });
  }

  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }

  async getSignedUrl(key: string, _options?: SignedUrlOptions): Promise<string> {
    // Local provider returns a pseudo URL for development tooling only.
    assertSafeKey(key);
    return `local://${key}`;
  }
}
