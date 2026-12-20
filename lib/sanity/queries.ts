import { cache } from "react";
import type { SiteLocale } from "@/lib/website/locales";
import { localizedDocument } from "./localize";
import { caseStudySlug } from "@/lib/website/case-studies";
import { client } from "./client";

// ─── Success Stories ─────────────────────────────────────────────────────────

export interface SanitySuccessStory {
  tr?: Record<string, unknown>;
  _id: string;
  _createdAt?: string;
  _updatedAt?: string;
  industry: string;
  industryLabel?: string;
  projectKey?: string;
  slug?: string;
  project: string;
  technologies: string[];
  summary?: string;
  results?: string;
  order?: number;
}

// Share one CMS read between metadata and page rendering for the same locale.
export const getAllSuccessStories = cache(async function getAllSuccessStories(locale: SiteLocale = "en"): Promise<SanitySuccessStory[]> {
  const records = await client.fetch<SanitySuccessStory[]>(
    `*[_type == "successStory" && industry != "Government"] | order(order asc, project asc) {
      _id, _createdAt, _updatedAt, industry, project, technologies, summary, results, order, tr, slug
    }`
  );
  return records.map((record) => ({ ...localizedDocument(record, ["project", "summary", "results"], locale), industryLabel: localizedDocument(record, ["industry"], locale).industry, projectKey: record.project, slug: record.slug || caseStudySlug(record.project) }));
});

// ─── Team Members ─────────────────────────────────────────────────────────────

export interface SanityTeamMember {
  tr?: Record<string, unknown>;
  _id: string;
  name: string;
  title: string;
  region?: string;
  bio?: string;
  image?: { asset: { _ref: string } };
  imagePartners?: { asset: { _ref: string } };
  linkedIn?: string;
  order?: number;
}

export async function getPartnersBoard(locale: SiteLocale = "en"): Promise<SanityTeamMember[]> {
  const records = await client.fetch<SanityTeamMember[]>(
    `*[_type == "teamMember" && isVisible != false] | order(order asc, name asc) {
      _id, name, title, region, bio, image, imagePartners, linkedIn, order, tr
    }`
  );
  return records.map((record) => localizedDocument(record, ["title", "bio"], locale));
}

// ─── Partners ─────────────────────────────────────────────────────────────────

export interface SanityPartner {
  tr?: Record<string, unknown>;
  _id: string;
  name: string;
  logo?: { asset: { _ref: string } };
  description?: string;
  areas: string[];
  useCases: string[];
  order?: number;
}

export async function getAllPartners(locale: SiteLocale = "en"): Promise<SanityPartner[]> {
  const partners = await client.fetch<SanityPartner[]>(
    `*[_type == "partner"] | order(order asc, name asc) {
      _id, name, logo, description, areas, useCases, order, tr
    }`
  );

  // Legacy CMS copy must describe experience without claiming certification.
  return partners.map((partner) => ({
    ...localizedDocument(partner, ["description", "areas", "useCases"], locale),
    description: localizedDocument(partner, ["description"], locale).description?.replace(/\bCertified in\b/gi, "Experience with"),
  }));
}

// ─── Certifications ───────────────────────────────────────────────────────────

export interface SanityCert {
  name: string;
}

export interface SanityCertificationGroup {
  _id: string;
  vendor: string;
  description?: string;
  certifications: SanityCert[];
  colorTheme?: string;
  order?: number;
}

export async function getAllCertificationGroups(): Promise<SanityCertificationGroup[]> {
  return client.fetch(
    `*[_type == "certificationGroup"] | order(order asc, vendor asc) {
      _id, vendor, description, certifications, colorTheme, order
    }`
  );
}

// ─── Job Postings ─────────────────────────────────────────────────────────────

export interface SanityJobPosting {
  tr?: Record<string, unknown>;
  _id: string;
  title: string;
  department: string;
  location?: string;
  type?: string;
  employmentTypeKey?: string;
  locationKey?: string;
  description?: string;
  requirements: string[];
  isActive: boolean;
  publishedAt?: string;
}

export async function getAllActiveJobPostings(locale: SiteLocale = "en"): Promise<SanityJobPosting[]> {
  const records = await client.fetch<SanityJobPosting[]>(
    `*[_type == "jobPosting" && isActive == true] | order(publishedAt desc) {
      _id, title, department, location, type, description, requirements, isActive, publishedAt, tr
    }`
  );
  return records.map((record) => ({ ...localizedDocument(record, ["title", "department", "location", "type", "description", "requirements"], locale), employmentTypeKey: record.type, locationKey: record.location }));
}
