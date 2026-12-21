"use client";

import { useEffect, useState } from "react";
import { Activity, ChevronDown } from "lucide-react";
import { areas, type Area, type SystemInfo, type UsageRow } from "@/lib/operations/types";
import { useReportPrivacy } from "./ReportPrivacy";
import styles from "./systemStatus.module.css";

const stamp = (date?: string) => date ? new Date(date).toLocaleString("tr-TR", {
  timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
}) : "Henüz doğrulanmadı";
const fmt = (value: number) => value.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const size = (bytes: number) => bytes >= 1e9 ? fmt(bytes / 1e9) + " GB" : bytes >= 1e6
  ? fmt(bytes / 1e6) + " MB" : bytes >= 1000 ? fmt(bytes / 1000) + " KB" : fmt(bytes) + " B";

function Breakdown({ rows, today }: { rows: UsageRow[]; today: string }) {
  const [period, setPeriod] = useState("week");
  const dates = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(today) - i*86400000).toISOString().slice(0, 10));
  const chosen = rows.filter(r => period === "week" ? dates.includes(r.day) :
    period === "month" ? r.day.startsWith(today.slice(0, 7)) : r.day === period);
  const totals = (Object.keys(areas) as Area[]).map(area => chosen.filter(r => r.area === area)
    .reduce((acc, r) => ({ area, bytes: acc.bytes + r.bytes, queries: acc.queries + r.queries }),
      { area, bytes: 0, queries: 0 })).sort((a,b) => b.bytes - a.bytes);
  return <div className={styles.breakdown}>
    <label>Veritabanı kullanımı
      <select value={period} onChange={e => setPeriod(e.target.value)}>
        <option value="week">Son 7 gün</option><option value="month">Bu ay</option>
        {dates.map(d => <option key={d} value={d}>{d.split("-").reverse().join(".")}</option>)}
      </select>
    </label>
    {chosen.length ? <table>
      <thead><tr><th>İşlev</th><th>Sorgu</th><th>Yaklaşık veri</th></tr></thead>
      <tbody>{totals.map(t => <tr key={t.area}><th scope="row">{areas[t.area]}</th>
        <td>{fmt(t.queries)}</td><td>{size(t.bytes)}</td></tr>)}</tbody>
    </table> : <p>Bu dönemde henüz kayıt yok.</p>}
    <p>Günler UTC’ye göre ayrılır. Yalnız başarılı sorguların döndürdüğü veriler ölçülür. Bağlantı trafiği ve diğer uygulamalar hariçtir.</p>
  </div>;
}

export function SystemStatus() {
  const [privacy] = useReportPrivacy();
  const [status, setStatus] = useState<SystemInfo | null>();
  useEffect(() => {
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/spark/status", { cache: "no-store", signal: AbortSignal.timeout(14_000) });
        const value = res.ok ? await res.json() : null;
        if (active) setStatus(value);
      } catch { if (active) setStatus(null); }
    }
    void load();
    const timer = setInterval(load, 15 * 60_000);
    document.addEventListener("visibilitychange", load);
    return () => { active = false; clearInterval(timer); document.removeEventListener("visibilitychange", load); };
  }, []);
  if (status === undefined || privacy !== "normal") return null;
  if (!status) return <p className={styles.notice}>Sistem durumu alınamadı.</p>;
  const { quota, alert, check, archive, archiveDue, stale, rows } = status;
  const warnings = [];
  if (alert) warnings.push((quota?.source === "estimate" && !status.exhausted ? "Tahmini kullanım" : "Neon") +
    (alert === 100 ? " · kota dolu" : " · %" + alert + " eşiği aşıldı"));
  if (status.monitorUnavailable) warnings.push("Kontroller okunamadı");
  else if (stale) warnings.push(check ? "Günlük kontrol gecikti" : "İlk kontrol bekleniyor");
  else if (check?.timedOut?.length) warnings.push("Zaman aşımı · " + check.timedOut.join(", "));
  else if (check && (!check.spark || !check.chat || !check.article || !check.feed)) warnings.push("Günlük kontrolde sorun var");
  if (archiveDue || archive?.ok === false) warnings.push("Arşiv eşitlemesi bekliyor");
  if (!quota && !alert) warnings.push("Kota verisi yok");
  if (quota?.source === "estimate" && !alert) warnings.push("Aktarım tahmini");
  if (!rows && !alert) warnings.push("Ölçümler bekliyor");
  return <details className={styles.panel} data-warn={warnings.length > 0}>
    <summary><Activity size={16} aria-hidden="true" /><strong>Sistem durumu</strong>
      <span>{warnings.join(" · ") || "Kontroller başarılı"}</span><ChevronDown size={15} aria-hidden="true" /></summary>
    <div className={styles.grid}>
      <div>
        <h3>Aylık veri aktarımı</h3>
        {quota ? <>
          <strong>{size(quota.bytes)} / {size(quota.max)} · %{fmt(100 * quota.bytes / quota.max)}</strong>
          <p>{quota.source === "neon" ? "Neon proje verisi" : "Tahmini kullanım. Neon değeri alınamadı."} · {stamp(quota.at)}</p>
        </> : <p>{status.exhausted ? "Neon kotası doldu. Ayrıntılı kullanım alınamadı." : "Kullanım verisi alınamadı."}</p>}
        <h3>Günlük kontrol · {stamp(check?.at)}</h3>
        {check && <>
          <p>Spark · {check.spark ? (check.spark.backup ? "Yedek rapor" : "Ana rapor") + " · " + stamp(check.spark.generated) : "Güncel rapor doğrulanamadı"}</p>
          <p>Site asistanı · {check.chat ? "Yanıt verdi" : "Yanıt alınamadı"}</p>
          <p>Soro · {!check.feed ? "Akış okunamadı" : check.article ? "Son yazı yayında" : "Son yazı doğrulanamadı"}</p>
          {check.latest && <p>Son yayının tarihi · {stamp(check.latest)}</p>}
        </>}
        <p>Son başarılı arşiv eşitlemesi · {stamp(archive?.synced)}</p>
        {archive?.ok === false && <p>{archive.reason === "database" ? "Arşiv veritabanına erişilemedi" : archive.reason === "feed" ? "Soro akışı alınamadı" : "Son deneme başarısız"} · {stamp(archive.at)}</p>}
        <p>Kontrol saatleri İstanbul saatidir.</p>
      </div>
      {rows ? <Breakdown rows={rows} today={status.now.slice(0, 10)} /> :
        <p>Veritabanına erişilemediği için işlev bazında ölçümler geçici olarak kullanılamıyor.</p>}
    </div>
  </details>;
}
