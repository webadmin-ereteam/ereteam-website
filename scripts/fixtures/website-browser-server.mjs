// Preload ONLY on the isolated localhost test server. No CMS account, archive
// database, live feed or credentials are needed to exercise the actual routes.
import assignments from "../../content/website/case-solution-areas.json" with { type: "json" };

for (const key of ["DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "LINKEDIN_ACCESS_TOKEN", "LINKEDIN_REFRESH_TOKEN"]) {
  process.env[key] = "";
}
process.env.SORO_RSS_URL = "https://feed.invalid/articles";
process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ||= "website-browser";

const stories = Object.entries(assignments).map(([slug, solution], index) => ({
  _id: `sample-${index}`, slug, project: `Example project ${index}`,
  industry: solution === "finance" ? "Banking & Finance" : "Retail",
  technologies: solution === "finance" ? ["IBM Planning Analytics"] : ["SQL"],
  tr: { project: `Örnek performans değerlendirmesi ve bütçe planlaması ${index}` },
}));

const fetchLocal = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return fetchLocal(input, init);
  if (/\.api(?:cdn)?\.sanity\.io$/.test(url.hostname) && url.pathname.includes("/data/query/")) {
    const query = url.searchParams.get("query") || "";
    return Response.json({ result: query.includes("successStory") ? stories : [], ms: 1 });
  }
  if (url.hostname === "feed.invalid") return new Response(null, { status: 503 });
  throw new Error(`Outbound request blocked on the test server: ${url.hostname}`);
};
