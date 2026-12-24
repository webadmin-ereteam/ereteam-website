import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirected"); } }));
vi.mock("@/lib/presales/drive", () => ({}));
vi.mock("@/lib/presales/adminSession", () => ({ requireCurrentAdminSession: vi.fn() }));

const url = process.env.TEST_DATABASE_URL;
let prisma: PrismaClient;
vi.mock("@/lib/server/db", () => ({ get prisma() { return prisma; } }));

describe.skipIf(!url)("Presales journey write", () => {
  const name = "test-" + crypto.randomUUID();
  const email = name + "@example.invalid";
  const form = new FormData();

  beforeAll(async () => {
    if (!url || url === process.env.DATABASE_URL) throw new Error("Isolated test database required");
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    const template = await prisma.stageTemplate.create({
      data: { name, stages: { create: [
        { name: "Second", order: 2, key: "b" },
        { name: "First", order: 1, key: "a" },
        { name: "Hidden", order: 3, key: "c", isActive: false },
      ] } },
    });
    const sales = await prisma.salesRep.create({ data: { name, email } });
    const lead = await prisma.technicalLead.create({ data: { name, email } });
    const product = await prisma.product.create({ data: { name } });
    for (const [key, value] of Object.entries({
      companyName: name, contactName: name, contactEmail: email,
      stageTemplateId: template.id, salesRepId: sales.id, technicalLeadId: lead.id, productId: product.id,
    })) form.set(key, value);
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      const prospect = { contactEmail: email };
      await prisma.journeyStage.deleteMany({ where: { journey: { prospect } } });
      await prisma.journey.deleteMany({ where: { prospect } });
      await prisma.prospect.deleteMany({ where: prospect });
      await prisma.stageTemplate.deleteMany({ where: { name } });
      await prisma.product.deleteMany({ where: { name } });
      await prisma.salesRep.deleteMany({ where: { email } });
      await prisma.technicalLead.deleteMany({ where: { email } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it("rolls back the company when the selected owner no longer exists", async () => {
    const { createProspectAndJourney } = await import("@/lib/presales/actions/journeys");
    const broken = new FormData();
    form.forEach((value, key) => broken.set(key, value));
    broken.set("salesRepId", "missing");
    const before = await prisma.prospect.count({ where: { contactEmail: email } });
    await expect(createProspectAndJourney(broken)).rejects.toMatchObject({ code: "P2025" });
    expect(await prisma.prospect.count({ where: { contactEmail: email } })).toBe(before);
  });

  it("copies only active definitions in order and activates the first", async () => {
    const { createProspectAndJourney } = await import("@/lib/presales/actions/journeys");
    await expect(createProspectAndJourney(form)).rejects.toThrow("redirected");
    const journey = await prisma.journey.findFirstOrThrow({
      where: { prospect: { contactEmail: email } }, include: { stages: { orderBy: { order: "asc" } } },
    });
    expect(journey.stages.map(row => [row.key, row.status])).toEqual([["a", "active"], ["b", "pending"]]);
    const { setJourneyStageActive } = await import("@/lib/presales/actions/journeyStages");
    await expect(setJourneyStageActive(journey.stages[0].id, "wrong-journey", false)).rejects.toMatchObject({ code: "P2025" });
  });
});
