import { z } from "zod";
import { careerTopic } from "./contact-intent";

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120, "Use at most 120 characters"),
  company: z.string().trim().max(160, "Use at most 160 characters"),
  email: z.string().trim().max(254, "Please enter a valid email address").email("Please enter a valid email address"),
  phone: z.string().trim().max(50, "Use at most 50 characters"),
  country: z.string().trim().min(1, "Please select your country"),
  areaOfInterest: z.string().trim().min(1, "Please select an area of interest"),
  position: z.string().trim(),
  cv: z.string().trim(),
  message: z.string().trim().min(20, "Message must be at least 20 characters").max(4000, "Use at most 4,000 characters"),
}).superRefine((form, ctx) => {
  if (form.areaOfInterest === careerTopic) {
    if (form.position.length > 160) ctx.addIssue({ code: "custom", path: ["position"], message: "Use at most 160 characters" });
    if (form.cv) {
      let valid = false;
      try {
        const url = new URL(form.cv);
        valid = url.protocol === "https:" && !url.username && !url.password && form.cv.length <= 2048;
      } catch { /* Invalid input is reported on the CV field below. */ }
      if (!valid) {
        ctx.addIssue({ code: "custom", path: ["cv"], message: "Please enter a valid HTTPS link to your CV" });
      }
    }
  } else if (!form.company) {
    ctx.addIssue({ code: "custom", path: ["company"], message: "Company name is required" });
  }
});
export type ContactFormData = z.infer<typeof contactSchema>;
