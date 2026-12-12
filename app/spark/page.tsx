import { getSparkReport } from "@/lib/spark/cache";
import { istanbulParts } from "@/lib/spark/time";
import Dashboard from "./Dashboard";
import SparkRecovery from "./SparkRecovery";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spark | Ereteam", robots: { index: false, follow: false } };

const themeInitScript = `(function(){try{var t=localStorage.getItem("spark-theme");if(t!=="dark"&&t!=="light")t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-spark-theme",t)}catch(e){}})();`;

export default async function SparkPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ year?: string | string[] }> }) {
  const { year: query } = await searchParamsPromise;
  const rawYear = Array.isArray(query) ? query[0] : query;
  const liveYear = istanbulParts(new Date()).year;
  const year = rawYear ? Number(rawYear) : liveYear;
  const theme = <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />;
  if (rawYear && !/^20\d{2}$/.test(rawYear)) return <SparkRecovery reason="invalid" year={liveYear} liveYear={liveYear} />;

  try {
    const report = await getSparkReport(year);
    if (!report) return <SparkRecovery reason="missing" year={year} liveYear={liveYear} />;
    const { snapshot, availableYears } = report;
    const reportMode = year === liveYear ? "current" : year > liveYear ? "planning" : "archive";
    return <>
      {theme}
      <Dashboard key={year} data={snapshot.data} availableYears={availableYears} liveYear={liveYear} reportMode={reportMode} sourceState={snapshot.sourceState} />
    </>;
  } catch {
    console.warn("Spark persisted report unavailable");
    return <>{theme}<SparkRecovery reason="unavailable" year={year} liveYear={liveYear} /></>;
  }
}
