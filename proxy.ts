import { NextRequest, NextResponse } from "next/server";
import { sessionCookies, sessionOptions } from "@/lib/server/cookies";
import { createSessionToken, verifySessionToken } from "@/lib/server/session";

export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/insights/articles/")) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-ereteam-article", req.nextUrl.pathname.slice("/insights/articles/".length));
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  if (req.nextUrl.pathname === "/tr" || req.nextUrl.pathname.startsWith("/tr/")) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-ereteam-locale", "tr");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  const isSpark = req.nextUrl.pathname === "/spark" || req.nextUrl.pathname.startsWith("/spark/");
  const localizedHeaders = new Headers(req.headers);
  if (isSpark) localizedHeaders.set("x-ereteam-locale", "tr");
  if (req.nextUrl.pathname === "/spark/login") return NextResponse.next({ request: { headers: localizedHeaders } });
  const audience = isSpark ? "spark" : "presales";
  const token = req.cookies.get(sessionCookies[audience])?.value;

  if (await verifySessionToken(token, audience)) {
    const response = isSpark ? NextResponse.next({ request: { headers: localizedHeaders } }) : NextResponse.next();
    if (isSpark) {
      response.cookies.set(sessionCookies.spark, await createSessionToken(0, "spark"), sessionOptions);
    }
    return response;
  }

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginUrl = new URL(isSpark ? "/spark/login" : "/presales/login", req.url);
  const nextTarget = isSpark ? `${req.nextUrl.pathname}${req.nextUrl.search}` : req.nextUrl.pathname;
  loginUrl.searchParams.set("next", nextTarget);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/insights/articles/:slug", "/tr/:path*", "/presales/admin/:path*", "/api/presales/admin/:path*", "/spark/:path*"],
};
