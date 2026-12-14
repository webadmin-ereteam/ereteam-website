import type { NextRequest } from "next/server";
import { serveSiteChat } from "@/lib/website/site-chat";

export async function POST(req: NextRequest) {
  return serveSiteChat(req);
}
