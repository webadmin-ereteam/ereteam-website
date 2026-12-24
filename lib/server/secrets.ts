import "server-only";

import { timingSafeEqual } from "node:crypto";

export function matchesSecret(value: string | null, expected: string | undefined) {
  if (!value || !expected?.trim()) return false;
  const supplied = Buffer.from(value);
  const configured = Buffer.from(expected);
  return supplied.length === configured.length && timingSafeEqual(supplied, configured);
}

export function hasBearerToken(request: Request, expected: string | undefined) {
  const header = request.headers.get("authorization");
  return !!header?.startsWith("Bearer ") && matchesSecret(header.slice(7), expected);
}
