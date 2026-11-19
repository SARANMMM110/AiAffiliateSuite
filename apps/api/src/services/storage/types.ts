export type StoredObject = {
  key: string;
  mimeType: string;
  byteSize: number;
  checksum?: string;
};

export type PutObjectInput = {
  key: string;
  body: Buffer;
  mimeType: string;
  checksum?: string;
};

export type SignedUrlOptions = {
  expiresInSeconds?: number;
  downloadFileName?: string;
};

export interface StorageProvider {
  readonly name: string;
  putObject(input: PutObjectInput): Promise<StoredObject>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  getSignedUrl(key: string, options?: SignedUrlOptions): Promise<string>;
}
