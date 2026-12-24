import "server-only";

import { ALLOWED_LOGO_MIME_TYPES } from "./fileUpload";
import { matchesFileHeader } from "./fileSignature";
import type { Response as LogoResponse } from "undici";

// Only messages created by the logo validator are safe to show in the form.
export class LogoInputError extends Error {}

const invalidImage = "Link PNG, JPG, WebP veya GIF görseline işaret etmeli.";

// Check the decoded stream too. A remote server can omit Content-Length or
// send a compressed response that expands past the normal upload limit.
export async function readLogo(res: LogoResponse, maxBytes: number) {
  const mimeType = (res.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    if (!res.ok) throw new LogoInputError("Link'ten dosya alınamadı (HTTP " + res.status + ").");
    if (!res.body || !ALLOWED_LOGO_MIME_TYPES.includes(mimeType)) throw new LogoInputError(invalidImage);
    if (Number(res.headers.get("content-length")) > maxBytes) throw new LogoInputError("Görsel çok büyük.");
    for await (const chunk of res.body) {
      size += chunk.byteLength;
      if (size > maxBytes) throw new LogoInputError("Görsel çok büyük.");
      chunks.push(chunk);
    }
  } finally {
    if (!res.bodyUsed) await res.body?.cancel().catch(() => {});
  }

  const buffer = Buffer.concat(chunks, size);
  if (!matchesFileHeader(mimeType, buffer)) throw new LogoInputError(invalidImage);
  return { buffer, mimeType };
}
