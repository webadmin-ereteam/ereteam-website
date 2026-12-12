"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SparkReportPair } from "@/lib/spark/types";
import Dashboard from "./Dashboard";

export default function SparkRecovery({ year, liveYear, reason }: {
  year: number;
  liveYear: number;
  reason: "unavailable" | "invalid" | "missing";
}) {
  const router = useRouter();
  const [reports, setReports] = useState<SparkReportPair>();
  const [selected, setSelected] = useState(year);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const eligible = reason === "unavailable" && (year === liveYear || year === liveYear + 1);

  async function openReport() {
    if (busy || !eligible) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/spark/temporary", {
        method: "POST", cache: "no-store", headers: { "X-Spark-Report": "temporary" },
      });
      if (response.status === 401) {
        router.push("/spark/login?next=" + encodeURIComponent(location.pathname + location.search));
        return;
      }
      if (!response.ok) {
        const body = await response.json();
        setError(body.error || "Geçici rapor alınamadı.");
        return;
      }
      if (!response.body || !response.headers.get("content-type")?.startsWith("application/gzip")) {
        throw new Error("Invalid temporary response");
      }
      const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
      const body: SparkReportPair = await new Response(stream).json();
      if (Number(body.current.data.reportDate.slice(0, 4)) !== liveYear ||
          Number(body.planning.data.reportDate.slice(0, 4)) !== liveYear + 1) {
        setError("Rapor yılı değişti. Sayfayı yenileyin.");
        return;
      }
      setReports(body);
    } catch {
      setError("Rapor alınamadı. Lütfen tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  if (reports) {
    const planning = selected !== liveYear;
    const snapshot = planning ? reports.planning : reports.current;
    return <Dashboard key={selected} {...snapshot} liveYear={liveYear} availableYears={[liveYear, liveYear + 1]}
      reportMode={planning ? "planning" : "current"} temporary={{ hidden, selectYear: (value, masked) => {
        setHidden(masked);
        setSelected(value);
        window.history.replaceState(null, "", value === liveYear ? "/spark" : `/spark?year=${value}`);
      } }} />;
  }

  const title = reason === "invalid" ? "Geçersiz rapor yılı" : reason === "missing"
    ? `${year} raporu bulunamadı` : "Kayıtlı rapora ulaşılamıyor";
  return <section className="min-h-screen bg-slate-950 px-5 text-white flex items-center justify-center" lang="tr">
    <div className="max-w-lg rounded-3xl border border-white/10 bg-white/5 p-7">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-sky-300">Ereteam Spark</p>
      <h1 className="mt-3 text-2xl font-bold">{title}</h1>
      <p className="mt-4 text-sm leading-6 text-slate-200">
        {eligible ? `HubSpot verileriyle ${liveYear} ve ${liveYear + 1} raporlarını geçici olarak açabilirsiniz. Bu görünümde CRM kayıtları değiştirilemez ve arşive yeni rapor kaydedilmez.`
          : reason === "unavailable" ? "Geçmiş yıllar yalnızca kayıtlı rapordan görüntülenebilir."
          : "Rapor yılını kontrol edin veya güncel rapora dönün."}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4 text-sm font-semibold">
        {eligible && <button type="button" onClick={openReport} disabled={busy}
          className="cursor-pointer rounded-xl bg-sky-200 px-4 py-3 text-slate-950 hover:bg-sky-100 disabled:cursor-wait">
          {busy ? "HubSpot verileri alınıyor…" : "HubSpot’tan raporu aç"}
        </button>}
        {reason === "unavailable" && <button type="button" className="cursor-pointer underline underline-offset-4" disabled={busy}
          onClick={() => location.reload()}>Tekrar dene</button>}
        {!eligible && <Link className="underline underline-offset-4" href="/spark">Güncel rapora dön</Link>}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-amber-200">{error}</p>}
    </div>
  </section>;
}
