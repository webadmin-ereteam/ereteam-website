"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Bot, Database, Download, Send, X } from "lucide-react";
import styles from "./sparkChat.module.css";

import type { SparkChatExecutionResult as QueryResult } from "@/lib/spark/chat";
import { compactContext, sparkContextLimits, type SparkChatHistoryItem as HistoryItem } from "@/lib/spark/chatContext";
import { recordWorkbook } from "@/lib/spark/recordWorkbook";
import { sparkTimestamp } from "@/lib/spark/calculation";
import { sparkLoginPath, sparkSessionExpired } from "@/lib/spark/sessionPath";

type Column = Extract<QueryResult, { kind: "records" }>["columns"][number];

const suggestions = [
  "Türkiye faturaları ne kadar?",
  "Bu ay beklenen faturaların detaylarını göster",
  "Weighted pipeline ülke bazında",
  "Forecast coverage yüzde kaç?",
];

function formatCell(value: string, format: Column["format"]) {
  if (!value) return "—";
  if (format === "currency") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(Number(value) || 0);
  if (format === "date") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "short", year: "numeric", timeZone: "Europe/Istanbul" }).format(date);
  }
  return value;
}

function dataFileDate() {
  const parts = new Intl.DateTimeFormat("en", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Istanbul" }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function ResultView({ result }: { result: QueryResult }) {
  const [exporting, setExporting] = useState(false);
  const time = sparkTimestamp(result.queriedAt);
  if (result.kind === "metric") return (
    <section className={styles.metricResult}>
      <span>{result.title}</span>
      <strong>{result.formattedValue}</strong>
      <p className={styles.interpretation}>{result.interpretation}</p>
      <small>{result.recordCount} HubSpot kaydı · Canlı sorgu {time}</small>
    </section>
  );
  if (result.kind === "breakdown") return (
    <section className={styles.breakdownResult}>
      <header><span>{result.title}</span><small>{result.groupLabel} kırılımı · Canlı {time}</small></header>
      <p className={styles.answerText}>{result.summary}</p>
      <div className={styles.breakdownGrid}>{result.items.map((item) => <article key={item.key}><span>{item.label}</span><strong>{item.formattedValue}</strong><small>{item.recordCount} kayıt</small></article>)}</div>
      <p className={styles.interpretation}>{result.interpretation}</p>
    </section>
  );
  if (result.kind === "text") return (
    <section className={styles.textResult}>
      <span>{result.title}</span><p>{result.text}</p>
      {result.interpretation && <p className={styles.interpretation}>{result.interpretation}</p>}
      <small>{result.snapshotLabel ?? "Yanıt"} · {time}</small>
    </section>
  );
  const exportExcel = async () => {
    if (!result.records.length || exporting) return;
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const worksheet = XLSX.utils.json_to_sheet(result.records.map((record) => {
        const row: Record<string, string | number> = {};
        for (const column of result.columns) {
          const value = record.values[column.key] ?? "";
          if (column.format === "currency") {
            const numeric = value === "" ? null : Number(value);
            row[column.label] = numeric != null && Number.isFinite(numeric) ? numeric : value;
          } else if (column.format === "date") {
            row[column.label] = formatCell(value, "date");
          } else {
            row[column.label] = value;
          }
        }
        row["HubSpot URL"] = record.url;
        return row;
      }));
      worksheet["!cols"] = [...result.columns.map((column) => ({ wch: column.format === "currency" ? 16 : column.format === "date" ? 14 : 26 })), { wch: 48 }];
      const workbook = recordWorkbook(XLSX.utils, worksheet, {
        title: result.title, source: "Canlı HubSpot sorgusu", updated: result.queriedAt,
        shown: result.records.length, matched: result.totalRecords, period: result.calculation?.period,
        selection: result.calculation?.selection, explanation: result.calculation?.formula ?? result.interpretation,
      });
      const scope = result.title.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
      XLSX.writeFile(workbook, `spark-chat-${scope || "kayitlar"}-${dataFileDate()}.xlsx`, { compression: true });
    } finally {
      setExporting(false);
    }
  };
  return (
    <section className={styles.recordsResult}>
      <div className={styles.resultHeader}>
        <div><b>{result.title}</b><p className={styles.interpretation}>{result.interpretation}</p><small>{result.totalRecords} kayıt · {result.shownRecords} gösteriliyor</small></div>
        <div className={styles.resultActions}>
          <span>Canlı {time}</span>
          <button className={styles.exportButton} type="button" onClick={exportExcel} disabled={!result.records.length || exporting} title={result.totalRecords > result.records.length ? "Yanıt sınırlı sayıda kayıt taşır; Excel'e gösterilen kayıtlar indirilir." : undefined}><Download size={13} />{exporting ? "Hazırlanıyor" : "Excel indir"}</button>
        </div>
      </div>
      {result.records.length ? <div className={styles.tableScroll}><table>
        <thead><tr>{result.columns.map((column) => <th key={column.key}>{column.label}</th>)}<th>HubSpot</th></tr></thead>
        <tbody>{result.records.map((record) => <tr key={record.id}>
          {result.columns.map((column) => <td key={column.key}>{formatCell(record.values[column.key], column.format)}</td>)}
          <td><a href={record.url} target="_blank" rel="noreferrer" aria-label={`${result.objectLabel} kaydını HubSpot'ta aç`}><ArrowUpRight size={15} /></a></td>
        </tr>)}</tbody>
      </table></div> : <div className={styles.empty}>Bu sorguyla eşleşen canlı HubSpot kaydı bulunamadı.</div>}
    </section>
  );
}

