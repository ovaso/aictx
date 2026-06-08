export type ObjectPutResult = {
  key: string;
  size_bytes: number;
  etag?: string | undefined;
};

export type ObjectHead = {
  key: string;
  size_bytes: number;
  etag?: string | undefined;
  uploaded?: string | undefined;
};

export class ObjectStorageService {
  constructor(private readonly bucket: R2Bucket) {}

  async putText(key: string, content: string, metadata: Record<string, string> = {}): Promise<ObjectPutResult> {
    const sizeBytes = new TextEncoder().encode(content).byteLength;
    const result = await this.bucket.put(key, content, {
      httpMetadata: {
        contentType: metadata["content-type"] ?? "text/markdown; charset=utf-8"
      },
      customMetadata: metadata
    });
    return {
      key,
      size_bytes: sizeBytes,
      etag: result.etag
    };
  }

  async getText(key: string): Promise<string | null> {
    const object = await this.bucket.get(key);
    return object ? object.text() : null;
  }

  async deleteObject(key: string): Promise<void> {
    await this.bucket.delete(key);
  }

  async headObject(key: string): Promise<ObjectHead | null> {
    const object = await this.bucket.head(key);
    if (!object) {
      return null;
    }
    return {
      key,
      size_bytes: object.size,
      etag: object.etag,
      uploaded: object.uploaded?.toISOString()
    };
  }
}
