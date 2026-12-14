"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SparkReports } from "@/lib/spark/types";
import { sparkLoginPath } from "@/lib/spark/sessionPath";
import Dashboard from "./Dashboard";
import { SystemStatus } from "./SystemStatus";

export default function SparkRecovery({ year, liveYear, reason }: {
  year: number;
  liveYear: number;
  reason: "unavailable" | "invalid" | "missing" | "backupMissing";
}) {
  const router = useRouter();
  const [reports, setReports] = useState<SparkReports>();
  const [selected, setSelected] = useState(year);
  const [busy, setBusy] = useState(false);
  const [retrying, startRetry] = useTransition();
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
        router.push(sparkLoginPath(location.pathname + location.search));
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
      const body: SparkReports = await new Response(stream).json();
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
    const snapshots = [reports.current, reports.planning, ...reports.history];
    const availableYears = snapshots.map(s => Number(s.data.reportDate.slice(0, 4))).sort((a, b) => a - b);
    const snapshot = snapshots.find(s => Number(s.data.reportDate.slice(0, 4)) === selected) ?? reports.current;
    return <Dashboard key={selected} {...snapshot} liveYear={liveYear} availableYears={availableYears}
      reportMode={selected === liveYear ? "current" : selected < liveYear ? "archive" : "planning"} temporary={{ selectYear: (value) => {
        setSelected(value);
        window.history.replaceState(null, "", value === liveYear ? "/spark" : `/spark?year=${value}`);
      } }} />;
  }

  const title = reason === "invalid" ? "Geçersiz rapor yılı" : (reason === "missing" || reason === "backupMissing")
    ? `${year} raporu bulunamadı` : "Kayıtlı rapora ulaşılamıyor";
  return <section className="min-h-screen bg-slate-950 px-5 text-white flex items-center justify-center" lang="tr">
    <div className="max-w-lg rounded-3xl border border-white/10 bg-white/5 p-7">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-sky-300">Ereteam Spark</p>
      <h1 className="mt-3 text-2xl font-bold">{title}</h1>
      <p className="mt-4 text-sm leading-6 text-slate-200">
        {eligible ? `HubSpot’tan güncel, geçmiş ve planlama raporlarını geçici olarak açabilirsiniz. Bu görünümde kayıtlar değiştirilemez.`
          : reason === "backupMissing" ? "Bu yıl yedek raporda yer almıyor. Ana arşive şu anda ulaşılamıyor."
          : reason === "unavailable" ? "Güncel rapora dönüp HubSpot’tan geçmiş yılları da açabilirsiniz."
          : reason === "missing" && year === liveYear ? "Güncel rapor henüz hazır değil. Bir süre sonra yeniden deneyin."
          : "Rapor yılını kontrol edin veya güncel rapora dönün."}
      </p>
      <SystemStatus />
      <div className="mt-6 flex flex-wrap items-center gap-4 text-sm font-semibold">
        {eligible && <button type="button" onClick={openReport} disabled={busy || retrying}
          className="cursor-pointer rounded-xl bg-sky-200 px-4 py-3 text-slate-950 hover:bg-sky-100 disabled:cursor-wait">
          {busy ? "HubSpot verileri alınıyor…" : "HubSpot’tan raporu aç"}
        </button>}
        {reason !== "invalid" && <button type="button" className="cursor-pointer underline underline-offset-4" disabled={busy || retrying}
          onClick={() => { setError(""); startRetry(() => router.refresh()); }}>{retrying ? "Yeniden deneniyor…" : "Tekrar dene"}</button>}
        {(reason === "invalid" || year !== liveYear) && <Link className="underline underline-offset-4" href="/spark">Güncel rapora dön</Link>}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-amber-200">{error}</p>}
    </div>
  </section>;
}
