import "server-only";

// Bound the bytes read even when a client omits Content-Length. Let each
// endpoint's schema produce its usual validation response for invalid input.
export async function readJson(request: Request, maxBytes = 256 * 1024): Promise<unknown> {
  if (!request.body) return null;
  if (Number(request.headers.get("content-length")) > maxBytes) {
    await request.body.cancel().catch(() => {});
    return null;
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > maxBytes) return null;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

// Cookie-authenticated writes are issued by the same origin in the dashboard.
// Non-browser clients may omit these headers and still need a valid session.
export function isForeignWrite(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  return (origin !== null && origin !== new URL(request.url).origin)
    || (site !== null && site !== "same-origin" && site !== "none");
}
