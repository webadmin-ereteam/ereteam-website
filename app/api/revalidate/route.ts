import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { CHAT_CACHE_TAG } from "@/lib/getChatContext";
import { LINKEDIN_CACHE_TAG } from "@/lib/linkedin";
import { SORO_CACHE_TAG } from "@/lib/soro";

export async function POST(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get("secret");

  if (secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
  }

  revalidatePath("/");
  for (const path of ["/partners", "/about/company", "/about/careers",
    "/services/marketing-intelligence", "/services/data-cloud-ai", "/services/financial-performance-intelligence"]) {
    revalidatePath(path);
  }
  revalidatePath("/use-cases/[slug]", "page");
  revalidateTag(CHAT_CACHE_TAG, "max");
  revalidateTag(LINKEDIN_CACHE_TAG, "max");
  revalidateTag(SORO_CACHE_TAG, "max");
  console.log("✅ Site content caches revalidated via webhook");

  return NextResponse.json({ revalidated: true });
}
