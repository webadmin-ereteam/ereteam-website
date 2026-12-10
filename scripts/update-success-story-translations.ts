/** Apply reviewed public case-study and partner translations without changing ENG fields or shared slugs.
 * Dry run: npx sanity exec scripts/update-success-story-translations.ts --with-user-token
 * Apply: APPLY_STORY_TRANSLATIONS=1 TRANSLATION_BACKUP_PATH=/tmp/stories-backup.json npx sanity exec scripts/update-success-story-translations.ts --with-user-token
 */
import { getCliClient } from "sanity/cli";
import { writeFile } from "node:fs/promises";
import dictionary from "../content/website/tr.json";

const translations: Record<string, string> = dictionary;
const fieldsByType: Record<string, string[]> = { successStory: ["industry", "project", "summary", "results"], partner: ["description", "areas", "useCases"] };
type Story = { _id: string; _rev: string; _type: string; tr?: Record<string, unknown>; [key: string]: unknown };

async function main() {
  const client = getCliClient({ apiVersion: "2024-01-01" }).withConfig({ useCdn: false });
  const stories = await client.fetch<Story[]>(`*[_type in ["successStory", "partner"]]`);
  const patches = stories.map((story) => {
    const values: Record<string, string | string[]> = {};
    for (const field of fieldsByType[story._type]) {
      const source = story[field];
      if (Array.isArray(source)) {
        const value = source.map((item) => typeof item === "string" ? translations[item.replace(/\s+/g, " ").trim()] || item : item);
        if (JSON.stringify(value) !== JSON.stringify(story.tr?.[field])) values[`tr.${field}`] = value;
        continue;
      }
      if (typeof source !== "string" || !source.trim()) continue;
      const value = translations[source.replace(/\s+/g, " ").trim()];
      if (!value) throw new Error(`Missing reviewed ${field}: ${story._id}`);
      if (story.tr?.[field] !== value) values[`tr.${field}`] = value;
    }
    return { story, values };
  }).filter(({ values }) => Object.keys(values).length);
  if (process.env.APPLY_STORY_TRANSLATIONS !== "1") {
    console.log(JSON.stringify({ dryRun: true, reviewed: stories.length, patches: patches.length }));
    return;
  }
  const backup = process.env.TRANSLATION_BACKUP_PATH;
  if (!backup) throw new Error("TRANSLATION_BACKUP_PATH is required before applying reviewed copy");
  await writeFile(backup, JSON.stringify(stories, null, 2), { flag: "wx", mode: 0o600 });
  let tx = client.transaction();
  for (const { story, values } of patches) {
    tx = tx.patch(story._id, (patch) => patch.ifRevisionId(story._rev).setIfMissing({ tr: {} }).set(values));
  }
  if (patches.length) await tx.commit();
  const verified = await client.fetch<Story[]>(`*[_id in $ids]`, { ids: stories.map((story) => story._id) });
  for (const before of stories) {
    const after = verified.find((story) => story._id === before._id);
    if (!after) throw new Error(`Missing story after update: ${before._id}`);
    for (const key of Object.keys(before).filter((key) => !["tr", "_rev", "_updatedAt"].includes(key))) {
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) throw new Error(`Shared or ENG data changed: ${before._id}.${key}`);
    }
    for (const field of fieldsByType[before._type]) {
      const source = before[field];
      const expected = Array.isArray(source) ? source.map((item) => typeof item === "string" ? translations[item.replace(/\s+/g, " ").trim()] || item : item) : typeof source === "string" && source.trim() ? translations[source.replace(/\s+/g, " ").trim()] : undefined;
      if (expected !== undefined && JSON.stringify(after.tr?.[field]) !== JSON.stringify(expected)) {
        throw new Error(`Translation verification failed: ${before._id}.${field}`);
      }
    }
  }
  console.log(JSON.stringify({ reviewed: stories.length, updated: patches.length, verified: verified.length, preservedEnglishAndSlugs: true }));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Translation update failed"); process.exitCode = 1; });
