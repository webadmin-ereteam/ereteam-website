import { withTranslations } from "./translations";
import { successStorySchema } from "./successStory";
import { teamMemberSchema } from "./teamMember";
import { partnerSchema } from "./partner";
import { certificationGroupSchema } from "./certificationGroup";
import { jobPostingSchema } from "./jobPosting";

export const schemas = [
  withTranslations(successStorySchema, ["industry", "project", "summary", "results"]),
  withTranslations(teamMemberSchema, ["title", "bio"]),
  withTranslations(partnerSchema, ["description", "areas", "useCases"]),
  withTranslations(certificationGroupSchema, ["description"]),
  withTranslations(jobPostingSchema, ["title", "department", "location", "type", "description", "requirements"]),
];
