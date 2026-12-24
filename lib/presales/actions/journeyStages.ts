"use server";

import { formRowCount } from "../formRows";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// --- Per-case stages (JourneyStage): freely editable copies scoped to one journey ---

export async function createJourneyStage(formData: FormData) {
  await requireCurrentAdminSession();
  const journeyId = String(formData.get("journeyId") ?? "").trim();
  const key = String(formData.get("key") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const estimatedDaysRaw = String(formData.get("estimatedDays") ?? "").trim();
  const estimatedDays = estimatedDaysRaw ? Number(estimatedDaysRaw) : null;

  if (!journeyId || !key || !name) {
    throw new Error("Key ve aşama adı zorunludur.");
  }

  const last = await prisma.journeyStage.findFirst({ where: { journeyId }, orderBy: { order: "desc" } });

  await prisma.journeyStage.create({
    data: { journeyId, key, name, description, estimatedDays, order: (last?.order ?? -1) + 1 },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

export async function updateJourneyStage(formData: FormData) {
  await requireCurrentAdminSession();
  const id = String(formData.get("id") ?? "").trim();
  const journeyId = String(formData.get("journeyId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const customerDescription = String(formData.get("customerDescription") ?? "").trim() || null;
  const customerWaitingMessage = String(formData.get("customerWaitingMessage") ?? "").trim() || null;
  const customerVisible = formData.get("customerVisible") === "on";
  const surveysEnabled = formData.get("surveysEnabled") === "on";
  const estimatedDaysRaw = String(formData.get("estimatedDays") ?? "").trim();
  const estimatedDays = estimatedDaysRaw ? Number(estimatedDaysRaw) : null;

  if (!id || !name) {
    throw new Error("Aşama adı zorunludur.");
  }

  await prisma.journeyStage.update({
    where: { id, journeyId },
    data: {
      name,
      description,
      customerDescription,
      customerWaitingMessage,
      customerVisible,
      surveysEnabled,
      estimatedDays,
    },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

export async function setJourneyStageActive(id: string, journeyId: string, isActive: boolean) {
  await requireCurrentAdminSession();
  await prisma.journeyStage.update({ where: { id, journeyId }, data: { isActive } });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

export async function reorderJourneyStages(journeyId: string, orderedIds: string[]) {
  await requireCurrentAdminSession();
  await prisma.$transaction(
    orderedIds.map((id, index) => prisma.journeyStage.update({ where: { id, journeyId }, data: { order: index } }))
  );
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

// Unlike a template stage, a JourneyStage can have real history (sent
// surveys) — `SurveyInstance.stageId` is required, so deleting a stage that
// already has one would leave it dangling. Refuse in that case ("Bu case'te
// gizle" is the safe way to remove a stage that's already been used) rather
// than silently cascading; any Documents scoped to the stage instead just
// lose that scoping (Document.stageId is optional) and become "genel".
export async function deleteJourneyStage(id: string, journeyId: string) {
  await requireCurrentAdminSession();
  const surveyCount = await prisma.surveyInstance.count({ where: { stageId: id } });
  if (surveyCount > 0) {
    throw new Error(
      "Bu aşamaya bağlı anket(ler) olduğu için silinemez — bunun yerine \"Bu case'te gizle\" kullanabilirsin."
    );
  }

  await prisma.$transaction([
    prisma.document.updateMany({ where: { stageId: id }, data: { stageId: null } }),
    prisma.journeyStage.delete({ where: { id, journeyId } }),
  ]);

  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

// Saves every stage card on a case's "Aşamalar" tab in one call — same fix as
// the stage template editor's "Tüm Değişiklikleri Kaydet": editing several
// stages used to mean clicking "Kaydet" once per card.
export async function saveAllJourneyStages(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const count = formRowCount(formData, "stageCount");

  const updates = [];
  for (let i = 0; i < count; i++) {
    const id = String(formData.get(`stage_${i}_id`) ?? "").trim();
    if (!id) continue;

    const name = String(formData.get(`stage_${i}_name`) ?? "").trim();
    if (!name) {
      throw new Error(`Aşama ${i + 1}: adı zorunludur.`);
    }

    const estimatedDaysRaw = String(formData.get(`stage_${i}_estimatedDays`) ?? "").trim();

    updates.push(
      prisma.journeyStage.update({
        where: { id, journeyId },
        data: {
          name,
          customerDescription: String(formData.get(`stage_${i}_customerDescription`) ?? "").trim() || null,
          customerWaitingMessage: String(formData.get(`stage_${i}_customerWaitingMessage`) ?? "").trim() || null,
          customerVisible: formData.get(`stage_${i}_customerVisible`) === "on",
          surveysEnabled: formData.get(`stage_${i}_surveysEnabled`) === "on",
          estimatedDays: estimatedDaysRaw ? Number(estimatedDaysRaw) : null,
        },
      })
    );
  }

  await prisma.$transaction(updates);
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}
