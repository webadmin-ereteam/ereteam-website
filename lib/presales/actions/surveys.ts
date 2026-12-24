"use server";

import { formRowCount } from "../formRows";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { encodeOtherOption } from "@/lib/presales/surveyOptions";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// --- Shared question parsing (used by both survey templates and per-case surveys) ---

function parseQuestionSlots(formData: FormData) {
  const count = formRowCount(formData, "questionCount");

  type RawQuestion = {
    text: string;
    type: string;
    options: string[];
    required: boolean;
    conditionOnIndex: number | null;
    conditionValues: string[];
  };

  // First pass: read each slot as authored in the editor. Blank slots (no text)
  // are kept as `null` placeholders so we can still translate an editor-index
  // condition reference (e.g. "depends on slot 3") into the right final `order`
  // even when an earlier slot was left empty and therefore dropped below.
  const rawSlots: (RawQuestion | null)[] = [];
  for (let i = 0; i < count; i++) {
    const text = String(formData.get(`question_${i}_text`) ?? "").trim();
    if (!text) {
      rawSlots.push(null);
      continue;
    }

    const optionTexts = formData.getAll(`question_${i}_option`).map((o) => String(o));
    const optionOtherFlags = formData.getAll(`question_${i}_option_isOther`).map((o) => String(o));
    const options: string[] = [];
    optionTexts.forEach((raw, idx) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      options.push(optionOtherFlags[idx] === "1" ? encodeOtherOption(trimmed) : trimmed);
    });

    const conditionOnRaw = String(formData.get(`question_${i}_conditionOn`) ?? "").trim();
    const conditionOnIndex = conditionOnRaw !== "" && !Number.isNaN(Number(conditionOnRaw)) ? Number(conditionOnRaw) : null;
    const conditionValues = formData.getAll(`question_${i}_conditionValue`).map((v) => String(v)).filter(Boolean);

    rawSlots.push({
      text,
      type: String(formData.get(`question_${i}_type`) ?? "short_text"),
      options,
      required: formData.get(`question_${i}_required`) === "on",
      conditionOnIndex,
      conditionValues,
    });
  }

  // Map original editor slot index -> final order (blank slots are skipped).
  const slotToOrder = new Map<number, number>();
  let order = 0;
  rawSlots.forEach((slot, i) => {
    if (slot) {
      slotToOrder.set(i, order);
      order++;
    }
  });

  const questions = rawSlots
    .map((slot, i) => {
      if (!slot) return null;
      const conditionOnOrder =
        slot.conditionOnIndex !== null && slotToOrder.has(slot.conditionOnIndex)
          ? slotToOrder.get(slot.conditionOnIndex)!
          : null;

      return {
        text: slot.text,
        type: slot.type,
        options: slot.options.length > 0 ? slot.options : undefined,
        required: slot.required,
        order: slotToOrder.get(i)!,
        conditionOnOrder,
        conditionValues:
          conditionOnOrder !== null && slot.conditionValues.length > 0 ? slot.conditionValues : undefined,
      };
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);

  return questions;
}

// --- Survey templates (named, reusable question lists — not tied to a stage) ---

export async function createSurveyTemplate(formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    throw new Error("Şablon adı zorunludur.");
  }

  const template = await prisma.surveyTemplate.create({ data: { name } });
  revalidatePath("/presales/admin/survey-templates");
  redirect(`/presales/admin/survey-templates/${template.id}`);
}

// Mirrors duplicateStageTemplate — same fixed "(kopya)" suffix rather than a
// counter, so duplicating the same template repeatedly just keeps stacking
// "(kopya) (kopya)"; nothing currently enforces unique template names (no
// DB constraint), this is purely so two templates never look identical in
// the list by accident.
export async function duplicateSurveyTemplate(id: string) {
  await requireCurrentAdminSession();
  const source = await prisma.surveyTemplate.findUniqueOrThrow({
    where: { id },
    include: { items: { orderBy: { order: "asc" } } },
  });

  await prisma.surveyTemplate.create({
    data: {
      name: `${source.name} (kopya)`,
      items: {
        create: source.items.map((item) => ({
          text: item.text,
          type: item.type,
          options: item.options ?? Prisma.JsonNull,
          required: item.required,
          order: item.order,
          conditionOnOrder: item.conditionOnOrder,
          conditionValues: item.conditionValues ?? Prisma.JsonNull,
        })),
      },
    },
  });

  revalidatePath("/presales/admin/survey-templates");
}

export async function renameSurveyTemplate(id: string, formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    throw new Error("Şablon adı zorunludur.");
  }
  await prisma.surveyTemplate.update({ where: { id }, data: { name } });
  revalidatePath(`/presales/admin/survey-templates/${id}`);
  revalidatePath("/presales/admin/survey-templates");
}

