"use server";

import { LogoInputError } from "../logo";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { uploadLogoToDrive, uploadLogoFromUrl, trashDriveFile } from "@/lib/presales/drive";
import { ALLOWED_LOGO_MIME_TYPES, MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/presales/fileUpload";
import { fileContentMatchesDeclaredType } from "@/lib/presales/fileSignature";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// The prospect belongs to the company/contact record, while Journey.name and
// its matching Drive folder deliberately remain immutable snapshots of how the
// case was created. Renaming the prospect therefore never desynchronizes an
// existing folder from its journey.
export async function updateProspectDetails(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const companyName = String(formData.get("companyName") ?? "").trim();
  const contactName = String(formData.get("contactName") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim();

  if (!companyName || !contactName || !contactEmail) {
    throw new Error("Firma adı, yetkili kişi adı ve e-posta zorunludur.");
  }
  if (!/^\S+@\S+\.\S+$/.test(contactEmail)) {
    throw new Error("Geçerli bir e-posta adresi girmelisin.");
  }

  const journey = await prisma.journey.findUniqueOrThrow({
    where: { id: journeyId },
    select: { prospectId: true },
  });

  const relatedJourneys = await prisma.journey.findMany({
    where: { prospectId: journey.prospectId },
    select: { id: true, accessToken: true },
  });

  await prisma.prospect.update({
    where: { id: journey.prospectId },
    data: { companyName, contactName, contactEmail },
  });

  revalidatePath("/presales/admin");
  for (const relatedJourney of relatedJourneys) {
    revalidatePath(`/presales/admin/journeys/${relatedJourney.id}`);
    revalidatePath(`/presales/admin/journeys/${relatedJourney.id}/settings`);
    revalidatePath(`/presales/j/${relatedJourney.accessToken}`);
  }
}

// Company logo — belongs to the Prospect (the company), not the journey, but
// is uploaded from a journey's Ayarlar tab since that's the only place an
// admin is looking at one specific company at a time.
export async function uploadCompanyLogo(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const file = formData.get("logo") as File | null;
  if (!file || file.size === 0) {
    throw new Error("Bir logo dosyası seçmelisin.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`Dosya çok büyük (maksimum ${MAX_UPLOAD_LABEL}).`);
  }
  if (!ALLOWED_LOGO_MIME_TYPES.includes(file.type)) {
    throw new Error("Logo PNG, JPG, WebP veya GIF formatında olmalı.");
  }
  if (!(await fileContentMatchesDeclaredType(file))) {
    throw new Error("Dosyanın içeriği, seçtiğin dosya türüyle uyuşmuyor.");
  }

  const journey = await prisma.journey.findUniqueOrThrow({ where: { id: journeyId } });

  const { driveFileId, thumbnailUrl } = await uploadLogoToDrive({ file, fileName: file.name });

  await prisma.prospect.update({
    where: { id: journey.prospectId },
    data: { logoDriveFileId: driveFileId, logoUrl: thumbnailUrl },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}/settings`);
  revalidatePath(`/presales/j/${journey.accessToken}`);
}

// The form shows validation failures inline. Keep Drive and database errors private.
export async function uploadCompanyLogoFromUrl(
  journeyId: string,
  _prevState: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  await requireCurrentAdminSession();
  const sourceUrl = String(formData.get("logoUrl") ?? "").trim();
  if (!sourceUrl) {
    return { error: "Bir link girmelisin." };
  }

  try {
    const journey = await prisma.journey.findUniqueOrThrow({ where: { id: journeyId } });
    const { driveFileId, thumbnailUrl } = await uploadLogoFromUrl({ sourceUrl, maxBytes: MAX_UPLOAD_BYTES });

    await prisma.prospect.update({
      where: { id: journey.prospectId },
      data: { logoDriveFileId: driveFileId, logoUrl: thumbnailUrl },
    });

    revalidatePath(`/presales/admin/journeys/${journeyId}/settings`);
    revalidatePath(`/presales/j/${journey.accessToken}`);
    return { error: null };
  } catch (err) {
    return { error: err instanceof LogoInputError ? err.message : "Logo kaydedilemedi. Lütfen tekrar deneyin." };
  }
}

export async function removeCompanyLogo(journeyId: string) {
  await requireCurrentAdminSession();
  const journey = await prisma.journey.findUniqueOrThrow({
    where: { id: journeyId },
    include: { prospect: true },
  });

  if (journey.prospect.logoDriveFileId) {
    await trashDriveFile(journey.prospect.logoDriveFileId);
  }

  await prisma.prospect.update({
    where: { id: journey.prospectId },
    data: { logoDriveFileId: null, logoUrl: null },
  });

  revalidatePath(`/presales/admin/journeys/${journeyId}/settings`);
  revalidatePath(`/presales/j/${journey.accessToken}`);
}

// Different logos crop differently against the fixed-height logo box on the
// customer page depending on their own aspect ratio/whitespace — this lets
// an admin nudge the visible portion left/center/right per company instead
// of every logo being forced to the same fixed position.
export async function setProspectLogoAlign(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const logoAlign = String(formData.get("logoAlign") ?? "left").trim();
  if (!["left", "center", "right"].includes(logoAlign)) {
    throw new Error("Geçersiz hizalama.");
  }

  const journey = await prisma.journey.findUniqueOrThrow({ where: { id: journeyId } });
  await prisma.prospect.update({ where: { id: journey.prospectId }, data: { logoAlign } });

  revalidatePath(`/presales/admin/journeys/${journeyId}/settings`);
  revalidatePath(`/presales/j/${journey.accessToken}`);
}
