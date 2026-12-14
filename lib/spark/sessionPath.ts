export function sparkReturnPath(next: unknown): string {
  return typeof next === "string" && /^\/spark(?:\?year=20\d{2})?$/.test(next) ? next : "/spark";
}

export function sparkLoginPath(next: unknown, error?: "locked" | "1" | "unavailable", retry?: number): string {
  const params = new URLSearchParams();
  if (error) params.set("error", error);
  if (retry !== undefined) params.set("retry", String(retry));
  params.set("next", sparkReturnPath(next));
  return "/spark/login?" + params.toString();
}

export const sparkSessionExpired = "Oturum süreniz doldu. Lütfen yeniden giriş yapın.";