export async function updateSurveyTemplate(id: string, formData: FormData) {
  await requireCurrentAdminSession();
  // Renaming is handled entirely by the separate `renameSurveyTemplate` form
  // above this one on the page — this form only ever submits question fields,
  // so `name` is deliberately not read or required here.
  const questions = parseQuestionSlots(formData);

  await prisma.$transaction([
    prisma.surveyTemplateItem.deleteMany({ where: { surveyTemplateId: id } }),
    prisma.surveyTemplate.update({
      where: { id },
      data: { items: { create: questions } },
    }),
  ]);

  revalidatePath(`/presales/admin/survey-templates/${id}`);
  revalidatePath("/presales/admin/survey-templates");
}

export async function deleteSurveyTemplate(id: string) {
  await requireCurrentAdminSession();
  await prisma.surveyTemplate.delete({ where: { id } });
  revalidatePath("/presales/admin/survey-templates");
}

// --- Surveys (per-case, optionally started from a template, then customized) ---

export async function createSurveyInstance(formData: FormData) {
  await requireCurrentAdminSession();
  const journeyId = String(formData.get("journeyId") ?? "").trim();
  const stageId = String(formData.get("stageId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const questions = parseQuestionSlots(formData);

  if (!journeyId || !stageId || !title || questions.length === 0) {
    throw new Error("Journey, aşama, başlık ve en az bir soru zorunludur.");
  }

  await prisma.journeyStage.findUniqueOrThrow({ where: { id: stageId, journeyId }, select: { id: true } });
  await prisma.surveyInstance.create({
    data: { journeyId, stageId, title, selections: { create: questions } },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}/surveys`);
  redirect(`/presales/admin/journeys/${journeyId}/surveys`);
}

export async function sendSurveyInstance(surveyInstanceId: string, journeyId: string) {
  await requireCurrentAdminSession();
  await prisma.surveyInstance.update({
    where: { id: surveyInstanceId, journeyId, status: "draft" },
    data: { status: "sent", sentAt: new Date() },
  });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
}

// Only draft surveys are editable — once sent, a customer may already be
// looking at (or have answered) the questions, so changing them afterward
// would silently invalidate their answers. Mirrors updateSurveyTemplate's
// delete-and-recreate approach; safe here too since a draft survey can't yet
// have any SurveyResponse rows (those only exist once a customer has seen it).
export async function updateSurveyInstance(surveyInstanceId: string, journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const survey = await prisma.surveyInstance.findUniqueOrThrow({ where: { id: surveyInstanceId, journeyId } });
  if (survey.status !== "draft") {
    throw new Error("Sadece taslak durumundaki anketler düzenlenebilir.");
  }

  const title = String(formData.get("title") ?? "").trim();
  const questions = parseQuestionSlots(formData);

  if (!title || questions.length === 0) {
    throw new Error("Başlık ve en az bir soru zorunludur.");
  }

  await prisma.$transaction([
    prisma.surveyQuestionSelection.deleteMany({ where: { surveyInstanceId } }),
    prisma.surveyInstance.update({
      where: { id: surveyInstanceId, journeyId, status: "draft" },
      data: { title, selections: { create: questions } },
    }),
  ]);

  revalidatePath(`/presales/admin/journeys/${journeyId}/surveys`);
  redirect(`/presales/admin/journeys/${journeyId}/surveys`);
}

// Deletes a sent or completed survey — e.g. it was sent to the wrong stage,
// or the customer no longer needs to answer it. This also removes it from
// the customer's screen (it's just gone from `journey.surveyInstances`, same
// mechanism the customer page already filters on). If the survey had been
// answered, the auto-archived Excel snapshot in Drive (`survey_export`
// Document, created in j/[token]/actions.ts on completion) is deliberately
// left untouched — same "never touch Drive automatically" rule as
// deleteJourney — so the answers survive in Drive even after the DB rows
// (SurveyResponse/SurveyQuestionSelection/SurveyInstance) are gone.
export async function deleteSurveyInstance(surveyInstanceId: string, journeyId: string) {
  await requireCurrentAdminSession();
  const survey = await prisma.surveyInstance.findUniqueOrThrow({
    where: { id: surveyInstanceId, journeyId },
    include: { journey: { select: { accessToken: true } } },
  });

  await prisma.$transaction([
    prisma.surveyResponse.deleteMany({ where: { surveyQuestionSelection: { surveyInstanceId } } }),
    prisma.surveyQuestionSelection.deleteMany({ where: { surveyInstanceId } }),
    prisma.surveyInstance.delete({ where: { id: surveyInstanceId, journeyId } }),
  ]);

  revalidatePath(`/presales/admin/journeys/${journeyId}/surveys`);
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/j/${survey.journey.accessToken}`);
}
