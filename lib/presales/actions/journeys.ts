"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { generateAccessToken } from "@/lib/presales/tokens";
import { uploadLogoToDrive, uploadLogoFromUrl } from "@/lib/presales/drive";
import { findCurrentStage } from "@/lib/presales/stageProgress";
import { ALLOWED_LOGO_MIME_TYPES, MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/presales/fileUpload";
import { fileContentMatchesDeclaredType } from "@/lib/presales/fileSignature";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// "Firma - Ürün - 06.07.2026" — the fixed format used for both a journey's own
// `name` and the Drive folder created for it, so the two always match.
// Pinned to Istanbul time — Vercel's serverless functions run in UTC, so a
// journey created between 00:00-03:00 Istanbul time would otherwise get
// stamped with the previous UTC day's date.
function formatJourneyDate(date: Date) {
  return date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" });
}

export async function createProspectAndJourney(formData: FormData) {
  await requireCurrentAdminSession();
  const companyName = String(formData.get("companyName") ?? "").trim();
  const contactName = String(formData.get("contactName") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim();
  const contactPhone = String(formData.get("contactPhone") ?? "").trim() || null;
  const salesRepId = String(formData.get("salesRepId") ?? "").trim() || null;
  const productId = String(formData.get("productId") ?? "").trim() || null;
  const technicalLeadId = String(formData.get("technicalLeadId") ?? "").trim() || null;
  const stageTemplateId = String(formData.get("stageTemplateId") ?? "").trim();

  if (!companyName || !contactName || !contactEmail) {
    throw new Error("Şirket adı, kişi adı ve e-posta zorunludur.");
  }
  if (!salesRepId || !productId || !technicalLeadId) {
    throw new Error("Satışçı, teknik sorumlu ve ürün/uzmanlık seçimi zorunludur.");
  }
  if (!stageTemplateId) {
    throw new Error("Hangi aşama şablonuyla başlanacağı zorunludur.");
  }

  // Logo is optional here — admin may not have it on hand yet and can always
  // add it later from the journey's Ayarlar tab. Either a file upload or a
  // link works; the file wins if somehow both are given.
  const logoFile = formData.get("logo") as File | null;
  const logoSourceUrl = String(formData.get("logoUrl") ?? "").trim();
  let logoDriveFileId: string | null = null;
  let logoUrl: string | null = null;
  if (logoFile && logoFile.size > 0) {
    if (logoFile.size > MAX_UPLOAD_BYTES) {
      throw new Error(`Logo dosyası çok büyük (maksimum ${MAX_UPLOAD_LABEL}).`);
    }
    if (!ALLOWED_LOGO_MIME_TYPES.includes(logoFile.type)) {
      throw new Error("Logo PNG, JPG, WebP veya GIF formatında olmalı.");
    }
    if (!(await fileContentMatchesDeclaredType(logoFile))) {
      throw new Error("Dosyanın içeriği, seçtiğin dosya türüyle uyuşmuyor.");
    }
    const uploaded = await uploadLogoToDrive({ file: logoFile, fileName: logoFile.name });
    logoDriveFileId = uploaded.driveFileId;
    logoUrl = uploaded.thumbnailUrl;
  } else if (logoSourceUrl) {
    const uploaded = await uploadLogoFromUrl({ sourceUrl: logoSourceUrl, maxBytes: MAX_UPLOAD_BYTES });
    logoDriveFileId = uploaded.driveFileId;
    logoUrl = uploaded.thumbnailUrl;
  }

  const stageDefs = await prisma.stageDefinition.findMany({
    where: { stageTemplateId, isActive: true },
    orderBy: { order: "asc" },
  });

  const product = await prisma.product.findUnique({ where: { id: productId } });

  const createdAt = new Date();
  const name = `${companyName} - ${product?.name ?? "Ürün atanmadı"} - ${formatJourneyDate(createdAt)}`;

  // A nested write commits the company, journey and its ordered stages together.
  const journey = await prisma.journey.create({
    data: {
      prospect: { create: { companyName, contactName, contactEmail, contactPhone, logoDriveFileId, logoUrl } },
      accessToken: generateAccessToken(),
      salesRep: { connect: { id: salesRepId } },
      product: { connect: { id: productId } },
      technicalLead: { connect: { id: technicalLeadId } },
      name,
      createdAt,
      stages: {
        create: stageDefs.map((def, index) => ({
          sourceStageDefinitionId: def.id,
          key: def.key,
          name: def.name,
          description: def.description,
          customerDescription: def.customerDescription,
          customerWaitingMessage: def.customerWaitingMessage,
          customerVisible: def.customerVisible,
          surveysEnabled: def.surveysEnabled,
          estimatedDays: def.estimatedDays,
          order: def.order,
          status: index === 0 ? "active" : "pending",
        })),
      },
    },
  });

  revalidatePath("/presales/admin");
  redirect(`/presales/admin/journeys/${journey.id}`);
}

// Stages always proceed strictly in order — there is no free-form status picker.
// Only the single derived "current" stage (lib/presales/stageProgress.ts) can be
// advanced. Normally that requires any survey already sent for it to have been
// answered first (completeCurrentStage); forceCompleteCurrentStage below is the
// escape hatch for when the answer came in some other way. A case that genuinely
// needs a different flow should be built that way directly (reorder/hide
// stages), not by jumping a later stage ahead while earlier ones are still open.

export async function completeCurrentStage(journeyId: string) {
  await requireCurrentAdminSession();
  const stages = await prisma.journeyStage.findMany({
    where: { journeyId, isActive: true },
    orderBy: { order: "asc" },
  });

  const current = findCurrentStage(stages);
  if (!current) {
    throw new Error("Tamamlanacak bir aşama kalmadı.");
  }

  const pendingSurveys = await prisma.surveyInstance.count({
    where: { stageId: current.id, status: "sent" },
  });
  if (pendingSurveys > 0) {
    throw new Error(
      "Bu aşamada müşteriye gönderilmiş ama henüz cevaplanmamış bir anket var — önce onun tamamlanmasını bekle."
    );
  }

  const next = stages.find((s) => s.order > current.order);

  await prisma.$transaction([
    prisma.journeyStage.update({
      where: { id: current.id },
      data: { status: "completed", completedAt: new Date() },
    }),
    ...(next
      ? [
          prisma.journeyStage.update({
            where: { id: next.id },
            data: { status: "active", enteredAt: new Date() },
          }),
        ]
      : []),
  ]);

  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

// Same as completeCurrentStage but for when the customer answered outside the
// tool (phone, email) and the admin wants to move on without waiting on a
// sent-but-unanswered survey. Any such surveys on the current stage are
// deleted outright rather than left dangling: the customer page lists every
// "sent" survey regardless of which stage it's attached to, so leaving one
// pending on a stage the journey has already moved past would let the
// customer answer it later and re-trigger that stage's own auto-advance
// logic (`submitSurveyResponses` in j/[token]/actions.ts) against a "next
// pending stage" that's no longer the right one, since this already
// activated it out of band.
export async function forceCompleteCurrentStage(journeyId: string) {
  await requireCurrentAdminSession();
  const [stages, journey] = await Promise.all([
    prisma.journeyStage.findMany({ where: { journeyId, isActive: true }, orderBy: { order: "asc" } }),
    prisma.journey.findUniqueOrThrow({ where: { id: journeyId }, select: { accessToken: true } }),
  ]);

  const current = findCurrentStage(stages);
  if (!current) {
    throw new Error("Tamamlanacak bir aşama kalmadı.");
  }

  const next = stages.find((s) => s.order > current.order);

  await prisma.$transaction([
    prisma.surveyResponse.deleteMany({
      where: { surveyQuestionSelection: { surveyInstance: { stageId: current.id, status: "sent" } } },
    }),
    prisma.surveyQuestionSelection.deleteMany({
      where: { surveyInstance: { stageId: current.id, status: "sent" } },
    }),
    prisma.surveyInstance.deleteMany({ where: { stageId: current.id, status: "sent" } }),
    prisma.journeyStage.update({
      where: { id: current.id },
      data: { status: "completed", completedAt: new Date() },
    }),
    ...(next
      ? [
          prisma.journeyStage.update({
            where: { id: next.id },
            data: { status: "active", enteredAt: new Date() },
          }),
        ]
      : []),
  ]);

  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/surveys`);
  revalidatePath(`/presales/j/${journey.accessToken}`);
}

export async function reopenLastCompletedStage(journeyId: string) {
  await requireCurrentAdminSession();
  const stages = await prisma.journeyStage.findMany({
    where: { journeyId, isActive: true },
    orderBy: { order: "asc" },
  });

  const current = findCurrentStage(stages);
  const currentIndex = current ? stages.findIndex((s) => s.id === current.id) : stages.length;
  const previous = currentIndex > 0 ? stages[currentIndex - 1] : undefined;

  if (!previous || previous.status !== "completed") {
    throw new Error("Geri alınacak tamamlanmış bir aşama yok.");
  }

  await prisma.$transaction([
    prisma.journeyStage.update({
      where: { id: previous.id },
      data: { status: "active", completedAt: null, enteredAt: new Date() },
    }),
    ...(current
      ? [
          prisma.journeyStage.update({
            where: { id: current.id },
            data: { status: "pending", enteredAt: null },
          }),
        ]
      : []),
  ]);

  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath(`/presales/admin/journeys/${journeyId}/stages`);
}

export async function toggleProposalRequested(journeyId: string, requested: boolean) {
  await requireCurrentAdminSession();
  await prisma.journey.update({
    where: { id: journeyId },
    data: {
      proposalRequested: requested,
      proposalRequestedAt: requested ? new Date() : null,
    },
  });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath("/presales/admin");
}

export async function setJourneyOutcome(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const status = String(formData.get("status") ?? "active");
  const outcomeReason = String(formData.get("outcomeReason") ?? "").trim() || null;
  const closeDateRaw = String(formData.get("outcomeSetAt") ?? "").trim();
  const isClosed = status === "won" || status === "lost";

  await prisma.journey.update({
    where: { id: journeyId },
    data: {
      status,
      outcomeReason,
      outcomeSetAt: isClosed ? (closeDateRaw ? new Date(closeDateRaw) : new Date()) : null,
    },
  });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath("/presales/admin");
}

export async function assignSalesRep(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const salesRepId = String(formData.get("salesRepId") ?? "").trim() || null;
  const journey = await prisma.journey.update({
    where: { id: journeyId },
    data: { salesRepId },
    select: { accessToken: true },
  });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath("/presales/admin");
  revalidatePath(`/presales/j/${journey.accessToken}`);
}

export async function setJourneyLinkDisabled(journeyId: string, linkDisabled: boolean) {
  await requireCurrentAdminSession();
  await prisma.journey.update({ where: { id: journeyId }, data: { linkDisabled } });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath("/presales/admin");
}

// Independent of status/outcome — a won or lost journey can also be archived.
export async function setJourneyArchived(journeyId: string, archived: boolean) {
  await requireCurrentAdminSession();
  await prisma.journey.update({ where: { id: journeyId }, data: { archived } });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath("/presales/admin");
}

// Deletes a journey and everything in Postgres tied to it — but deliberately
// never touches Drive. The journey's Drive folder has real business files in
// it (proposals, recordings, survey exports); an automated delete there is
// unrecoverable if anything ever pointed at the wrong folder, unlike a DB
// row. So Drive cleanup stays a manual step — the Ayarlar tab links straight
// to the folder and warns about this before the delete, and again in the
// confirm prompt itself. `Prospect` is left alone too (a company record can
// outlive any one journey).
export async function deleteJourney(journeyId: string) {
  await requireCurrentAdminSession();
  await prisma.$transaction([
    prisma.document.deleteMany({ where: { journeyId } }),
    prisma.surveyResponse.deleteMany({
      where: { surveyQuestionSelection: { surveyInstance: { journeyId } } },
    }),
    prisma.surveyQuestionSelection.deleteMany({ where: { surveyInstance: { journeyId } } }),
    prisma.surveyInstance.deleteMany({ where: { journeyId } }),
    prisma.journeyStage.deleteMany({ where: { journeyId } }),
    prisma.journey.delete({ where: { id: journeyId } }),
  ]);
  revalidatePath("/presales/admin");
  redirect("/presales/admin");
}

// --- Bulk actions (Dashboard: select several journeys, apply one change to all) ---

function revalidateJourneys(journeyIds: string[]) {
  revalidatePath("/presales/admin");
  for (const id of journeyIds) revalidatePath(`/presales/admin/journeys/${id}`);
}

export async function bulkSetJourneyStatus(journeyIds: string[], status: string) {
  await requireCurrentAdminSession();
  if (journeyIds.length === 0) return;
  await prisma.journey.updateMany({
    where: { id: { in: journeyIds } },
    data: {
      status,
      outcomeSetAt: status === "won" || status === "lost" ? new Date() : null,
    },
  });
  revalidateJourneys(journeyIds);
}

export async function bulkAssignSalesRep(journeyIds: string[], salesRepId: string | null) {
  await requireCurrentAdminSession();
  if (journeyIds.length === 0) return;
  const journeys = await prisma.journey.findMany({
    where: { id: { in: journeyIds } },
    select: { accessToken: true },
  });
  await prisma.journey.updateMany({ where: { id: { in: journeyIds } }, data: { salesRepId } });
  revalidateJourneys(journeyIds);
  for (const j of journeys) revalidatePath(`/presales/j/${j.accessToken}`);
}

export async function bulkSetJourneyLinkDisabled(journeyIds: string[], linkDisabled: boolean) {
  await requireCurrentAdminSession();
  if (journeyIds.length === 0) return;
  await prisma.journey.updateMany({ where: { id: { in: journeyIds } }, data: { linkDisabled } });
  revalidateJourneys(journeyIds);
}

export async function bulkSetJourneyArchived(journeyIds: string[], archived: boolean) {
  await requireCurrentAdminSession();
  if (journeyIds.length === 0) return;
  await prisma.journey.updateMany({ where: { id: { in: journeyIds } }, data: { archived } });
  revalidateJourneys(journeyIds);
}
