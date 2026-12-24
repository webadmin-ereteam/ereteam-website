import { readJson } from "@/lib/server/request";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { escapeHtml, stripNewlines } from "@/lib/server/escapeHtml";
import { websiteLimit } from "@/lib/website/request-limit";

const leadSchema = z.object({
  submissionId: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  company: z.string().trim().max(160).optional().default(""),
  message: z.string().trim().max(4_000).optional().default(""),
  page: z.string().trim().max(200).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const payload = leadSchema.safeParse(await readJson(req));
    if (!payload.success) return NextResponse.json({ error: "Invalid lead details" }, { status: 400 });

    const limit = await websiteLimit(req, "lead");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: limit.unavailable ? "Service temporarily unavailable" : "Too many requests. Please try again later." },
        { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const { name, email, company, message, page, submissionId } = payload.data;

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error("Lead delivery is unavailable: RESEND_API_KEY is not configured");
      return NextResponse.json({ error: "Lead delivery is temporarily unavailable" }, { status: 503 });
    }

    const resend = new Resend(apiKey);
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeCompany = escapeHtml(company);
    const safeMessage = escapeHtml(message);
    const safePage = escapeHtml(page);
    const result = await resend.emails.send({
        from: "onboarding@resend.dev",
        to: "webadmin@ereteam.com",
        subject: `New AI Chat Lead: ${stripNewlines(name)}${company ? ` — ${stripNewlines(company)}` : ""}`,
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;">
            <h2 style="color:#1A6FA8;margin-bottom:16px;">New lead from website chat</h2>
            ${submissionId ? "<p>Reference · " + submissionId + "</p>" : ""}
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="padding:8px 0;color:#666;width:100px;">Name</td><td style="padding:8px 0;font-weight:600;">${safeName}</td></tr>
              <tr><td style="padding:8px 0;color:#666;">Email</td><td style="padding:8px 0;font-weight:600;"><a href="mailto:${safeEmail}">${safeEmail}</a></td></tr>
              <tr><td style="padding:8px 0;color:#666;">Company</td><td style="padding:8px 0;">${safeCompany || "—"}</td></tr>
              <tr><td style="padding:8px 0;color:#666;">Message</td><td style="padding:8px 0;">${safeMessage || "—"}</td></tr>
              <tr><td style="padding:8px 0;color:#666;">Page</td><td style="padding:8px 0;">${safePage || "—"}</td></tr>
              <tr><td style="padding:8px 0;color:#666;">Time</td><td style="padding:8px 0;">${new Date().toLocaleString("en-GB", { timeZone: "Europe/Istanbul" })}</td></tr>
            </table>
          </div>
        `,
    }, submissionId ? { idempotencyKey: "site-chat/" + submissionId } : undefined);

    if (result.error) {
      console.error("Lead delivery failed:", submissionId, result.error.name);
      return NextResponse.json({ error: "Failed to deliver lead" }, { status: 502 });
    }

    return NextResponse.json({ success: true, submissionId });
  } catch (err) {
    console.error("Lead API error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
