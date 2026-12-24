import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasSparkSession } from "@/lib/spark/session";
import { sparkLoginPath } from "@/lib/spark/sessionPath";
import { getSparkReport, getBackupReports } from "@/lib/spark/cache";
import { istanbulParts } from "@/lib/spark/time";
import Dashboard from "./Dashboard";
import SparkRecovery from "./SparkRecovery";

export const dynamic = "force-dynamic";
export const viewport = { viewportFit: "cover", themeColor: "#102b37" };
export const metadata = { title: "Spark", robots: { index: false, follow: false } };

const themeInitScript = `(function(){try{var t=localStorage.getItem("spark-theme");if(t!=="dark"&&t!=="light")t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-spark-theme",t)}catch(e){}})();`;

export default async function SparkPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ year?: string | string[] }> }) {
  const { year: query } = await searchParamsPromise;
  if (!(await hasSparkSession(await cookies()))) {
    redirect(sparkLoginPath(typeof query === "string" ? "/spark?year=" + query : "/spark"));
  }
  const liveYear = istanbulParts(new Date()).year;
  const theme = <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />;
  if (query !== undefined && (Array.isArray(query) || !/^20\d{2}$/.test(query))) return <SparkRecovery reason="invalid" year={liveYear} liveYear={liveYear} />;

  const year = query === undefined ? liveYear : Number(query);
  let backup = false;
  let report;
  try {
    report = await getSparkReport(year);
  } catch (error) {
    console.error("Spark report unavailable", {
      year, reason: error instanceof Error ? error.name : "unknown",
      code: error instanceof Error && "code" in error ? error.code : undefined,
    });
    backup = true;
  }
  if (!report) {
    const stored = await getBackupReports().catch(() => null);
    if (stored) {
      report = stored.forYear(year);
      if (report) backup = true;
      else if (backup && year !== liveYear && year !== liveYear + 1) {
        return <>{theme}<SparkRecovery key={year} reason="backupMissing" year={year} liveYear={liveYear} /></>;
      }
    }
  }
  if (!report) return <>{theme}<SparkRecovery key={year} reason={backup ? "unavailable" : "missing"} year={year} liveYear={liveYear} /></>;

  const { snapshot, availableYears } = report;
  const reportMode = year === liveYear ? "current" : year > liveYear ? "planning" : "archive";
  return <>
    {theme}
    <Dashboard key={year} {...snapshot} availableYears={availableYears} liveYear={liveYear} reportMode={reportMode} backup={backup} />
  </>;
}
