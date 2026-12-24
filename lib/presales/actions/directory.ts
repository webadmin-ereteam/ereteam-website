"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";

// --- Sales reps ---

export async function createSalesRep(formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim() || null;

  if (!name || !email) {
    throw new Error("Ad ve e-posta zorunludur.");
  }

  await prisma.salesRep.create({ data: { name, email, phone, title } });
  revalidatePath("/presales/admin/sales-reps");
  revalidatePath("/presales/admin/prospects/new");
}

export async function setSalesRepActive(id: string, isActive: boolean) {
  await requireCurrentAdminSession();
  await prisma.salesRep.update({ where: { id }, data: { isActive } });
  revalidatePath("/presales/admin/sales-reps");
  revalidatePath("/presales/admin/prospects/new");
}

export async function updateSalesRep(id: string, formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim() || null;

  if (!name || !email) {
    throw new Error("Ad ve e-posta zorunludur.");
  }

  await prisma.salesRep.update({ where: { id }, data: { name, email, phone, title } });
  revalidatePath("/presales/admin/sales-reps");
  revalidatePath("/presales/admin/prospects/new");
  revalidatePath("/presales/admin");
}

export async function deleteSalesRep(id: string) {
  await requireCurrentAdminSession();
  // Journey.salesRepId -> SalesRep has ON DELETE SET NULL, so any case currently
  // assigned to this rep is simply left unassigned rather than blocking deletion.
  await prisma.salesRep.delete({ where: { id } });
  revalidatePath("/presales/admin/sales-reps");
  revalidatePath("/presales/admin/prospects/new");
}

// --- Technical leads (mirrors sales reps exactly — see TechnicalLead in
// schema.prisma for why this is a separate, customer-invisible role) ---

export async function createTechnicalLead(formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim() || null;

  if (!name || !email) {
    throw new Error("Ad ve e-posta zorunludur.");
  }

  await prisma.technicalLead.create({ data: { name, email, phone, title } });
  revalidatePath("/presales/admin/technical-leads");
  revalidatePath("/presales/admin/prospects/new");
}

export async function setTechnicalLeadActive(id: string, isActive: boolean) {
  await requireCurrentAdminSession();
  await prisma.technicalLead.update({ where: { id }, data: { isActive } });
  revalidatePath("/presales/admin/technical-leads");
  revalidatePath("/presales/admin/prospects/new");
}

export async function updateTechnicalLead(id: string, formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim() || null;

  if (!name || !email) {
    throw new Error("Ad ve e-posta zorunludur.");
  }

  await prisma.technicalLead.update({ where: { id }, data: { name, email, phone, title } });
  revalidatePath("/presales/admin/technical-leads");
  revalidatePath("/presales/admin/prospects/new");
  revalidatePath("/presales/admin");
}

export async function deleteTechnicalLead(id: string) {
  await requireCurrentAdminSession();
  // Journey.technicalLeadId -> TechnicalLead has ON DELETE SET NULL, same as
  // deleteSalesRep — any case currently assigned is simply left unassigned.
  await prisma.technicalLead.delete({ where: { id } });
  revalidatePath("/presales/admin/technical-leads");
  revalidatePath("/presales/admin/prospects/new");
}

export async function assignTechnicalLead(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const technicalLeadId = String(formData.get("technicalLeadId") ?? "").trim() || null;
  await prisma.journey.update({ where: { id: journeyId }, data: { technicalLeadId } });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
  revalidatePath("/presales/admin");
}

// --- Products / expertise areas ---

export async function createProduct(formData: FormData) {
  await requireCurrentAdminSession();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!name) {
    throw new Error("Ürün/uzmanlık adı zorunludur.");
  }

  await prisma.product.create({ data: { name, description } });
  revalidatePath("/presales/admin/products");
  revalidatePath("/presales/admin/prospects/new");
}

export async function setProductActive(id: string, isActive: boolean) {
  await requireCurrentAdminSession();
  await prisma.product.update({ where: { id }, data: { isActive } });
  revalidatePath("/presales/admin/products");
  revalidatePath("/presales/admin/prospects/new");
}

export async function deleteProduct(id: string) {
  await requireCurrentAdminSession();
  // Journey.productId -> Product has ON DELETE SET NULL, so any case currently
  // assigned to this product is simply left unassigned rather than blocking
  // deletion — mirrors deleteSalesRep.
  await prisma.product.delete({ where: { id } });
  revalidatePath("/presales/admin/products");
  revalidatePath("/presales/admin/prospects/new");
}

export async function assignProduct(journeyId: string, formData: FormData) {
  await requireCurrentAdminSession();
  const existing = await prisma.journey.findUnique({ where: { id: journeyId }, select: { productId: true } });
  if (existing?.productId) {
    throw new Error("Ürün, journey oluşturulduktan sonra değiştirilemez.");
  }
  const productId = String(formData.get("productId") ?? "").trim() || null;
  await prisma.journey.update({ where: { id: journeyId }, data: { productId } });
  revalidatePath(`/presales/admin/journeys/${journeyId}`);
}
