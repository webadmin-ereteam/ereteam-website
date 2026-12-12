import "server-only";
import { BlobNotFoundError, get, head } from "@vercel/blob";

// Read metadata first. Conditional PUT needs the storage API's exact version,
// which can differ from an HTTP download's quoted or missing ETag. Any other
// writer between HEAD and PUT causes a precondition failure and a fresh read.
export async function privateBlobForUpdate(path: string, timeout: number) {
  const abortSignal = AbortSignal.timeout(timeout);
  let metadata;
  try {
    metadata = await head(path, { abortSignal });
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
  if (!metadata.etag) throw new Error("Missing private object version");
  const file = await get(path, { access: "private", useCache: false, abortSignal });
  if (!file || file.statusCode !== 200) throw new Error("Private object changed during read");
  return { ...file, blob: { ...file.blob, etag: metadata.etag, size: metadata.size } };
}
