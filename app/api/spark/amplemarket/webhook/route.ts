import { matchesSecret } from "@/lib/server/secrets";
import { readJson } from "@/lib/server/request";
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { amplemarketOwnerEmail } from "@/lib/spark/amplemarketEvent";

export const dynamic = "force-dynamic";

const string = (value: unknown) => typeof value === "string" ? value : undefined;
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export async function POST(request: NextRequest) {
  const configured = process.env.AMPLEMARKET_WEBHOOK_SECRET || process.env.SPARK_CRON_SECRET;
  const supplied = request.nextUrl.searchParams.get("key") || request.headers.get("x-spark-webhook-secret") || "";
  if (!matchesSecret(supplied, configured)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const input = await readJson(request, 4 * 1024 * 1024);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  }
  const payload = object(input);
  const emailMessage = object(payload.email_message);
  const stage = object(payload.sequence_stage);
  const sequence = object(payload.sequence);
  const dynamic = Object.keys(object(payload.dynamic_fields ?? payload.lead)).length
    ? object(payload.dynamic_fields ?? payload.lead)
    : payload;
  const tags = Array.isArray(emailMessage.tag) ? emailMessage.tag.map(String) : [];
  const normalizedTags = tags.map((tag: string) => tag.toLowerCase());
  const rawType = string(payload.event_type)?.toLowerCase();
  const meeting = rawType?.includes("meeting") || normalizedTags.some((tag: string) => tag.includes("meeting"));
  if (!meeting) return NextResponse.json({ ok: true, ignored: true });

  const eventType = "meeting";
  const occurredValue = string(payload.date) || string(emailMessage.date) || string(stage.sending_date) || new Date().toISOString();
  const occurredAt = new Date(occurredValue);
  if (!Number.isFinite(occurredAt.getTime())) return NextResponse.json({ error: "Invalid event date" }, { status: 400 });

  const sequenceName = string(sequence.name);
  const externalId = string(payload.id) || string(emailMessage.id) || createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const firstName = string(dynamic.first_name); const lastName = string(dynamic.last_name);

  await prisma.sparkAmplemarketEvent.upsert({
    where: { externalId },
    update: {},
    create: {
      externalId, eventType, sequenceName,
      ownerEmail: amplemarketOwnerEmail(payload),
      personName: [firstName, lastName].filter(Boolean).join(" ") || string(dynamic.name),
      companyName: string(dynamic.company_name) || string(dynamic.account_name), occurredAt,
      payload: JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ ok: true });
}
