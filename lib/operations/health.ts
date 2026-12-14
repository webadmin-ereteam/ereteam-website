import "server-only";
import { NextRequest } from "next/server";
import { SITE_URL } from "@/lib/seo";
import { createSessionToken } from "@/lib/presales/session";
import { latestDueRefresh, reportDateKey } from "@/lib/spark/time";
import { serveSiteChat } from "@/lib/website/site-chat";
import { checkArticleSource } from "@/lib/soro";
import { neonUsage, overdue } from "./status";
import { readUsage } from "./traffic";
import { writeStatus } from "./state";
import type { Check } from "./types";

export function inspectSpark(html: string, now: Date): Check["spark"] {
  const heading = html.match(/<h1\b([^>]*)>Gelir ve Pipeline Raporu<\/h1>/)?.[1];
  const generated = heading?.match(/data-spark-generated="([^"]+)"/)?.[1];
  const source = heading?.match(/data-spark-source="(backup|database)"/)?.[1];
  if (!generated || !source) return;
  const parsed = Date.parse(generated);
  if (!Number.isFinite(parsed) || parsed < latestDueRefresh(now.getTime()) || parsed > now.getTime() + 60_000 ||
    reportDateKey(new Date(parsed)).slice(0,4) !== reportDateKey(now).slice(0,4)) return;
  return { generated: new Date(parsed).toISOString(), backup: source === "backup" };
}

async function page(path: string, token?: string) {
  const res = await fetch(SITE_URL + path, {
    cache: "no-store", signal: AbortSignal.timeout(28_000), redirect: "error",
    headers: token ? { Cookie: "spark_session=" + token } : {},
  });
  if (!res.ok) throw new Error("Page unavailable");
  return res.text();
}

async function checkSpark() {
  const html = await page("/spark", await createSessionToken(0, "spark"));
  return inspectSpark(html, new Date());
}

async function checkChat() {
  // Use the public handler including request limits and provider, with an
  // internal flag to exclude this synthetic exchange from customer logs.
  const req = new NextRequest(SITE_URL + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessionId: "daily-health", currentPage: "/tr",
      messages: [{ role: "user", content: "Ereteam'in finansal planlama hizmeti nedir? Bir cümleyle anlat." }] }),
  });
  const response = await serveSiteChat(req, true);
  if (!response.ok) return false;
  const answer = await response.json();
  return typeof answer.content === "string" && !!answer.content.trim();
}

async function checkPublicArticle(slug: string) {
  if (!/^[a-z0-9-]+$/.test(slug)) return false;
  const path = "/insights/articles/" + slug;
  const [feed, article] = await Promise.all([page("/insights/feed.xml"), page(path)]);
  return feed.includes("<link>" + SITE_URL + path + "</link>") &&
    /<div class="soro-article-body">\s*(?!<\/div>)[^\s]/.test(article) && !article.includes("This article is temporarily unavailable");
}

export async function dailyCheck() {
  const [spark, chat, source, provider] = await Promise.all([
    checkSpark().catch(() => undefined), checkChat().catch(() => false),
    checkArticleSource().catch(() => null), neonUsage().catch(() => null), readUsage(new Date(), true).catch(() => null),
  ]);
  const article = !!source && await checkPublicArticle(source.slug).catch(() => false);
  const check = { at: new Date().toISOString(), spark, chat, article, feed: !!source, latest: source?.publishedAt, providerBytes: provider?.bytes };
  const { archive } = await writeStatus({ check });
  return { ...check, archived: !!archive?.ok && !overdue(archive.synced, 3, new Date()) };
}
