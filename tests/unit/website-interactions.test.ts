import { expect, it } from "vitest";
import { applicationPath, careerTopic, productFromInterest, productInterest, productCode } from "@/lib/website/contact-intent";
import { contactSchema } from "@/lib/website/contact-form";
import { conversationMessages, requestMessages, type SiteMessage } from "@/lib/website/chat-history";
import { cookieText } from "@/lib/website/cookie-language";

const contact = {
  fullName: " Test User ", email: " user@example.test ", company: " Company ", phone: "", country: "Türkiye",
  areaOfInterest: "Other", message: " Test message long enough. ", position: "", cv: "",
};

it("validates trimmed values, including the limits used in the public chat lead", () => {
  for (const name of ["fullName", "company", "email", "message", "country", "areaOfInterest"]) {
    expect(contactSchema.safeParse({ ...contact, [name]: " ".repeat(30) }).success).toBe(false);
  }
  expect(contactSchema.parse(contact)).toMatchObject({ fullName: "Test User", email: "user@example.test", message: "Test message long enough." });
  expect(contactSchema.safeParse({ ...contact, message: "A".repeat(4001) }).success).toBe(false);
});
it("round-trips the job name and accepts only shareable HTTPS CV URLs", () => {
  const job = "R&D / Veri + Finans";
  const url = new URL(applicationPath(job), "https://example.test");
  expect(url.searchParams.get("position")).toBe(job);
  expect(url.searchParams.get("topic")).toBe("careers");
  const data = { ...contact, areaOfInterest: careerTopic, company: "", position: job };
  expect(contactSchema.parse({ ...data, cv: " https://example.test/cv " }).cv).toBe("https://example.test/cv");
  for (const cv of ["http://example.test", "not-a-url", "https://user@example.test"]) {
    expect(contactSchema.safeParse({ ...data, cv }).success).toBe(false);
  }
});
it("limits product event values to the selected product", () => {
  for (const code of ["maturytics", "obserian", "pharmeta"]) expect(productFromInterest(productInterest(code)!)).toBe(code);
  for (const code of ["toString", "__proto__", "test@example.test"]) expect(productCode(code)).toBeUndefined();
  expect(productFromInterest(careerTopic)).toBeUndefined();
});
it("keeps the last question through 20 turns and drops old form receipts and errors", () => {
  const history: SiteMessage[] = [
    { role: "assistant", content: "Thanks, Demo! One of our experts will reach out to you at **a@example.test**." },
    { role: "assistant", content: "Teşekkürler, Demo! Ekibimiz **a@example.test** adresiniz üzerinden size ulaşacak." },
    { role: "assistant", content: "Something went wrong. Please try again." },
  ];
  expect(conversationMessages(history)).toEqual([]);
  for (let i = 1; i <= 20; i++) {
    history.push({ role: "user", content: "Question " + i });
    const payload = requestMessages(history);
    expect(payload.length).toBeLessThanOrEqual(20);
    expect(payload.at(-1)?.content).toBe("Question " + i);
    expect(JSON.stringify(payload)).not.toContain("example.test");
    history.push({ role: "assistant", content: "Response " + i });
  }
});
it("translates consent controls without changing identifiers", () => {
  expect(cookieText("Enable Analytics")).toBe("Analiz çerezlerini aç");
  expect(cookieText("Reject All")).toBe("Tümünü reddet");
  expect(cookieText("Accept All")).toBe("Tümünü kabul et");
  expect(cookieText("cookieyes-consent")).toBeUndefined();
});
