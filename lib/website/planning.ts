import content from "@/content/website/planning.json";
export const planningPages = content;
export const planningPage = (path: string) => planningPages.find((page) => page.path === path);
export const financeArticle = (title: string) => (/\b(planning|budget(?:ing|s)?|forecast|fp&a|finance|financial|scenario|consolidation|tm1|capex|opex|workforce)\b/i.test(title) || /bütçe|butce|planlama|tahmin|finans|senaryo|konsolidasyon/i.test(title)) && !/\b(mdm|master data)\b|ana veri/i.test(title);
export const articleRedirects: Record<string, string> = {
  "ibm-planning-analytics-versus-anaplan-compared": "ibm-planning-analytics-vs-anaplan-compared",
  "how-to-reduce-enterprise-budgeting-cycle-time": "how-to-reduce-budgeting-cycle-time-in-complex-enterprises",
};
