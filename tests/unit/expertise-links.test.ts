import { describe, expect, it } from "vitest";
import { articleExpertiseLinks, articleTopic, caseExpertiseLinks } from "@/lib/website/expertise-links";
import { observabilityChatContext, planningChatContext } from "@/lib/website/chat-resources";

describe("public topic links and source-grounded answers", () => {
  it("distinguishes product subjects from incidental finance words", () => {
    expect(articleTopic("Financial Data Quality and Governance")).toBe("observability");
    expect(articleTopic("Master Data Management for Financial Reporting")).toBe("master-data");
    expect(articleTopic("How to assess AI readiness across the enterprise")).toBe("maturity");
    expect(articleTopic("IBM Planning Analytics for Budgeting")).toBe("finance");
    expect(articleTopic("Customer Analytics and Churn Prediction")).toBe("marketing");
    expect(articleExpertiseLinks("observability")[0].href).toBe("/products/obserian#data-observability");
  });
  it("uses the user-reviewed case assignments rather than title guesses", () => {
    expect(caseExpertiseLinks({ project: "Entegre Ticari Raporlama", slug: "integrated-commercial-reporting-platform" })[0].href).toBe("/services/financial-performance-intelligence");
    expect(caseExpertiseLinks({ project: "Ticari Analitik", slug: "commercial-analytics-market-intelligence-platform" })[0].href).toBe("/services/data-cloud-ai");
    expect(caseExpertiseLinks({ project: "Subscriber Analytics", slug: "subscriber-analytics-content-performance-platform" })[0].href).toBe("/services/marketing-intelligence");
    expect(caseExpertiseLinks({ project: "Unreviewed future story" })[0].href).toBe("/services");
  });
  it("supplies bounded localised observability guidance without unrelated injection", () => {
    const text = observabilityChatContext("Veri gözlemlenebilirliği ile veri kalitesi farkı nedir?", "/tr/products/obserian", "tr");
    expect(text).toContain("/tr/products/obserian#data-observability");
    expect(text).toContain("Birbirini tamamlarlar");
    expect(text.length).toBeLessThanOrEqual(1_600);
    expect(observabilityChatContext("Budget planning", "/contact", "en")).toBe("");
  });
  it("answers project costs from scope conditions without inventing a price", () => {
    const text = planningChatContext("IBM Planning Analytics projesi ne kadar sürer ve maliyeti nedir?", "/tr/services/financial-performance-intelligence", "tr");
    expect(text).toContain("#planning-project-scope");
    expect(text).toContain("Her kurum için geçerli tek bir süre yoktur");
    expect(text.length).toBeLessThanOrEqual(1_600);
  });
});
