"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { uploadFileToDrive, copyExistingDriveFile, extractDriveFileId } from "@/lib/presales/drive";
import { ALLOWED_UPLOAD_LABEL, ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/presales/fileUpload";
import { fileContentMatchesDeclaredType } from "@/lib/presales/fileSignature";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";
import { DOCUMENT_TYPES } from "@/lib/presales/documentTypes";

// --- Documents ---

export async function uploadDocument(formData: FormData) {
  await requireCurrentAdminSession();
  const journeyId = String(formData.get("journeyId") ?? "").trim();
  const stageId = String(formData.get("stageId") ?? "").trim() || null;
  const type = String(formData.get("type") ?? "other").trim();
  const title = String(formData.get("title") ?? "").trim();
  const customerVisible = formData.get("customerVisible") === "on";
  const file = formData.get("file") as File | null;

  if (!journeyId || !title || !file || file.size === 0) {
    throw new Error("Journey, başlık ve dosya zorunludur.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`Dosya çok büyük (maksimum ${MAX_UPLOAD_LABEL}).`);
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.type)) {
    throw new Error(`Desteklenmeyen dosya türü — izin verilenler: ${ALLOWED_UPLOAD_LABEL}.`);
  }
  if (!(await fileContentMatchesDeclaredType(file))) {
    throw new Error("Dosyanın içeriği, seçtiğin dosya türüyle uyuşmuyor.");
  }
  if (!DOCUMENT_TYPES.includes(type as (typeof DOCUMENT_TYPES)[number])) {
    throw new Error("Geçersiz belge türü.");
  }

  const journey = await prisma.journey.findUniqueOrThrow({ where: { id: journeyId } });
  if (stageId) {
    const stage = await prisma.journeyStage.findFirst({ where: { id: stageId, journeyId }, select: { id: true } });
    if (!stage) throw new Error("Seçilen aşama bu journey'ye ait değil.");
  }

  const { driveFileId, webViewLink, folderId } = await uploadFileToDrive({
    file,
    fileName: file.name,
    journeyName: journey.name,
    documentType: type,
    existingFolderId: journey.driveFolderId,
  });

  if (!journey.driveFolderId) {
    await prisma.journey.update({ where: { id: journeyId }, data: { driveFolderId: folderId } });
  }

  await prisma.document.create({
    data: {
      journeyId,
      stageId,
      type,
      title,
      driveFileId,
      driveWebViewLink: webViewLink,
      customerVisible,
      uploadedBy: "admin",
    },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}/documents`);
  revalidatePath(`/presales/j/${journey.accessToken}`);
}

// For files that already exist elsewhere in Drive (typically meeting
// recordings, ~40-50MB each, already saved there as a matter of course) —
// copies the file server-to-server instead of downloading and re-uploading
// it through the browser, which would also hit the 4MB upload guard above.
// Requires the service account to already have read access to the source
// file (e.g. it lives in the same Shared Drive, or is shared with the
// service account's email directly) — otherwise the copy fails with a 404.
export async function linkExistingDriveFile(formData: FormData) {
  await requireCurrentAdminSession();
  const journeyId = String(formData.get("journeyId") ?? "").trim();
  const stageId = String(formData.get("stageId") ?? "").trim() || null;
  const type = String(formData.get("type") ?? "meeting_note").trim();
  const title = String(formData.get("title") ?? "").trim();
  const customerVisible = formData.get("customerVisible") === "on";
  const driveSource = String(formData.get("driveSource") ?? "").trim();

  if (!journeyId || !title || !driveSource) {
    throw new Error("Journey, başlık ve Drive dosya linki/ID'si zorunludur.");
  }
  if (!DOCUMENT_TYPES.includes(type as (typeof DOCUMENT_TYPES)[number])) {
    throw new Error("Geçersiz belge türü.");
  }

  const journey = await prisma.journey.findUniqueOrThrow({ where: { id: journeyId } });
  if (stageId) {
    const stage = await prisma.journeyStage.findFirst({ where: { id: stageId, journeyId }, select: { id: true } });
    if (!stage) throw new Error("Seçilen aşama bu journey'ye ait değil.");
  }

  const { driveFileId, webViewLink, folderId } = await copyExistingDriveFile({
    sourceFileId: extractDriveFileId(driveSource),
    fileName: title,
    journeyName: journey.name,
    documentType: type,
    existingFolderId: journey.driveFolderId,
  });

  if (!journey.driveFolderId) {
    await prisma.journey.update({ where: { id: journeyId }, data: { driveFolderId: folderId } });
  }

  await prisma.document.create({
    data: {
      journeyId,
      stageId,
      type,
      title,
      driveFileId,
      driveWebViewLink: webViewLink,
      customerVisible,
      uploadedBy: "admin",
    },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}/documents`);
  revalidatePath(`/presales/j/${journey.accessToken}`);
}