export default function SparkChatWidget() {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const launcherRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const focus = window.setTimeout(() => inputRef.current?.focus(), 180);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing && !document.querySelector('[aria-modal="true"]')) close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focus);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [history, loading]);

  async function send(value?: string) {
    const question = (value ?? input).trim();
    if (!question || loading) return;
    setInput(""); setLoading(true); setHistory((current) => [...current, { question }]);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 60_000);
    try {
      const response = await fetch("/api/spark/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, context: compactContext(history) }), signal: controller.signal });
      const result = response.status === 401 ? { error: sparkSessionExpired } : await response.json();
      setHistory((current) => current.map((item, index) => index === current.length - 1 ? { ...item, ...(response.ok ? { result } : { error: result.error || "Sorgu tamamlanamadı." }) } : item));
    } catch {
      setHistory((current) => current.map((item, index) => index === current.length - 1 ? { ...item, error: "Canlı veri bağlantısı şu anda yanıt vermiyor." } : item));
    } finally { window.clearTimeout(timeout); setLoading(false); }
  }

  return <div className={styles.shell}>
    <AnimatePresence>{open && <motion.section className={styles.panel} initial={{ opacity: 0, y: 18, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: .97 }} transition={{ duration: .2 }} aria-label="Spark veri asistanı">
      <header className={styles.header}><div className={styles.identity}><span className={styles.icon}><Database size={17} /></span><div><b>Revenue Data Assistant</b><small>HubSpot ve rapor verileri · İstanbul saati</small></div></div><button type="button" onClick={close} aria-label="Asistanı kapat"><X size={19} /></button></header>
      <div className={styles.scope}><Bot size={16} /><span>Groq yalnızca soruyu sorguya çevirir. Özet filtreleri buraya taşınmaz. Dönemi ve filtreleri soruda belirtin.</span></div>
      <div className={styles.messages} aria-live="polite">
        {!history.length && <div className={styles.suggestions}><p>Tek bir değer veya kayıt listesi sorabilirsin.</p>{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => send(suggestion)}>{suggestion}</button>)}</div>}
        {history.map((item, index) => <div className={styles.queryBlock} key={`${item.question}-${index}`}><div className={styles.userMessage}>{item.question}</div>{item.result && <ResultView result={item.result} />}{item.error && <div className={styles.error}>{item.error} {item.error === sparkSessionExpired && <a href={sparkLoginPath(location.pathname + location.search)}>Giriş yap</a>}</div>}</div>)}
        {loading && <div className={styles.loading}><i /><i /><i /><span>HubSpot sorgulanıyor</span></div>}
        <div ref={bottomRef} />
      </div>
      <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); send(); }}><input ref={inputRef} maxLength={sparkContextLimits.question} value={input} onChange={(event) => setInput(event.target.value)} placeholder="Bir değer veya kayıt sor…" aria-label="Sorunuz" /><button type="submit" disabled={!input.trim() || loading} aria-label="Soruyu gönder"><Send size={16} /></button></form>
    </motion.section>}</AnimatePresence>
    <motion.button ref={launcherRef} className={styles.launcher} aria-label={open ? "Kapat" : "Veriye sor"} type="button" onClick={open ? close : () => setOpen(true)} whileHover={{ y: -2 }} whileTap={{ scale: .97 }} aria-expanded={open}>{open ? <X size={19} /> : <Database size={19} />}<span>{open ? "Kapat" : "Veriye sor"}</span></motion.button>
  </div>;
}
