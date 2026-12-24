import { expect, it, vi } from "vitest";
import { requireCurrentAdminSession } from "@/lib/presales/adminSession";
import * as account from "@/lib/presales/actions/account";
import * as directory from "@/lib/presales/actions/directory";
import * as documents from "@/lib/presales/actions/documents";
import * as journeys from "@/lib/presales/actions/journeys";
import * as journeyStages from "@/lib/presales/actions/journeyStages";
import * as prospects from "@/lib/presales/actions/prospects";
import * as stageTemplates from "@/lib/presales/actions/stageTemplates";
import * as surveys from "@/lib/presales/actions/surveys";

vi.mock("@/lib/server/db", () => ({ prisma: {} }));
vi.mock("@/lib/presales/drive", () => ({}));
vi.mock("@/lib/presales/adminSession", () => ({
  requireCurrentAdminSession: vi.fn(async () => { throw new Error("Unauthorized"); }),
}));

// A direct call without even valid arguments must stop at the guard before
// parsing the form, contacting Drive or querying the database.
for (const actions of [account, directory, documents, journeys, journeyStages, prospects, stageTemplates, surveys]) {
  for (const [name, action] of Object.entries(actions)) {
    it(name + " checks the current admin session first", async () => {
      await expect(Reflect.apply(action, undefined, [])).rejects.toThrow("Unauthorized");
      expect(requireCurrentAdminSession).toHaveBeenCalledOnce();
    });
  }
}
