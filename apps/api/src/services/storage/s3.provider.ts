import type {
  PutObjectInput,
  SignedUrlOptions,
  StorageProvider,
  StoredObject,
} from "./types.js";

/**
 * Placeholder S3-compatible provider.
 * Phase 1 documents the interface; implement with AWS SDK / MinIO client later.
 */
export class S3StorageProvider implements StorageProvider {
  readonly name = "s3";

  constructor(
    private readonly config: {
      endpoint?: string;
      region: string;
      bucket?: string;
      accessKeyId?: string;
      secretAccessKey?: string;
      forcePathStyle: boolean;
    },
  ) {}

  private ensureConfigured(): void {
    if (
      !this.config.bucket ||
      !this.config.accessKeyId ||
      !this.config.secretAccessKey
    ) {
      throw new Error(
        "S3 storage is selected but S3_BUCKET / credentials are not configured",
      );
    }
  }

  async putObject(_input: PutObjectInput): Promise<StoredObject> {
    this.ensureConfigured();
    throw new Error("S3StorageProvider.putObject is not implemented in Phase 1");
  }

  async getObject(_key: string): Promise<Buffer> {
    this.ensureConfigured();
    throw new Error("S3StorageProvider.getObject is not implemented in Phase 1");
  }

  async deleteObject(_key: string): Promise<void> {
    this.ensureConfigured();
    throw new Error(
      "S3StorageProvider.deleteObject is not implemented in Phase 1",
    );
  }

  async exists(_key: string): Promise<boolean> {
    this.ensureConfigured();
    throw new Error("S3StorageProvider.exists is not implemented in Phase 1");
  }

  async getSignedUrl(
    _key: string,
    _options?: SignedUrlOptions,
  ): Promise<string> {
    this.ensureConfigured();
    throw new Error(
      "S3StorageProvider.getSignedUrl is not implemented in Phase 1",
    );
  }
}
