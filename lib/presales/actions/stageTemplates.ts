"use server";

import { formRowCount } from "../formRows";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// --- Stage templates (named, reusable stage flows a journey can start from) ---

// Every stage-template mutation also revalidates /presales/admin/prospects/new
// — that page reads the same `stageTemplate` table independently, and without
// this it kept showing a stale list (a newly created template wouldn't appear
// there until something else happened to revalidate that specific route).

export async function createStageTemplate(formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    throw new Error("Şablon adı zorunludur.");
  }
  const template = await prisma.stageTemplate.create({ data: { name } });
  revalidatePath("/presales/admin/stages");
  revalidatePath("/presales/admin/prospects/new");
  redirect(`/presales/admin/stages/${template.id}`);
}

export async function renameStageTemplate(id: string, formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    throw new Error("Şablon adı zorunludur.");
  }
  await prisma.stageTemplate.update({ where: { id }, data: { name } });
  revalidatePath("/presales/admin/stages");
  revalidatePath(`/presales/admin/stages/${id}`);
  revalidatePath("/presales/admin/prospects/new");
}

export async function duplicateStageTemplate(id: string) {
  await requireCurrentAdminSession();
  const source = await prisma.stageTemplate.findUniqueOrThrow({
    where: { id },
    include: { stages: { orderBy: { order: "asc" } } },
  });

  await prisma.stageTemplate.create({
    data: {
      name: `${source.name} (kopya)`,
      stages: {
        create: source.stages.map((s) => ({
          key: s.key,
          name: s.name,
          description: s.description,
          customerDescription: s.customerDescription,
          customerWaitingMessage: s.customerWaitingMessage,
          customerVisible: s.customerVisible,
          surveysEnabled: s.surveysEnabled,
          estimatedDays: s.estimatedDays,
          order: s.order,
          isActive: s.isActive,
        })),
      },
    },
  });

  revalidatePath("/presales/admin/stages");
  revalidatePath("/presales/admin/prospects/new");
}

export async function deleteStageTemplate(id: string) {
  await requireCurrentAdminSession();
  const templateCount = await prisma.stageTemplate.count();

  if (templateCount <= 1) {
    throw new Error("Son kalan şablon silinemez — en az bir şablon olmalı.");
  }

  await prisma.stageTemplate.delete({ where: { id } });
  revalidatePath("/presales/admin/stages");
  revalidatePath("/presales/admin/prospects/new");
}

export async function upsertStageDefinition(stageTemplateId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const id = String(formData.get("id") ?? "").trim() || undefined;
  const key = String(formData.get("key") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const customerDescription = String(formData.get("customerDescription") ?? "").trim() || null;
  const customerWaitingMessage = String(formData.get("customerWaitingMessage") ?? "").trim() || null;
  const customerVisible = formData.get("customerVisible") === "on";
  const surveysEnabled = formData.get("surveysEnabled") === "on";
  const estimatedDaysRaw = String(formData.get("estimatedDays") ?? "").trim();
  const estimatedDays = estimatedDaysRaw ? Number(estimatedDaysRaw) : null;

  if (!key || !name) {
    throw new Error("Aşama anahtarı (key) ve adı zorunludur.");
  }

  const data = {
    key,
    name,
    customerDescription,
    customerWaitingMessage,
    customerVisible,
    surveysEnabled,
    estimatedDays,
  };

  if (id) {
    await prisma.stageDefinition.update({ where: { id, stageTemplateId }, data });
  } else {
    const last = await prisma.stageDefinition.findFirst({ where: { stageTemplateId }, orderBy: { order: "desc" } });
    await prisma.stageDefinition.create({ data: { ...data, stageTemplateId, order: (last?.order ?? -1) + 1 } });
  }

  revalidatePath(`/presales/admin/stages/${stageTemplateId}`);
}

export async function setStageActive(id: string, stageTemplateId: string, isActive: boolean) {
  await requireCurrentAdminSession();
  await prisma.stageDefinition.update({ where: { id, stageTemplateId }, data: { isActive } });
  revalidatePath(`/presales/admin/stages/${stageTemplateId}`);
}

export async function reorderStageDefinitions(stageTemplateId: string, orderedIds: string[]) {
  await requireCurrentAdminSession();
  await prisma.$transaction(
    orderedIds.map((id, index) => prisma.stageDefinition.update({ where: { id, stageTemplateId }, data: { order: index } }))
  );
  revalidatePath(`/presales/admin/stages/${stageTemplateId}`);
}

// Deletes one stage out of a template. `JourneyStage.sourceStageDefinitionId`
// is only a lineage pointer back to the template row it was copied from —
// journeys that already copied this stage keep their own independent name/
// description/etc regardless, so it's nulled out (not restricted) before the
// delete rather than blocking it.
export async function deleteStageDefinition(id: string, stageTemplateId: string) {
  await requireCurrentAdminSession();
  await prisma.$transaction([
    prisma.journeyStage.updateMany({
      where: { sourceStageDefinitionId: id },
      data: { sourceStageDefinitionId: null },
    }),
    prisma.stageDefinition.delete({ where: { id, stageTemplateId } }),
  ]);
  revalidatePath(`/presales/admin/stages/${stageTemplateId}`);
}

// Saves every stage card on the template editor in one call — editing several
// stages used to mean clicking "Kaydet" once per card, which got tedious fast.
// Fields are named `stage_{index}_*` (same convention as QuestionListEditor's
// `question_{index}_*`), read back here and applied in a single transaction.
export async function saveAllStageDefinitions(stageTemplateId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const count = formRowCount(formData, "stageCount");

  const updates = [];
  for (let i = 0; i < count; i++) {
    const id = String(formData.get(`stage_${i}_id`) ?? "").trim();
    if (!id) continue;

    const key = String(formData.get(`stage_${i}_key`) ?? "").trim();
    const name = String(formData.get(`stage_${i}_name`) ?? "").trim();
    if (!key || !name) {
      throw new Error(`Aşama ${i + 1}: anahtar (key) ve ad zorunludur.`);
    }

    const estimatedDaysRaw = String(formData.get(`stage_${i}_estimatedDays`) ?? "").trim();

    updates.push(
      prisma.stageDefinition.update({
        where: { id, stageTemplateId },
        data: {
          key,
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
  revalidatePath(`/presales/admin/stages/${stageTemplateId}`);
}
