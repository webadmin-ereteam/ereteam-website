/** Add missing TR fields and stable shared slugs without replacing ENG copy or existing translations.
 * Run: npx sanity exec scripts/seed-website-translations.ts --with-user-token
 * Apply only when APPLY_SITE_TRANSLATIONS=1; otherwise prints a dry-run count.
 */
import { getCliClient } from "sanity/cli";
import dictionary from "../content/website/tr.json";
import { caseStudySlug } from "../lib/website/case-studies";
import { writeFile } from "node:fs/promises";

const fields: Record<string, string[]> = { successStory: ["industry", "project", "summary", "results"], teamMember: ["title", "bio"], partner: ["description", "areas", "useCases"], jobPosting: ["title", "department", "location", "type", "description", "requirements"] };
const translations: Record<string, string> = dictionary;
type Doc = { _id: string; _type: string; tr?: Record<string, unknown>; slug?: string; project?: string; [key: string]: unknown };
function translated(value: unknown): unknown {
  if (typeof value === "string") return translations[value.replace(/\s+/g, " ").trim()];
  if (Array.isArray(value)) { const result = value.map((item) => translated(item) || item); return result.length ? result : undefined; }
  return undefined;
}
async function main() {
  const client = getCliClient({ apiVersion: "2024-01-01" });
  const docs = await client.fetch<Doc[]>(`*[_type in ["successStory", "teamMember", "partner", "jobPosting"] && !(_id in path("drafts.**")) && (_type != "jobPosting" || isActive == true)]{_id,_type,industry,project,summary,results,title,bio,description,areas,useCases,department,location,type,requirements,tr,slug}`);
  const patches = docs.map((doc) => {
    const missing: Record<string, unknown> = { tr: {} };
    for (const field of fields[doc._type]) { const value = translated(doc[field]); if (value !== undefined && doc.tr?.[field] === undefined) missing[`tr.${field}`] = value; }
    if (doc._type === "successStory" && !doc.slug && doc.project) missing.slug = caseStudySlug(doc.project);
    return { id: doc._id, values: missing };
  }).filter((patch) => Object.keys(patch.values).length > 1);
  if (process.env.APPLY_SITE_TRANSLATIONS !== "1") { console.log(JSON.stringify({ dryRun: true, documents: docs.length, patches: patches.length })); return; }
  if (process.env.TRANSLATION_BACKUP_PATH) await writeFile(process.env.TRANSLATION_BACKUP_PATH, JSON.stringify(docs, null, 2));
  let transaction = client.transaction();
  for (const patch of patches) transaction = transaction.patch(patch.id, (builder) => builder.setIfMissing(patch.values));
  if (patches.length) await transaction.commit();
  const verified = await client.withConfig({ useCdn: false }).fetch<Array<{ _id: string; tr?: Record<string, unknown>; slug?: string }>>(`*[_id in $ids]{_id,tr,slug}`, { ids: patches.map((patch) => patch.id) });
  if (verified.some((doc) => !doc.tr || Object.keys(doc.tr).length === 0)) throw new Error("TR field verification failed");
  console.log(JSON.stringify({ updated: patches.length, verified: verified.length, preservedEnglish: true, preservedExistingTranslations: true }));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Translation migration failed"); process.exitCode = 1; });
