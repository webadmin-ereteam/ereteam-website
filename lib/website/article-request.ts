import { cache } from "react";
import { resolveSoroArticle } from "@/lib/soro";

// Root language, metadata and article body must describe the same feed revision.
export const articleForRequest = cache(resolveSoroArticle);
