"use client";

import Image from "next/image";
import { SystemStatus } from "./SystemStatus";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  AlertTriangle,
  ArrowUpRight,
  Download,
  Eye,
  EyeOff,
  Info,
  List,
  Moon,
  RefreshCw,
  Sun,
  X,
} from "lucide-react";
import type { SparkBreakdownEntry, SparkData, SparkRecord, SparkSourceState } from "@/lib/spark/types";
import { calculationRules, detailFilters, overviewLabel, reportScopes, rowCalculation, type CalculationScope } from "@/lib/spark/calculation";
import { recordWorkbook } from "@/lib/spark/recordWorkbook";
import { latestDueRefresh } from "@/lib/spark/time";
import { hygieneIssueProperties, resolvedHygieneGroups, type HygieneProperty, type HygieneResolution } from "@/lib/spark/hygiene";
import { countryGroup, recordKey, overviewFilters, type OverviewCountry, type OverviewDomain, type OverviewRevenue } from "@/lib/spark/overview";
import { hygieneReasons, type HygieneChange } from "@/lib/spark/hygieneResults";
import { HygieneResults, HygieneRetry, useHygieneBatch, type HygieneBatch, type HygieneReview } from "./HygieneResults";
import { hygieneOutcome, refreshConfirmed, summarizePastMonths } from "@/lib/spark/reportView";
import { useReportPrivacy, type PrivacyMode } from "./ReportPrivacy";
import { sparkLoginPath, sparkSessionExpired } from "@/lib/spark/sessionPath";
import SparkChatWidget from "./SparkChatWidget";
import PipelineScenario from "./PipelineScenario";
import styles from "./spark.module.css";

const exactMoney = (value: number) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(value);

const shortMoney = (value: number) => {
  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) return `${sign}$${(absolute / 1_000_000).toFixed(2)}M`;
  if (absolute >= 1_000) return `${sign}$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(absolute / 1_000)}K`;
  return `${sign}$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(absolute)}`;
};

const formatDate = (value?: string, withTime = false) => value
  ? new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      timeZone: "Europe/Istanbul",
    }).format(new Date(value))
  : "-";

const isSparkDataStale = (generatedAt: string, now = Date.now()) => {
  const generated = new Date(generatedAt).getTime();
  if (!Number.isFinite(generated)) return true;

  return generated < latestDueRefresh(now);
};

const dataFileDate = () => {
  const parts = new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Europe/Istanbul",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
};

const sum = (rows: SparkRecord[]) => rows.reduce((total, row) => total + row.amount, 0);
const pct = (part: number, whole: number) => whole ? (part / whole) * 100 : 0;
type ThemeMode = "light" | "dark";
type ReportMode = "current" | "planning" | "archive";
const sectionLinks = [
  { id: "overview", label: "Özet" },
  { id: "months", label: "Aylık görünüm" },
  { id: "funnel", label: "Stage funnel" },
  { id: "new-business", label: "New Business" },
  { id: "breakdowns", label: "Revenue kırılımları" },
  { id: "hygiene", label: "CRM hygiene" },
] as const;
type SectionId = typeof sectionLinks[number]["id"];
const PrivacyContext = createContext<PrivacyMode>("normal");
const privateMoney = (value: number, mode: PrivacyMode) => mode === "normal" ? shortMoney(value) : "••••";
const privateCount = (value: number, mode: PrivacyMode) => mode === "normal" ? String(value) : "••••";
const privatePercent = (value: number, mode: PrivacyMode) => mode === "normal" ? `%${value.toFixed(1)}` : "••••";
const requiredHygieneChecks = [
  { key: "invoice-status-not-paid", label: "Invoice status Paid değil" },
  { key: "invoice-without-deal", label: "Deal bağlantısı olmayan fatura" },
] as const;
const normalizeHygiene = (groups: SparkData["hygiene"]) => {
  const visibleGroups = groups.filter((group) => group.key !== "old");
  return requiredHygieneChecks.reduce<SparkData["hygiene"]>((result, check) => (
    result.some((group) => group.key === check.key)
      ? result
      : [...result, { ...check, description: "Bu kontrolün sonucu için Spark verisini yenileyin.", records: [] }]
  ), visibleGroups);
};
type RecordValueMode = "amount" | "weighted" | "forecast";
type DealOption = { id: string; name: string; date?: string };
type EditableField = {
  label: string;
  kind: "enum" | "date" | "number";
  multiple: boolean;
  options: Array<{ label: string; value: string }>;
};
type EditableCatalog = Record<NonNullable<SparkRecord["objectType"]>, Partial<Record<HygieneProperty, EditableField>>>;
const editablePropertyFor = (row: SparkRecord) => row.issues?.map((issue) => hygieneIssueProperties[issue]).find(Boolean);
type RecordSortKey = "name" | "objectType" | "stage" | "dealType" | "date" | "ageDays" | "amount" | "weightedAmount" | "contribution" | "owner" | "issues";
type RecordSort = { key: RecordSortKey; direction: "asc" | "desc" } | null;
const recordContribution = (row: SparkRecord, mode: RecordValueMode) => {
  if (mode === "weighted") return row.weightedAmount ?? 0;
  if (mode === "forecast" && row.objectType === "Deal") return row.weightedAmount ?? 0;
  return row.amount;
};

function InfoNote({ children }: { children: React.ReactNode }) {
  return <div className={styles.infoNote}><Info size={15} aria-hidden />{children}</div>;
}

function OpenRecordsButton({
  rows,
  label,
  onOpen,
  showCountryBreakdown = false,
  valueMode = "amount",
  displayedAmount,
  children,
}: {
  rows: SparkRecord[];
  label: string;
  onOpen: (title: string, rows: SparkRecord[], showCountryBreakdown?: boolean, valueMode?: RecordValueMode) => void;
  showCountryBreakdown?: boolean;
  valueMode?: RecordValueMode;
  displayedAmount?: number;
  children: React.ReactNode;
}) {
  const privacyMode = useContext(PrivacyContext);
  const privateView = privacyMode !== "normal";
  const amount = displayedAmount ?? rows.reduce((total, row) => total + recordContribution(row, valueMode), 0);
  return (
    <button
      type="button"
      className={styles.valueButton}
      disabled={!rows.length || privateView}
      onClick={() => onOpen(label, rows, showCountryBreakdown, valueMode)}
      aria-label={privateView ? label + " · Gizlilik modunda kayıt detayları kapalı" : [label, shortMoney(amount), rows.length + " kayıt"].join(" · ")}
    >
      {children}
      {rows.length && !privateView ? <ArrowUpRight size={13} aria-hidden /> : null}
    </button>
  );
}

function HygieneEditor({
  catalog,
  saving,
  onSave,
  currency,
  unavailable,
}: {
  catalog?: EditableField;
  saving: boolean;
  onSave: (values: string[]) => void;
  currency?: string;
  unavailable?: string;
}) {
  const [values, setValues] = useState<string[]>([]);
  if (unavailable) return <span className={styles.editorStatus}>{unavailable}</span>;
  if (!catalog) return <span className={styles.editorStatus}>Seçenekler yükleniyor</span>;
  if (catalog.kind === "number" && !currency) return <span className={styles.editorStatus}>Para birimi yükleniyor</span>;
  const valid = catalog.kind === "date" ? Boolean(values[0] && values[0] >= dataFileDate())
    : catalog.kind === "number" ? Boolean(values[0]?.trim() && Number.isFinite(Number(values[0])) && Number(values[0]) !== 0)
    : values.length > 0;
  return (
    <form className={styles.enumEditor} onSubmit={(event) => { event.preventDefault(); if (valid && !saving) onSave(values); }}>
      {catalog.kind === "date" || catalog.kind === "number" ? (
        <label className={styles.valueEditor}>
          <span>{catalog.label}{currency ? ` (${currency})` : ""}</span>
          <input
            type={catalog.kind}
            value={values[0] ?? ""}
            onChange={(event) => setValues([event.target.value])}
            min={catalog.kind === "date" ? dataFileDate() : undefined}
            step={catalog.kind === "number" ? "any" : undefined}
            aria-label={`${catalog.label}${currency ? ` (${currency})` : ""}`}
            required
            disabled={saving}
          />
        </label>
      ) : <select
        multiple={catalog.multiple}
        size={catalog.multiple ? Math.min(Math.max(catalog.options.length, 2), 4) : undefined}
        value={catalog.multiple ? values : values[0] ?? ""}
        onChange={(event) => setValues(Array.from(event.currentTarget.selectedOptions, (option) => option.value).filter(Boolean))}
        aria-label={catalog.label}
        disabled={saving}
      >
        {!catalog.multiple ? <option value="">Seçin</option> : null}
        {catalog.options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>}
      <button type="submit" disabled={saving || !valid}>{saving ? "Kaydediliyor" : "Kaydet"}</button>
    </form>
  );
}

function RecordTable({
  batch,
  reportYear,
  setMessage,
  rows,
  sort,
  onSort,
  onRecordsUpdated,
  allowEditing,
  valueMode,
}: {
  reportYear: number;
  batch: HygieneBatch;
  setMessage: (message: string) => void;
  rows: SparkRecord[];
  sort: RecordSort;
  onSort: (key: RecordSortKey) => void;
  onRecordsUpdated?: (rows: SparkRecord[], resolution: HygieneResolution) => void;
  allowEditing: boolean;
  valueMode: RecordValueMode;
}) {
  const showObjectType = rows.some((row) => row.objectType);
  const showStage = rows.some((row) => row.stage);
  const showDealType = rows.some((row) => row.objectType === "Deal");
  const showAge = rows.some((row) => row.ageDays != null);
  const showWeighted = rows.some((row) => row.weightedAmount != null);
  const showIssue = rows.some((row) => row.issues?.length);
  const editableRows = rows.filter((row) => row.objectType && editablePropertyFor(row));
  const dealLinkRows = allowEditing ? rows.filter((row) => row.objectType === "Invoice" && row.issues?.includes("Deal bağlantısı eksik")) : [];
  const property = allowEditing && editableRows.length ? editablePropertyFor(editableRows[0]) : undefined;
  const directPaidFix = property === "hs_invoice_status";
  const [catalogs, setCatalogs] = useState<EditableCatalog | null>(null);
  const [amountCurrencies, setAmountCurrencies] = useState<Record<string, string | undefined>>({});
  const amountIds = property === "amount" ? editableRows.map((row) => row.id).sort().join(",") : "";
  const [dealOptions, setDealOptions] = useState<DealOption[] | null>(null);
  const [linkTarget, setLinkTarget] = useState<SparkRecord | null>(null);
  const [dealId, setDealId] = useState("");
  const { selected, setSelected, saving, setSaving, retrying } = batch;
  const busy = !!saving || !!batch.review?.refreshing;
  const selectable = (row: SparkRecord) => retrying ? batch.canRetry(row) : !batch.blocked(row);
  const selectableRows = editableRows.filter(selectable);

  useEffect(() => {
    if (!property || directPaidFix) return;
    const controller = new AbortController();
    fetch("/api/spark/hygiene", { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) throw new Error(sparkSessionExpired);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Seçenekler alınamadı.");
        setCatalogs(result.objects);
      })
      .catch((error) => {
        if (error instanceof Error && error.name !== "AbortError") setMessage(error.message);
      });
    return () => controller.abort();
  }, [property, directPaidFix, setMessage]);

  useEffect(() => {
    if (!amountIds) return;
    const controller = new AbortController();
    const ids = amountIds.split(",");
    const load = async () => {
      const currencies: Record<string, string | undefined> = {};
      for (let index = 0; index < ids.length; index += 50) {
        const batch = ids.slice(index, index + 50);
        const response = await fetch(`/api/spark/hygiene?resource=deal-amounts&ids=${batch.join(",")}`, { signal: controller.signal });
        if (response.status === 401) throw new Error(sparkSessionExpired);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Deal para birimleri alınamadı.");
        batch.forEach((id) => { currencies[id] = undefined; });
        result.records.forEach((record: { id: string; currency?: string }) => { currencies[record.id] = record.currency; });
      }
      setAmountCurrencies(currencies);
    };
    load().catch((error) => {
      if (error instanceof Error && error.name !== "AbortError") setMessage(error.message);
    });
    return () => controller.abort();
  }, [amountIds, setMessage]);

  useEffect(() => {
    if (!dealLinkRows.length) return;
    const controller = new AbortController();
    fetch("/api/spark/hygiene?resource=deals", { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) throw new Error(sparkSessionExpired);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Deal kayıtları alınamadı.");
        setDealOptions(result.deals);
      })
      .catch((error) => {
        if (error instanceof Error && error.name !== "AbortError") setMessage(error.message);
      });
    return () => controller.abort();
  }, [dealLinkRows.length, setMessage]);

  useEffect(() => {
    setSelected((current) => {
      const retained = Array.from(current).filter(url => rows.some(row => row.url === url));
      return retained.length === current.size ? current : new Set(retained);
    });
    setLinkTarget((current) => current && rows.some((row) => row.url === current.url) ? current : null);
  }, [rows, setSelected]);

  const save = async (records: SparkRecord[], values: string[], key: string, currency?: string) => {
    if (busy || !property || !records.length || records.some((row) => !row.objectType || !selectable(row))) return;
    if (retrying && (key !== "retry" || property !== batch.result?.change.property)) return;
    const bulk = key === "bulk" || key === "retry";
    const field = catalogs?.[records[0].objectType!]?.[property];
    const displayValue = values.map(value => field?.options.find(item => item.value === value)?.label ?? value).join(", ");
    const change: HygieneChange = retrying && batch.result ? batch.result.change : {
      property, values, currency, description: directPaidFix ? "Ödendi olarak işaretle" :
        [field?.label ?? property, displayValue, currency].filter(Boolean).join(" · "),
    };
    setSaving(key);
    setMessage("");
    try {
      const response = await fetch("/api/spark/hygiene", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportYear,
          records: records.map((row) => ({
            objectType: row.objectType, id: row.id,
            ...(row.objectType === "Deal" && { expectedDate: row.date ?? null }),
            ...(row.objectType === "Invoice" && { expectedStatus: row.invoiceStatus ?? null }),
          })),
          property,
          values,
          ...(property === "amount" ? { currency } : {}),
        }),
      });
      if (response.status === 401) throw new Error(sparkSessionExpired);
      const result = await response.json();
      const rejected = !response.ok && !result.conflicts?.length && !result.failed?.length;
      const failure = response.status === 429 ? hygieneReasons.rate
        : response.status === 400 ? result.error : hygieneReasons.unavailable;
      if (rejected && !bulk) throw new Error(failure);
      const outcome = bulk
        ? batch.finish(records, change, rejected ? {} : result, rejected ? failure : undefined)
        : hygieneOutcome(records, result);
      if (!bulk) setMessage(outcome.message);
      if (outcome.updated.length) onRecordsUpdated?.(outcome.updated, property);
    } catch (error) {
      if (error instanceof Error && error.message === sparkSessionExpired) setMessage(sparkSessionExpired);
      else if (bulk) batch.finish(records, change, {}, hygieneReasons.network);
      else setMessage(error instanceof Error ? error.message : "Güncelleme başarısız.");
    } finally {
      setSaving("");
    }
  };

  const linkDeal = async () => {
    if (!linkTarget || !dealId) return;
    setSaving(linkTarget.url);
    setMessage("");
    try {
      const response = await fetch("/api/spark/hygiene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: linkTarget.id, dealId, reportYear }),
      });
      if (response.status === 401) throw new Error(sparkSessionExpired);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Deal bağlantısı kurulamadı.");
      setMessage(`${linkTarget.name} Deal'e bağlandı.`);
      onRecordsUpdated?.([linkTarget], "invoice-without-deal");
      setLinkTarget(null);
      setDealId("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Deal bağlantısı kurulamadı.");
    } finally {
      setSaving("");
    }
  };

  const selectedRows = selectableRows.filter((row) => selected.has(row.url));
  const selectedTypes = Array.from(new Set(selectedRows.map((row) => row.objectType).filter(Boolean))) as Array<NonNullable<SparkRecord["objectType"]>>;
  const firstCatalog = property && selectedTypes.length ? catalogs?.[selectedTypes[0]]?.[property] : undefined;
  const bulkCatalog = property && firstCatalog
    ? {
        ...firstCatalog,
        options: firstCatalog.options.filter((option) =>
          selectedTypes.every((type) => catalogs?.[type]?.[property]?.options.some((candidate) => candidate.value === option.value)),
        ),
        multiple: selectedTypes.every((type) => catalogs?.[type]?.[property]?.multiple),
      }
    : undefined;
  const selectedCurrencies = Array.from(new Set(selectedRows.map((row) => amountCurrencies[row.id])));
  const bulkCurrency = selectedCurrencies.length === 1 ? selectedCurrencies[0] : undefined;
  const bulkCurrencyIssue = property === "amount" && selectedCurrencies.length > 1
    ? "Toplu tutar güncellemesi için aynı para birimindeki kayıtları seçin."
    : property === "amount" && selectedRows.some((row) => row.id in amountCurrencies && !amountCurrencies[row.id])
      ? "Para birimi eksik veya Deal bulunamadı. HubSpot kaydını kontrol edin."
      : undefined;
  const retryChange = retrying ? batch.result?.change : undefined;
  const currencyChanged = property === "amount" && retryChange && retryChange.currency !== bulkCurrency;
  const sortableHeader = (key: RecordSortKey, label: string) => {
    const active = sort?.key === key;
    const numeric = ["date", "ageDays", "amount", "weightedAmount", "contribution"].includes(key);
    const directionLabel = active
      ? (numeric
          ? (sort.direction === "asc" ? "Artan" : "Azalan")
          : (sort.direction === "asc" ? "A-Z" : "Z-A"))
      : "Sırala";
    return (
      <th aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" className={styles.sortButton} onClick={() => onSort(key)} title={`${label}: ${directionLabel}`}>
          {label}
          {active ? (sort.direction === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ArrowUpDown size={11} />}
          {active ? <span className={styles.sortDirection}>{directionLabel}</span> : null}
        </button>
      </th>
    );
  };
  return (
    <div className={styles.tableWrap}>
      {dealLinkRows.length ? (
        <div className={styles.bulkEditor}>
          <span>{linkTarget ? `${linkTarget.name} için Deal seçin` : "Bağlamak için satırdan bir Invoice seçin."}</span>
          {linkTarget ? (
            <div className={styles.enumEditor}>
              <select value={dealId} onChange={(event) => setDealId(event.target.value)} aria-label="Bağlanacak Deal" disabled={!dealOptions}>
                <option value="">{dealOptions ? "Deal seçin" : "Deal kayıtları yükleniyor"}</option>
                {dealOptions?.map((deal) => <option value={deal.id} key={deal.id}>{deal.name} · {formatDate(deal.date)} · #{deal.id}</option>)}
              </select>
              <button type="button" disabled={!dealId || saving === linkTarget.url} onClick={linkDeal}>{saving === linkTarget.url ? "Bağlanıyor" : "Deal'e bağla"}</button>
            </div>
          ) : null}
        </div>
      ) : null}
      {property ? (
        <div className={styles.bulkEditor}>
          <label><input type="checkbox" disabled={busy || !selectableRows.length} checked={selectableRows.length > 0 && selectableRows.slice(0, 50).every((row) => selected.has(row.url))} onChange={(event) => setSelected(event.target.checked ? new Set(selectableRows.slice(0, 50).map((row) => row.url)) : new Set())} /> {retrying ? "Başarısızları seç" : selectableRows.length > 50 ? "İlk 50'yi seç" : "Tümünü seç"}</label>
          <span>{selectedRows.length} / 50 kayıt seçili</span>
          {retryChange ? <>
            <HygieneRetry batch={batch} count={selectedRows.length} disabled={busy || !!currencyChanged}
              onRetry={() => save(selectedRows, retryChange.values, "retry", retryChange.currency)} />
            {currencyChanged && selectedRows.length > 0 && <small>Para birimi doğrulanamadı. Raporu yenileyin.</small>}
          </> : selectedRows.length ? (directPaidFix
            ? <div className={styles.enumEditor}><button type="button" disabled={busy} onClick={() => save(selectedRows, ["paid"], "bulk")}>{saving === "bulk" ? "Kaydediliyor" : "Seçilenleri Paid yap"}</button></div>
            : <HygieneEditor key={`${property}:${bulkCurrency ?? ""}`} catalog={bulkCatalog} currency={bulkCurrency} unavailable={bulkCurrencyIssue} saving={busy} onSave={(values) => save(selectedRows, values, "bulk", bulkCurrency)} />
          ) : <small>Toplu güncellemek için kayıt seçin.</small>}
        </div>
      ) : null}
      <table>
        <thead>
          <tr>
            {property ? <th>Seç</th> : null}
            {sortableHeader("name", "Kayıt")}
            {showObjectType ? sortableHeader("objectType", "Tür") : null}
            {showStage ? sortableHeader("stage", "Stage") : null}
            {showDealType ? sortableHeader("dealType", "Deal type") : null}
            {sortableHeader("date", "Tarih")}
            {showAge ? sortableHeader("ageDays", "Yaş") : null}
            {sortableHeader("amount", "Tutar")}
            {showWeighted ? sortableHeader("weightedAmount", "Weighted") : null}
            {valueMode !== "amount" ? sortableHeader("contribution", valueMode === "forecast" ? "Forecast katkısı" : "Weighted katkı") : null}
            {sortableHeader("owner", "Owner")}
            {showIssue ? sortableHeader("issues", "Kontrol") : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.url} className={row.carryover ? styles.carryover : ""}>
              {property ? <td><input type="checkbox" checked={selected.has(row.url)} disabled={busy || !selectable(row) || (!selected.has(row.url) && selected.size >= 50)} onChange={(event) => setSelected((current) => { const next = new Set(current); if (event.target.checked && next.size < 50) next.add(row.url); else if (!event.target.checked) next.delete(row.url); return next; })} aria-label={`${row.name} kaydını seç`} /></td> : null}
              <td><a href={row.url} target="_blank" rel="noreferrer">{row.name}<ArrowUpRight size={12} /></a></td>
              {showObjectType ? <td><span className={styles.objectPill}>{row.objectType || "-"}</span></td> : null}
              {showStage ? <td><span className={styles.stagePill}>{row.stage || "-"}</span></td> : null}
              {showDealType ? <td>{row.dealType || "-"}</td> : null}
              <td>{formatDate(row.date)}</td>
              {showAge ? <td>{row.ageDays != null ? `${row.ageDays} gün` : "-"}</td> : null}
              <td><b>{exactMoney(row.amount)}</b></td>
              {showWeighted ? <td>{exactMoney(row.weightedAmount ?? 0)}</td> : null}
              {valueMode !== "amount" ? <td><b>{exactMoney(recordContribution(row, valueMode))}</b></td> : null}
              <td>{row.owner || "-"}</td>
              {showIssue ? (
                <td>
                  <span className={styles.issueLabel}>{row.issues?.join(", ") || "-"}</span>
                  {property && batch.blocked(row) && <span className={styles.editorStatus}>Çakışma var. Raporu yenileyin.</span>}
                  {property && row.objectType && !retrying && !batch.blocked(row) ? (directPaidFix
                    ? <div className={styles.enumEditor}><button type="button" disabled={busy} onClick={() => save([row], ["paid"], row.url)}>{saving === row.url ? "Kaydediliyor" : "Paid yap"}</button></div>
                    : <HygieneEditor key={`${property}:${amountCurrencies[row.id] ?? ""}`} catalog={catalogs?.[row.objectType]?.[property]} currency={property === "amount" ? amountCurrencies[row.id] : undefined} unavailable={property === "amount" && row.id in amountCurrencies && !amountCurrencies[row.id] ? "Dealın para birimi eksik veya kayıt bulunamadı." : undefined} saving={busy} onSave={(values) => save([row], values, row.url, amountCurrencies[row.id])} />
                  ) : null}
                  {allowEditing && row.objectType === "Invoice" && row.issues?.includes("Deal bağlantısı eksik") ? (
                    <div className={styles.enumEditor}><button type="button" disabled={saving === row.url} onClick={() => { setLinkTarget(row); setDealId(""); }}>Deal bağla</button></div>
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type CoverageSummary = {
  target?: number;
  guaranteed: number;
  weighted: number;
  filtered: boolean;
};

function CoverageDetails({ target, guaranteed, weighted, filtered }: CoverageSummary) {
  return <div className={styles.coverageDetails}>
    {target !== undefined && (filtered
      ? <p><b>Şirket hedefi</b> {exactMoney(target)} · Seçili kapsamın garanti katkısı {exactMoney(guaranteed)}</p>
      : <p><b>Hedefe kalan</b> {exactMoney(target)} hedef − {exactMoney(guaranteed)} garanti = {exactMoney(target - guaranteed)}
          {guaranteed > target && <> · Hedef aşıldı, kalan {exactMoney(0)}</>}</p>)}
    <p><b>Tahmin</b> {exactMoney(guaranteed)} garanti + {exactMoney(weighted)} ağırlıklı fırsat = {exactMoney(guaranteed + weighted)}</p>
  </div>;
}

function RecordDialog({
  hygieneReview,
  calculation,
  updated,
  source,
  companyTarget,
  reportYear,
  coverage,
  title,
  rows,
  showCountryBreakdown,
  onClose,
  onRecordsUpdated,
  allowEditing,
  valueMode,
}: {
  calculation: CalculationScope;
  source: string;
  updated: string;
  companyTarget?: number;
  hygieneReview?: HygieneReview;
  reportYear: number;
  coverage?: CoverageSummary;
  title: string;
  rows: SparkRecord[];
  showCountryBreakdown?: boolean;
  onClose: () => void;
  onRecordsUpdated?: (rows: SparkRecord[], resolution: HygieneResolution) => void;
  allowEditing: boolean;
  valueMode: RecordValueMode;
}) {
  const batch = useHygieneBatch(hygieneReview);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const [showControls, setShowControls] = useState(() =>
    typeof window === "undefined" || !window.matchMedia("(max-width: 700px), (max-height: 600px)").matches);
  const bodyRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) statusRef.current?.scrollIntoView({ block: "nearest" });
  }, [message]);
  const [query, setQuery] = useState("");
  const [objectType, setObjectType] = useState("");
  const [stage, setStage] = useState("");
  const [owner, setOwner] = useState("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState<RecordSort>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>("button, input, select, summary, a[href], [tabindex]:not([tabindex='-1'])") ?? [],
    ).filter((element) => !(element as HTMLButtonElement | HTMLInputElement | HTMLSelectElement).disabled && element.offsetParent !== null);
    focusables()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key === "Tab") {
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      opener?.focus?.();
    };
  }, []);
  const optionValues = (values: Array<string | undefined>) => Array.from(new Set(values.filter((value): value is string => Boolean(value)))).sort((left, right) => left.localeCompare(right, "tr-TR"));
  const objectTypes = optionValues(rows.map((row) => row.objectType));
  const stages = optionValues(rows.map((row) => row.stage));
  const owners = optionValues(rows.map((row) => row.owner || "Belirtilmemiş"));
  const countryOptions = optionValues(rows.map((row) => countryGroup(row.country) || "Belirtilmemiş"));
  const normalizedQuery = query.trim().toLocaleLowerCase("tr-TR");
  const filteredRows = rows.filter((row) => {
    const rowCountry = countryGroup(row.country) || "Belirtilmemiş";
    const rowOwner = row.owner || "Belirtilmemiş";
    const matchesQuery = !normalizedQuery || [row.name, row.objectType, row.stage, row.dealType, rowOwner, rowCountry, row.issues?.join(" "), formatDate(row.date)]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("tr-TR")
      .includes(normalizedQuery);
    return matchesQuery
      && (!objectType || row.objectType === objectType)
      && (!stage || row.stage === stage)
      && (!owner || rowOwner === owner)
      && (!country || rowCountry === country);
  });
  const sortedRows = sort ? [...filteredRows].sort((left, right) => {
    const value = (row: SparkRecord) => {
      if (sort.key === "date") return row.date ? new Date(row.date).getTime() : 0;
      if (sort.key === "issues") return row.issues?.join(", ") ?? "";
      if (sort.key === "contribution") return recordContribution(row, valueMode);
      return row[sort.key] ?? "";
    };
    const leftValue = value(left);
    const rightValue = value(right);
    const result = typeof leftValue === "number" && typeof rightValue === "number"
      ? leftValue - rightValue
      : String(leftValue).localeCompare(String(rightValue), "tr-TR", { numeric: true, sensitivity: "base" });
    return sort.direction === "asc" ? result : -result;
  }) : filteredRows;
  const changeSort = (key: RecordSortKey) => setSort((current) => ({
    key,
    direction: current?.key === key && current.direction === "asc" ? "desc" : "asc",
  }));
  const countries = [
    { key: "Turkiye", label: "TR" },
    { key: "USA", label: "US" },
  ].map((country) => {
    const countryRows = filteredRows.filter((row) => countryGroup(row.country) === country.key);
    return { ...country, count: countryRows.length, amount: countryRows.reduce((total, row) => total + recordContribution(row, valueMode), 0) };
  });
  const filteredWeighted = filteredRows.reduce((total, row) => total + (row.weightedAmount ?? 0), 0);
  const filteredContribution = filteredRows.reduce((total, row) => total + recordContribution(row, valueMode), 0);
  const hasWeighted = filteredRows.some((row) => row.weightedAmount != null);
  const hasCountryData = filteredRows.some((row) => countryGroup(row.country) === "Turkiye" || countryGroup(row.country) === "USA");
  const extraFilters = detailFilters({ query, objectType, stage, owner, country });
  const explanation = calculation.formula ?? rowCalculation(rows, valueMode);
  const exportExcel = async () => {
    if (!filteredRows.length || exporting) return;
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const worksheet = XLSX.utils.json_to_sheet(sortedRows.map((row) => ({
        "Kayıt": row.name,
        "Tür": row.objectType ?? "",
        "Deal type": row.dealType ?? "",
        "Tarih": formatDate(row.date),
        "Tutar (USD)": row.amount,
        "Weighted (USD)": row.weightedAmount ?? "",
        "Hesaplama türü": valueMode === "forecast" ? "Forecast katkısı" : valueMode === "weighted" ? "Weighted katkı" : "Tutar",
        "Hesaplama katkısı (USD)": recordContribution(row, valueMode),
        "Stage": row.stage ?? "",
        "Owner": row.owner ?? "",
        "Ülke": countryGroup(row.country) ?? "",
        "Yaş (gün)": row.ageDays ?? "",
        "Kontrol": row.issues?.join(", ") ?? "",
        "HubSpot URL": row.url,
      })));
      worksheet["!cols"] = [
        { wch: 42 }, { wch: 10 }, { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 18 },
        { wch: 18 }, { wch: 22 }, { wch: 24 }, { wch: 24 }, { wch: 12 },
        { wch: 10 }, { wch: 28 }, { wch: 48 },
      ];
      const workbook = recordWorkbook(XLSX.utils, worksheet, {
        title, source, updated, explanation, period: calculation.period, selection: calculation.selection,
        filters: extraFilters, matched: rows.length, shown: sortedRows.length, contribution: filteredContribution,
        target: calculation.usesTarget ? companyTarget : undefined,
      });
      const scope = title.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
      XLSX.writeFile(workbook, `spark-${scope || "kayitlar"}-${dataFileDate()}.xlsx`, { compression: true });
    } finally {
      setExporting(false);
    }
  };
  return (
    <div className={styles.dialogBackdrop} role="presentation" onMouseDown={onClose}>
      <section ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
        <div className={styles.dialogHead}>
          <div>
            <span>Kayıt detayı</span>
            <h2>{title}</h2>
          </div>
          <div className={styles.dialogHeadActions}>
            <button className={styles.exportButton} type="button" disabled={!filteredRows.length || exporting} onClick={exportExcel}><Download size={15} />{exporting ? "Hazırlanıyor" : "Excel indir"}</button>
            <button type="button" onClick={onClose} aria-label="Kapat"><X size={20} /></button>
          </div>
        </div>
        <button type="button" className={styles.dialogToggle} aria-expanded={showControls} aria-controls="spark-record-filters"
          onClick={() => { setShowControls((current) => !current); bodyRef.current?.scrollTo(0, 0); }}>
          Özet ve filtreler {showControls ? "−" : "+"} · {filteredRows.length} / {rows.length} kayıt
        </button>
        <div className={styles.dialogBody} ref={bodyRef}>
          <div className={styles.coverageDetails}>
            <p><b>Kapsam</b> {calculation.period} · {calculation.selection}</p>
            {extraFilters && <p style={{ overflowWrap: "anywhere" }}><b>Ek filtreler</b> {extraFilters}</p>}
            {coverage && extraFilters && <p>Hedef ve tahmin, ek filtrelerden önceki kapsamı gösterir.</p>}
            {showControls && <><p><b>Hesaplama</b> {explanation}</p>
              {calculation.usesTarget && companyTarget != null && !coverage && <p><b>Şirket hedefi</b> {exactMoney(companyTarget)} · Yıllık</p>}
              <p><b>Veri zamanı</b> {source} · {formatDate(updated, true)} (İstanbul)</p></>}
          </div>
          {coverage && <CoverageDetails {...coverage} />}
          <div id="spark-record-filters" hidden={!showControls}>
            <div className={styles.dialogSummary}>
              <div><span>Kayıt</span><b>{filteredRows.length === rows.length ? rows.length : `${filteredRows.length} / ${rows.length}`}</b><small>görüntülenen</small></div>
              <div><span>{valueMode === "forecast" ? "Forecast toplamı" : valueMode === "weighted" ? "Weighted toplam" : "Toplam tutar"}</span><b>{exactMoney(filteredContribution)}</b><small>filtrelenmiş kayıt katkısı</small></div>
              {hasWeighted && valueMode !== "weighted" ? <div><span>Pipeline weighted</span><b>{exactMoney(filteredWeighted)}</b><small>HubSpot projected</small></div> : null}
              {(showCountryBreakdown || hasCountryData) ? countries.map((country) => <div key={country.key}><span>{country.label}</span><b>{exactMoney(country.amount)}</b><small>{country.count} kayıt</small></div>) : null}
            </div>
            {rows.length > 1 || (hygieneReview && extraFilters) ? (
              <div className={styles.recordFilters}>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Kayıt ara" aria-label="Kayıtlarda ara" />
                {objectTypes.length > 1 ? <select value={objectType} onChange={(event) => setObjectType(event.target.value)} aria-label="Kayıt türü"><option value="">Tüm türler</option>{objectTypes.map((value) => <option key={value} value={value}>{value}</option>)}</select> : null}
                {stages.length ? <select value={stage} onChange={(event) => setStage(event.target.value)} aria-label="Stage"><option value="">Tüm stage&apos;ler</option>{stages.map((value) => <option key={value} value={value}>{value}</option>)}</select> : null}
                {owners.length ? <select value={owner} onChange={(event) => setOwner(event.target.value)} aria-label="Owner"><option value="">Tüm owner&apos;lar</option>{owners.map((value) => <option key={value} value={value}>{value}</option>)}</select> : null}
                {countryOptions.length ? <select value={country} onChange={(event) => setCountry(event.target.value)} aria-label="Ülke"><option value="">Tüm ülkeler</option>{countryOptions.map((value) => <option key={value} value={value}>{value}</option>)}</select> : null}
                {hygieneReview && extraFilters && <button type="button" className={styles.dialogToggle}
                  onClick={() => { setQuery(""); setStage(""); setOwner(""); setCountry(""); setObjectType(""); }}>
                  Filtreleri temizle
                </button>}
              </div>
            ) : null}
          </div>
          {message && <p ref={statusRef} className={styles.editorStatus} role="status">{message} {message === sparkSessionExpired && <a href={sparkLoginPath(location.pathname + location.search)}>Giriş yap</a>}</p>}
          <HygieneResults batch={batch} rows={sortedRows} reportYear={reportYear} allowEditing={allowEditing} />
          {sortedRows.length ? <RecordTable batch={batch} key={hygieneReview?.generatedAt} reportYear={reportYear} setMessage={setMessage} rows={sortedRows} sort={sort} onSort={changeSort} onRecordsUpdated={onRecordsUpdated} allowEditing={allowEditing} valueMode={valueMode} /> : <div className={styles.empty}>{rows.length ? "Filtrelerle eşleşen kayıt bulunmuyor." : "Kayıt bulunmuyor."}</div>}
        </div>
      </section>
    </div>
  );
}

const chartColors = ["#087f71", "#4f7cac", "#d99532", "#845ec2", "#2c9fb3", "#c85272"];

function DonutChart({ entries, overlapping }: { entries: Array<{ label: string; value: number }>; overlapping: boolean }) {
  const privacyMode = useContext(PrivacyContext);
  const hidden = privacyMode !== "normal";
  if (!hidden && entries.some((entry) => entry.value < 0)) {
    const max = Math.max(...entries.map((entry) => Math.abs(entry.value)));
    const net = entries.reduce((sum, entry) => sum + entry.value, 0);
    return <div className={styles.correctionChart}>
      <b>Fatura + açık order · Net {exactMoney(net)}</b>
      <p>Net tutar, eksi düzeltmeler dahil tüm {overlapping ? "kategori" : "grup"} tutarlarının toplamıdır.
        {overlapping && " Aynı kayıt birden fazla kategoride sayılabilir."}</p>
      {entries.map(({ label, value }) => <div key={label} className={styles.correctionItem}>
        <span>{label}</span>
        <div aria-hidden="true">
          <i style={{ width: 50 * Math.abs(value) / max + "%", ...(value < 0 ? { right: "50%", background: "#c85272" } : { left: "50%" }) }} />
        </div>
        <b>{exactMoney(value)}</b>
      </div>)}
    </div>;
  }
  const ranked = entries.filter((entry) => entry.value > 0).sort((left, right) => right.value - left.value);
  const visible = ranked.slice(0, 5);
  const other = ranked.slice(5).reduce((total, entry) => total + entry.value, 0);
  const items = other ? [...visible, { label: "Diğer", value: other }] : visible;
  const total = items.reduce((sumValue, entry) => sumValue + entry.value, 0);
  let cursor = 0;
  const gradient = items.map((entry, index) => {
    const start = cursor;
    cursor += pct(entry.value, total);
    return `${chartColors[index % chartColors.length]} ${start}% ${cursor}%`;
  }).join(", ");

  return (
    <div className={styles.breakdownVisual}>
      <div className={styles.donut} style={{ background: gradient && !hidden ? `conic-gradient(${gradient})` : "#e8edeb" }}>
        <div><strong>{privateCount(items.length, privacyMode)}</strong><span>{overlapping ? "kategori" : "pay"}</span></div>
      </div>
      <div className={styles.donutLegend}>
        <span className={styles.breakdownLegendTitle}>Fatura + açık order{!overlapping && " · toplam gelir içindeki pay"}</span>
        {items.map((entry, index) => (
          <div key={entry.label}>
            <i style={{ background: chartColors[index % chartColors.length] }} />
            <span>{entry.label}</span>
            <b>{privateMoney(entry.value, privacyMode)}</b>
            {!overlapping ? <small>{privatePercent(pct(entry.value, total), privacyMode)}</small> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard({
  data,
  availableYears,
  liveYear,
  reportMode,
  temporary,
  backup = false,
  sourceState,
}: {
  data: SparkData;
  availableYears: number[];
  liveYear: number;
  reportMode: ReportMode;
  backup?: boolean;
  temporary?: { selectYear: (year: number) => void };
  sourceState?: SparkSourceState;
}) {
  const router = useRouter();
  const [showCalculation, setShowCalculation] = useState(false);
  const [detail, setDetail] = useState<{ hygieneKey?: string; calculation?: CalculationScope; title: string; rows: SparkRecord[]; coverage?: CoverageSummary; showCountryBreakdown?: boolean; valueMode?: RecordValueMode } | null>(null);
  const [breakdownKey, setBreakdownKey] = useState(data.revenueBreakdowns[0]?.key ?? "country");
  const [hygiene, setHygiene] = useState(() => normalizeHygiene(data.hygiene));
  const hygieneTimestamp = useRef(data.generatedAt);
  const [requesting, setRequesting] = useState(false);
  const [renderPending, startTransition] = useTransition();
  const [refreshCheck, setRefreshCheck] = useState<{ previous: string; expected: string }>();
  const refreshing = requesting || renderPending;
  const [refreshMessage, setRefreshMessage] = useState("");
  const [privacyMode, setPrivacyMode] = useReportPrivacy();
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const [overviewCountry, setOverviewCountry] = useState<OverviewCountry>("all");
  const [overviewDomain, setOverviewDomain] = useState<OverviewDomain>("all");
  const [overviewRevenue, setOverviewRevenue] = useState<OverviewRevenue>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showPastMonths, setShowPastMonths] = useState(false);
  const [showCleanHygiene, setShowCleanHygiene] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const isCurrent = reportMode === "current";
  const isPlanning = reportMode === "planning";
  const isArchive = reportMode === "archive";
  const movementPeriod = isArchive ? "Yılın son 8 gününde" : "Rapor döneminde";
  const displayMonth = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(data.reportDate));
  const isMutable = !isArchive && !temporary && !backup;
  const canRefresh = !temporary;
  const hasTarget = sourceState?.budget?.ok === true && data.target > 0;
  const budgetFailure = sourceState?.budget?.ok === true ? undefined : sourceState?.budget?.message || "Hedef okunamadı";
  const budgetPending = Boolean(budgetFailure && /tanımlı değil/.test(budgetFailure));
  const targetUnavailable = budgetFailure && !budgetPending ? "Hedef okunamadı" : "Hedef tanımlanmadı";
  const dataStale = canRefresh && isSparkDataStale(data.generatedAt);
  const [, setStaleTick] = useState(0);
  const checkedSlot = useRef<number | null>(null);
  useEffect(() => {
    if (!canRefresh) return;
    // A clock tick is local. Re-read the selected report at most once after
    // each due job, and only when it could change the displayed view.
    checkedSlot.current ??= latestDueRefresh();
    const check = () => {
      if (document.visibilityState !== "visible") return;
      setStaleTick(value => value + 1);
      const due = latestDueRefresh();
      if (checkedSlot.current === due || detail || refreshing || privacyMode !== "normal") return;
      checkedSlot.current = due;
      if (backup || isSparkDataStale(data.generatedAt)) router.refresh();
    };
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [canRefresh, backup, data.generatedAt, detail, refreshing, privacyMode, router]);
  const hygieneCheckPending = (key: string) => (
    requiredHygieneChecks.some((check) => check.key === key)
    && !data.hygiene.some((group) => group.key === key)
  );
  const year = Number(data.reportDate.slice(0, 4));
  const currentMonth = Number(data.reportDate.slice(5, 7));
  const selectedBreakdown = data.revenueBreakdowns.find((item) => item.key === breakdownKey) ?? data.revenueBreakdowns[0];
  const breakdownChart = selectedBreakdown?.entries.map((entry) => ({
    label: entry.label,
    value: sum(entry.invoices) + sum(entry.orders),
  })) ?? [];
  const currentMonthData = data.monthlyPerformance.find((item) => item.month === currentMonth);
  const pastMonths = data.monthlyPerformance.filter((item) => item.month < currentMonth);
  const visibleMonths = showPastMonths ? data.monthlyPerformance : data.monthlyPerformance.filter((item) => item.month >= currentMonth);
  const past = summarizePastMonths(pastMonths);
  const pastInvoiceMax = Math.max(...pastMonths.map((item) => sum(item.invoices)), 1);
  const currentQuarter = Math.floor((currentMonth - 1) / 3) + 1;
  const quarterMonths = data.monthlyPerformance.slice((currentQuarter - 1) * 3, currentQuarter * 3);
  const monthInvoices = currentMonthData?.invoices ?? [];
  const monthOrders = currentMonthData?.orders ?? [];
  const monthDeals = currentMonthData?.deals ?? [];
  const quarterInvoices = quarterMonths.flatMap((item) => item.invoices);
  const quarterOrders = quarterMonths.flatMap((item) => item.orders);
  const quarterDeals = quarterMonths.flatMap((item) => item.deals);
  const quarterWeighted = quarterMonths.reduce((total, item) => total + item.weightedPipeline, 0);
  const yearInvoices = data.monthlyPerformance.flatMap((item) => item.invoices);
  const yearOrders = data.monthlyPerformance.flatMap((item) => item.orders);
  const yearDeals = data.monthlyPerformance.flatMap((item) => item.deals);
  const { countryByRecord, overviewUnfiltered, matchesOverviewFilters } = overviewFilters(data, overviewCountry, overviewDomain, overviewRevenue);
  const overviewInvoices = overviewUnfiltered ? yearInvoices : yearInvoices.filter(matchesOverviewFilters);
  const overviewOrders = overviewUnfiltered ? yearOrders : yearOrders.filter(matchesOverviewFilters);
  const overviewDeals = overviewUnfiltered ? yearDeals : yearDeals.filter(matchesOverviewFilters);
  const overviewWeeklyNew = overviewUnfiltered ? data.weeklyNewDeals : data.weeklyNewDeals.filter(matchesOverviewFilters);
  const overviewWeeklyWon = overviewUnfiltered ? data.weeklyWon : data.weeklyWon.filter(matchesOverviewFilters);
  const overviewWeeklyLost = overviewUnfiltered ? data.weeklyLost : data.weeklyLost.filter(matchesOverviewFilters);
  const overviewInvoice = overviewUnfiltered ? data.ytdInvoice : sum(overviewInvoices);
  const overviewOpenOrders = overviewUnfiltered ? data.openOrders : sum(overviewOrders);
  const overviewPipeline = overviewUnfiltered ? data.pipeline : sum(overviewDeals);
  const overviewActiveDeals = overviewUnfiltered ? data.activeDeals : overviewDeals.length;
  const overviewWeightedPipeline = overviewUnfiltered
    ? data.yearWeightedPipeline
    : overviewDeals.reduce((total, row) => total + (row.weightedAmount ?? 0), 0);
  const overviewWeeklyNewPipeline = overviewUnfiltered ? data.weeklyNewPipeline : sum(overviewWeeklyNew);
  const guaranteedCoverage = overviewInvoice + overviewOpenOrders;
  const remaining = Math.max(data.target - guaranteedCoverage, 0);
  const forecastCoverage = guaranteedCoverage + overviewWeightedPipeline;
  const won = sum(overviewWeeklyWon);
  const lost = sum(overviewWeeklyLost);
  const overviewScopeLabel = overviewLabel(overviewCountry, overviewDomain, overviewRevenue);
  const overviewScopeTitle = overviewScopeLabel || "Tüm şirket";
  const scopes = reportScopes(data, overviewScopeTitle, !overviewUnfiltered, hasTarget);
  const reportSource = temporary ? "Geçici HubSpot raporu" : backup ? "Yedek rapor" : "Kayıtlı rapor";
  const quarterStart = (currentQuarter - 1) * 3 + 1;
  const overviewGuaranteedRows = [...overviewInvoices, ...overviewOrders];
  const overviewForecastRows = [...overviewGuaranteedRows, ...overviewDeals];
  const cleanHygiene = hygiene.filter((group) => !hygieneCheckPending(group.key) && !group.records.length);
  const visibleHygiene = showCleanHygiene ? hygiene : hygiene.filter((group) => hygieneCheckPending(group.key) || group.records.length);
  const nbCarryoverInvoices = data.newBusiness.invoices.filter((row) => row.carryover);
  const nbCarryoverOrders = data.newBusiness.orders.filter((row) => row.carryover);
  const funnelDeals = Array.from(new Map(data.stageFunnel
    .flatMap((stage) => stage.records)
    .map((row) => [recordKey(row), row])).values());
  const funnelMax = Math.max(...data.stageFunnel.map((stage) => sum(stage.records)), 1);
  const openInScope = (calculation: CalculationScope) => (title: string, rows: SparkRecord[], showCountryBreakdown = false, valueMode: RecordValueMode = "amount", coverage?: CoverageSummary, hygieneKey?: string) => setDetail({
    hygieneKey,
    calculation: hygieneKey === "noCloseDate"
      ? { period: "Tüm yıllar", selection: "Kapanış tarihi olmayan aktif fırsatlar" }
      : calculation,
    title,
    coverage,
    rows: showCountryBreakdown
      ? rows.map((row) => ({ ...row, country: countryGroup(row.country) ?? countryByRecord.get(recordKey(row)) }))
      : rows,
    showCountryBreakdown,
    valueMode,
  });
  const openRecords = openInScope(scopes.annual);
  const openOverview = openInScope(scopes.summary);
  const openMonth = openInScope(scopes.periods(currentMonth));
  const openQuarter = openInScope(scopes.periods(quarterStart, quarterStart + 2));
  const openPast = openInScope(scopes.periods(pastMonths[0]?.month ?? 1, currentMonth - 1 || 1));
  const openPortfolio = openInScope(scopes.segment("Kazanılmış New Business fırsatlarına bağlı gelir"));
  const openCohort = openInScope(scopes.segment(year + " yılında kazanılan New Business fırsatları"));
  const changePrivacyMode = (mode: PrivacyMode) => {
    setDetail(null);
    setPrivacyMode(mode);
  };
  const changeThemeMode = (mode: ThemeMode) => {
    setThemeMode(mode);
    window.localStorage.setItem("spark-theme", mode);
    document.documentElement.dataset.sparkTheme = mode;
  };
  useEffect(() => {
    const savedTheme = window.localStorage.getItem("spark-theme");
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    if (savedTheme === "light" || savedTheme === "dark") {
      setThemeMode(savedTheme);
      document.documentElement.dataset.sparkTheme = savedTheme;
      return;
    }
    const syncSystemTheme = (event: MediaQueryListEvent | MediaQueryList) => {
      const mode = event.matches ? "dark" : "light";
      setThemeMode(mode);
      document.documentElement.dataset.sparkTheme = mode;
    };
    syncSystemTheme(mediaQuery);
    mediaQuery.addEventListener("change", syncSystemTheme);
    return () => mediaQuery.removeEventListener("change", syncSystemTheme);
  }, []);
  useEffect(() => {
    if (hygieneTimestamp.current === data.generatedAt) return;
    hygieneTimestamp.current = data.generatedAt;
    setHygiene(normalizeHygiene(data.hygiene));
  }, [data.hygiene, data.generatedAt]);
  useEffect(() => {
    let frame = 0;
    const syncActiveSection = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const marker = window.innerHeight * 0.28;
        let current: SectionId = "overview";
        sectionLinks.forEach(({ id }) => {
          const section = document.getElementById(id);
          if (section && section.getBoundingClientRect().top <= marker) current = id;
        });
        setActiveSection(current);
      });
    };
    syncActiveSection();
    window.addEventListener("scroll", syncActiveSection, { passive: true });
    window.addEventListener("resize", syncActiveSection);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", syncActiveSection);
      window.removeEventListener("resize", syncActiveSection);
    };
  }, []);
  const handleRecordsUpdated = (updatedRows: SparkRecord[], resolution: HygieneResolution) => {
    const urls = new Set(updatedRows.map((row) => row.url));
    const groupKeys = resolvedHygieneGroups(resolution);
    setHygiene((groups) => groups.map((group) => groupKeys.includes(group.key)
      ? { ...group, records: group.records.filter((row) => !urls.has(row.url)) }
      : group));
    setRefreshMessage("HubSpot güncellendi. Rapor toplamlarını güncellemek için Veriyi yenile'yi kullanın.");
  };

  const refreshDashboard = async () => {
    if (refreshing || !canRefresh) return;
    setRequesting(true);
    setRefreshCheck(undefined);
    setRefreshMessage("");
    try {
      const response = await fetch("/api/spark/refresh", { method: "POST" });
      if (response.status === 401) {
        router.push(sparkLoginPath(location.pathname + location.search));
        return;
      }
      if (response.status === 409) {
        setRefreshMessage("Veri yenilemesi sürüyor. Birkaç dakika sonra tekrar deneyin.");
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!result.refreshed || typeof result.generatedAt !== "string") throw new Error();
      if (!detail?.hygieneKey) setDetail(null);
      startTransition(() => {
        setRefreshCheck({ previous: data.generatedAt, expected: result.generatedAt });
        router.refresh();
      });
    } catch {
      setRefreshMessage("Veri yenilenemedi. Lütfen tekrar deneyin.");
    } finally {
      setRequesting(false);
    }
  };

  const refreshStatus = refreshMessage || (!refreshing && refreshCheck
    ? refreshConfirmed(refreshCheck.previous, refreshCheck.expected, data.generatedAt)
      ? "Güncellendi" + (budgetFailure ? (budgetPending ? " · Hedef tanımlı değil" : " · Hedef okunamadı") : "")
      : "Yeni rapor ekrana yansımadı. Lütfen tekrar deneyin."
    : "");

  const activeHygiene = detail?.hygieneKey ? hygiene.find(group => group.key === detail.hygieneKey) : undefined;
  const hygieneReview: HygieneReview | undefined = detail?.hygieneKey && canRefresh ? {
    generatedAt: data.generatedAt,
    sourceRows: data.hygiene.find(group => group.key === detail.hygieneKey)?.records,
    verified: !!refreshCheck && !refreshing && refreshConfirmed(refreshCheck.previous, refreshCheck.expected, data.generatedAt),
    refreshing,
    onRefresh: refreshDashboard,
    message: refreshStatus,
  } : undefined;

  const breakdownRows = (entry: SparkBreakdownEntry, kind: "invoices" | "orders" | "deals") => entry[kind];

  return (
    <PrivacyContext.Provider value={privacyMode}>
      <div lang="tr" className={styles.page} data-privacy={privacyMode} data-chat-enabled={isCurrent && isMutable && privacyMode === "normal"}>
      <header className={styles.hero}>
        <div className={styles.brandLockup}>
          <div className={styles.logoBox}><Image src="/logos/ereteam-logo.png" alt="Ereteam" width={132} height={76} priority /></div>
          <div>
           <span className={styles.eyebrow}>Ereteam Spark</span>
            <h1 data-spark-generated={data.generatedAt} data-spark-source={temporary ? "temporary" : backup ? "backup" : "database"}>Gelir ve Pipeline Raporu</h1>
            <p>{year} görünümü · {isCurrent ? "HubSpot son kayıtlı operasyon verisi" : isPlanning ? "HubSpot planlama verisi" : "HubSpot geçmiş yıl verisi"}</p>
          </div>
        </div>
        <div className={styles.refreshArea}>
          <label className={styles.yearSelector}>
            <span>Rapor yılı</span>
            <select
              aria-label="Rapor yılı" value={year}
              onChange={(event) => {
                const nextYear = Number(event.target.value);
                setDetail(null);
                if (temporary) return temporary.selectYear(nextYear);
                router.push(nextYear === liveYear ? "/spark" : `/spark?year=${nextYear}`);
              }}
            >
              {availableYears.map((option) => <option value={option} key={option}>{option}{option === liveYear ? " · Güncel" : option > liveYear ? " · Planlama" : " · Geçmiş"}</option>)}
            </select>
          </label>
          <span>Son güncelleme {formatDate(data.generatedAt, true)}</span>
          <div className={styles.privacyControls} aria-label="Görünüm kontrolleri">
            <button type="button" aria-pressed={themeMode === "dark"} onClick={() => changeThemeMode(themeMode === "dark" ? "light" : "dark")}>
              {themeMode === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              {themeMode === "dark" ? "Açık tema" : "Koyu tema"}
            </button>
            <button type="button" aria-pressed={privacyMode === "hidden"} onClick={() => changePrivacyMode(privacyMode === "hidden" ? "normal" : "hidden")}>
              {privacyMode === "hidden" ? <Eye size={14} /> : <EyeOff size={14} />}
              {privacyMode === "hidden" ? "Değerleri göster" : "Değerleri gizle"}
            </button>
          </div>
          {canRefresh ? (
            <button type="button" onClick={refreshDashboard} disabled={refreshing || privacyMode !== "normal"}>
              <RefreshCw size={14} className={refreshing ? styles.spinning : ""} />
              {refreshing ? "Yenileniyor" : "Veriyi yenile"}
            </button>
          ) : null}
          {refreshStatus ? <small aria-live="polite">{refreshStatus}</small> : null}
        </div>
      </header>
      <SystemStatus />

      {backup ? (
        <div className={styles.archiveBanner} role="status">
          <Info size={16} />
          <div><b>HubSpot · Yedek rapor</b><span>Sohbet ve CRM düzenleme bağlantı dönene kadar kapalı.</span></div>
        </div>
      ) : null}

      {temporary ? (
        <div className={styles.archiveBanner} role="status">
          <Info size={16} />
          <div><b>HubSpot · Geçici rapor</b>
            <span>Veriler son güncelleme saatine aittir. Sohbet ve CRM düzenleme geçici olarak kapalı.
              {" "}<button type="button" className="cursor-pointer font-semibold underline" onClick={() => location.reload()}>Kayıtlı raporu tekrar dene</button>
            </span>
          </div>
        </div>
      ) : null}

      {isArchive ? (
        <div className={styles.archiveBanner} role="status">
          <Info size={16} />
          <div><b>{year} geçmiş yıl raporu</b><span>HubSpot’taki düzeltmeler her yenilemede yansır. Bu ekranda CRM kayıtları düzenlenemez.</span></div>
        </div>
      ) : null}

      {isPlanning ? (
        <div className={styles.archiveBanner} role="status">
          <Info size={16} />
          <div><b>{year} planlama görünümü</b><span>Açık order ve aktif fırsatlar her veri yenilemesinde güncellenir.{hasTarget ? " Yıllık hedef tanımlıdır." : " " + targetUnavailable + "."}</span></div>
        </div>
      ) : null}

      {budgetFailure ? (
        <div className={styles.staleBanner} role="alert">
          <AlertTriangle size={16} />
          <div>
            <b>{budgetPending ? "Yıllık hedef tanımlı değil" : "Yıllık hedef okunamadı"}</b>
            <span>Bu yıl için hedef bazlı yüzdeler ve ilerleme göstergeleri gizlendi.</span>
          </div>
        </div>
      ) : null}

      {dataStale ? (
        <div className={styles.staleBanner} role="alert">
          <AlertTriangle size={16} />
          <div><b>Veri güncel değil</b><span>Beklenen planlı yenileme tamamlanmadı. Son başarılı güncelleme: {formatDate(data.generatedAt, true)}.</span></div>
        </div>
      ) : null}

      {privacyMode !== "normal" ? (
        <div className={styles.privacyBanner} role="status">
          <EyeOff size={16} />
          <div><b>Değerler gizli</b><span>Tüm tutar, yüzde ve kayıt adetleri geçici olarak maskelendi.</span></div>
        </div>
      ) : null}

      <nav className={styles.sectionNav} aria-label="Rapor bölümleri">
        {sectionLinks.map((link) => <a href={`#${link.id}`} key={link.id} aria-current={activeSection === link.id ? "location" : undefined}>{link.label}</a>)}
      </nav>

      <section id="overview">
        <div className={styles.sectionHead}>
          <div><span>01</span><h2>Yönetici özeti</h2></div>
          <div className={styles.overviewHeadActions}>
            <p>{scopes.annual.period}{overviewUnfiltered && " · Tüm şirket"}</p>
            <button type="button" className={styles.sectionAction} aria-expanded={showCalculation} aria-controls="spark-calculation"
              onClick={() => setShowCalculation(current => !current)}><Info size={13} /> Nasıl hesaplanır?</button>
            {overviewScopeLabel ? <span className={styles.overviewScopeBadge}>{overviewScopeLabel} görünümü</span> : null}
          </div>
        </div>
        <button className={`${styles.sectionAction} ${styles.filterToggle}`} type="button" aria-expanded={filtersOpen}
          aria-controls="spark-overview-filters" onClick={() => setFiltersOpen(value => !value)}>
          {filtersOpen ? "Filtreleri kapat" : "Filtreler"} · {overviewScopeLabel || "Tüm şirket"} {filtersOpen ? "−" : "+"}
        </button>
        <div id="spark-overview-filters" className={styles.overviewFilters} data-open={filtersOpen} aria-label="Yönetici özeti filtreleri">
          <div className={styles.overviewFilterGroup}>
            <span>Ülke</span>
            <div className={styles.countryFilter} role="group" aria-label="Ülke filtresi">
              {(["all", "Turkiye", "USA"] as const).map((country) => (
                <button type="button" key={country} aria-pressed={overviewCountry === country} onClick={() => setOverviewCountry(country)}>
                  {country === "all" ? "Tümü" : country === "Turkiye" ? "TR" : "US"}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.overviewFilterGroup}>
            <span>Ereteam domain</span>
            <div className={styles.countryFilter} role="group" aria-label="Ereteam domain filtresi">
              {(["all", "dcai", "ep", "im"] as const).map((domain) => (
                <button type="button" key={domain} aria-pressed={overviewDomain === domain} onClick={() => setOverviewDomain(domain)}>
                  {domain === "all" ? "Tümü" : domain === "dcai" ? "DC&AI" : domain.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.overviewFilterGroup}>
            <span>Revenue type</span>
            <div className={styles.countryFilter} role="group" aria-label="Revenue type filtresi">
              {(["all", "license", "service"] as const).map((revenue) => (
                <button type="button" key={revenue} aria-pressed={overviewRevenue === revenue} onClick={() => setOverviewRevenue(revenue)}>
                  {revenue === "all" ? "Tümü" : revenue === "license" ? "Lisans" : "Servis"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div id="spark-calculation" hidden={!showCalculation}>
          <InfoNote><div>
            <p>{scopes.target.formula}</p>
            <p>{calculationRules.invoice} Açık siparişlerde planlanan fatura tarihi kullanılır. {calculationRules.weighted}</p>
            <p>{calculationRules.independent} License ve SNS lisans sayılır. Diğer tanımlı gelir türleri servistir. {calculationRules.overlap}</p>
          </div></InfoNote>
        </div>
        <div className={styles.heroMetrics}>
          <button type="button" className={`${styles.metricCard} ${styles.metricCardButton} ${styles.metricPrimary} ${styles.metricEmphasis}`} disabled={!overviewGuaranteedRows.length || privacyMode !== "normal"} onClick={() => openInScope(scopes.guaranteed)(`${year} · ${overviewScopeTitle} · Garanti revenue kayıtları`, overviewGuaranteedRows, true)}>
            <span>Garanti revenue coverage{!overviewUnfiltered && hasTarget ? " · Katkı" : ""}</span>
            <strong>{privateMoney(guaranteedCoverage, privacyMode)}</strong>
            <p className={styles.metricDetail}>
              <b>{hasTarget ? privatePercent(pct(guaranteedCoverage, data.target), privacyMode) : targetUnavailable}</b>
              <span>{hasTarget ? `Şirket hedefi ${privateMoney(data.target, privacyMode)}` : "Şirket hedefi"}</span>
              {hasTarget && overviewUnfiltered && <span className={styles.mobileAmount}>Kalan hedef {privateMoney(remaining, privacyMode)}</span>}
            </p>
            {hasTarget && privacyMode === "normal" ? <div className={styles.progress}><i style={{ width: `${Math.min(pct(guaranteedCoverage, data.target), 100)}%` }} /></div> : null}
            <span className={styles.cardDrilldown}><List size={12} /> Kayıtları gör</span>
          </button>
          <button type="button" className={`${styles.metricCard} ${styles.metricCardButton} ${styles.metricForecast} ${styles.metricEmphasis}`} disabled={!overviewForecastRows.length || privacyMode !== "normal"} onClick={() => openInScope(scopes.forecast)(`${year} · ${overviewScopeTitle} · Forecast kayıtları`, overviewForecastRows, true, "forecast")}>
            <span>Forecast coverage{!overviewUnfiltered && hasTarget ? " · Katkı" : ""}</span>
            <strong>{privateMoney(forecastCoverage, privacyMode)}</strong>
            <p className={styles.metricDetail}>
              <b>{hasTarget ? privatePercent(pct(forecastCoverage, data.target), privacyMode) : targetUnavailable}</b>
              <span>Garanti + ağırlıklı pipeline</span>
              <span className={styles.mobileAmount}>Ağırlıklı fırsat {privateMoney(overviewWeightedPipeline, privacyMode)}</span>
            </p>
            <span className={styles.cardDrilldown}><List size={12} /> Kayıtları gör</span>
          </button>
          <button type="button" className={`${styles.metricCard} ${styles.metricCardButton} ${styles.metricSupporting} ${styles.metricInvoice}`} disabled={!overviewInvoices.length || privacyMode !== "normal"} onClick={() => openOverview(`${year} · ${overviewScopeTitle} · Invoice kayıtları`, overviewInvoices, true)}>
            <span>{year} faturaları</span><strong>{privateMoney(overviewInvoice, privacyMode)}</strong><p>Cancelled hariç tüm invoice</p>
            <span className={styles.cardDrilldown}><List size={12} /> Kayıtları gör</span>
          </button>
          <button type="button" className={`${styles.metricCard} ${styles.metricCardButton} ${styles.metricSupporting} ${styles.metricOrder}`} disabled={!overviewOrders.length || privacyMode !== "normal"} onClick={() => openOverview(`${year} · ${overviewScopeTitle} · Açık order kayıtları`, overviewOrders, true)}>
            <span>Açık order</span><strong>{privateMoney(overviewOpenOrders, privacyMode)}</strong><p>{year} faturalanma planı</p>
            <span className={styles.cardDrilldown}><List size={12} /> Kayıtları gör</span>
          </button>
          <button type="button" className={`${styles.metricCard} ${styles.metricCardButton} ${styles.metricSupporting} ${styles.metricPipeline}`} disabled={!overviewDeals.length || privacyMode !== "normal"} onClick={() => openOverview(`${year} · ${overviewScopeTitle} · Aktif pipeline kayıtları`, overviewDeals, true)}>
            <span>Aktif pipeline</span>
            <strong>{privateMoney(overviewPipeline, privacyMode)}</strong>
            <p className={styles.pipelineDetail}>
              <span>{privateCount(overviewActiveDeals, privacyMode)} opportunity</span>
              <b>Weighted pipeline {privateMoney(overviewWeightedPipeline, privacyMode)}</b>
            </p>
            <span className={styles.cardDrilldown}><List size={12} /> Kayıtları gör</span>
          </button>
        </div>

        <div className={styles.overviewGrid}>
          <button type="button" className={`${styles.targetCard} ${styles.targetCardButton}`} disabled={!overviewForecastRows.length || privacyMode !== "normal"} onClick={() => openInScope(scopes.target)(`${year} · ${overviewScopeTitle} · Hedef coverage kayıtları`, overviewForecastRows, true, "forecast", { target: hasTarget ? data.target : undefined, guaranteed: guaranteedCoverage, weighted: overviewWeightedPipeline, filtered: !overviewUnfiltered })}>
            <div className={styles.targetTop}>
              <div>
                <span>{hasTarget ? (overviewUnfiltered ? "Hedefe kalan" : "Şirket toplam hedefi") : `${year} yıllık hedef`}</span>
                <strong>{hasTarget ? privateMoney(overviewUnfiltered ? remaining : data.target, privacyMode) : targetUnavailable}</strong>
              </div>
              <div className={styles.coverageBadge}>{hasTarget ? `${overviewUnfiltered ? "Forecast ile" : `${overviewScopeLabel} forecast katkısı`} ${privatePercent(pct(forecastCoverage, data.target), privacyMode)}` : `Forecast ${privateMoney(forecastCoverage, privacyMode)}`}</div>
            </div>
            {hasTarget && privacyMode === "normal" ? <div className={styles.targetScale}>
              <i className={styles.invoiceSegment} style={{ width: `${Math.min(pct(overviewInvoice, data.target), 100)}%` }} />
              <i className={styles.orderSegment} style={{ width: `${Math.min(pct(overviewOpenOrders, data.target), Math.max(100 - pct(overviewInvoice, data.target), 0))}%` }} />
              <i className={styles.forecastSegment} style={{ width: `${Math.min(pct(overviewWeightedPipeline, data.target), Math.max(100 - pct(guaranteedCoverage, data.target), 0))}%` }} />
            </div> : null}
            <div className={styles.legendRow}>
              <span><i className={styles.dotInvoice} />Fatura {privateMoney(overviewInvoice, privacyMode)}</span>
              <span><i className={styles.dotOrder} />Order {privateMoney(overviewOpenOrders, privacyMode)}</span>
              <span><i className={styles.dotForecast} />Weighted {privateMoney(overviewWeightedPipeline, privacyMode)}</span>
            </div>
            <span className={styles.cardDrilldown}><List size={12} /> İlgili kayıtları gör</span>
          </button>
          <article className={styles.weeklyCard}>
            <div className={styles.cardTitle}><span>Pipeline hareketi · {scopes.movement.selection}</span><small>{scopes.movement.period}</small></div>
            <div className={styles.weeklyMetrics}>
              <OpenRecordsButton rows={overviewWeeklyNew} label={`${movementPeriod} açılan fırsatlar`} onOpen={openInScope(scopes.newDeals)} displayedAmount={overviewWeeklyNewPipeline}><span>Yeni pipeline</span><b>{privateMoney(overviewWeeklyNewPipeline, privacyMode)}</b><small>{privateCount(overviewWeeklyNew.length, privacyMode)} fırsat{data.weeklyMovementScope === "all-close-years" ? " · oluşturma tarihi" : ""}</small></OpenRecordsButton>
              <OpenRecordsButton rows={overviewWeeklyWon} label={`${movementPeriod} kazanılan fırsatlar`} onOpen={openInScope(scopes.won)}><span>Won pipeline</span><b>{privateMoney(won, privacyMode)}</b><small>{privateCount(overviewWeeklyWon.length, privacyMode)} fırsat</small></OpenRecordsButton>
              <OpenRecordsButton rows={overviewWeeklyLost} label={`${movementPeriod} kaybedilen fırsatlar`} onOpen={openInScope(scopes.lost)}><span>Lost pipeline</span><b>{privateMoney(lost, privacyMode)}</b><small>{privateCount(overviewWeeklyLost.length, privacyMode)} fırsat</small></OpenRecordsButton>
            </div>
          </article>
        </div>
      </section>

      {!isArchive ? <PipelineScenario deals={data.scenarioDeals} year={year} baseline={data.ytdInvoice + data.openOrders} target={hasTarget ? data.target : 0} targetUnavailable={targetUnavailable} hidden={privacyMode !== "normal"} /> : null}

      <section id="months">
        <div className={styles.sectionHead}>
          <div><span>02</span><h2>Aylık operasyon görünümü</h2></div>
          <div className={styles.sectionActions}>
            <p>{year} · Tüm şirket · 12 aylık gelir ve pipeline planı</p>
            {pastMonths.length ? <button className={styles.sectionAction} type="button" onClick={() => setShowPastMonths((current) => !current)}>{showPastMonths ? "Geçmiş ayları özetle" : `Geçmiş ayları göster (${pastMonths.length})`}</button> : null}
            <button className={styles.sectionAction} type="button" disabled={!yearInvoices.length || privacyMode !== "normal"} onClick={() => openRecords(`${year} tüm invoice kayıtları`, yearInvoices, true)}><List size={13} /> Tüm invoice&apos;ları gör ({privateCount(yearInvoices.length, privacyMode)})</button>
            <button className={styles.sectionAction} type="button" disabled={!yearOrders.length || privacyMode !== "normal"} onClick={() => openRecords(`${year} tüm açık order kayıtları`, yearOrders, true)}><List size={13} /> Tüm açık order&apos;ları gör ({privateCount(yearOrders.length, privacyMode)})</button>
          </div>
        </div>
        <div className={styles.periodGrid}>
          <article className={`${styles.periodCard} ${styles.periodMonth}`}>
            <div className={styles.periodTitle}><span>{isCurrent ? "Rapor ayı" : isPlanning ? "Plan başlangıç ayı" : "Yılın son ayı"}</span><b>{currentMonthData?.label}</b></div>
            <div className={styles.periodMetrics}>
              <OpenRecordsButton rows={monthInvoices} label={`${displayMonth} faturalar`} onOpen={openMonth} showCountryBreakdown><span>Fatura</span><b>{privateMoney(sum(monthInvoices), privacyMode)}</b><small>{privateCount(monthInvoices.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={monthOrders} label={`${displayMonth} açık orderlar`} onOpen={openMonth} showCountryBreakdown><span>Açık order</span><b>{privateMoney(sum(monthOrders), privacyMode)}</b><small>{privateCount(monthOrders.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={monthDeals} label={`${displayMonth} kapanış planlı aktif fırsatlar`} onOpen={openMonth} showCountryBreakdown><span>Pipeline</span><b>{privateMoney(sum(monthDeals), privacyMode)}</b><small>{privateCount(monthDeals.length, privacyMode)} fırsat</small></OpenRecordsButton>
              <OpenRecordsButton rows={monthDeals} label={`${displayMonth} weighted pipeline`} onOpen={openMonth} displayedAmount={currentMonthData?.weightedPipeline ?? 0} valueMode="weighted"><span>Weighted</span><b>{privateMoney(currentMonthData?.weightedPipeline ?? 0, privacyMode)}</b><small>HubSpot projected</small></OpenRecordsButton>
            </div>
          </article>
          <article className={`${styles.periodCard} ${styles.periodQuarter}`}>
            <div className={styles.periodTitle}><span>{isCurrent ? "Rapor çeyreği" : isPlanning ? "Plan başlangıç çeyreği" : "Yılın son çeyreği"}</span><b>Q{currentQuarter}</b></div>
            <div className={styles.periodMetrics}>
              <OpenRecordsButton rows={quarterInvoices} label={`Q${currentQuarter} faturaları`} onOpen={openQuarter} showCountryBreakdown><span>Fatura</span><b>{privateMoney(sum(quarterInvoices), privacyMode)}</b><small>{privateCount(quarterInvoices.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={quarterOrders} label={`Q${currentQuarter} açık orderları`} onOpen={openQuarter} showCountryBreakdown><span>Açık order</span><b>{privateMoney(sum(quarterOrders), privacyMode)}</b><small>{privateCount(quarterOrders.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={quarterDeals} label={`Q${currentQuarter} kapanış planlı aktif fırsatlar`} onOpen={openQuarter} showCountryBreakdown><span>Pipeline</span><b>{privateMoney(sum(quarterDeals), privacyMode)}</b><small>{privateCount(quarterDeals.length, privacyMode)} fırsat</small></OpenRecordsButton>
              <OpenRecordsButton rows={quarterDeals} label={`Q${currentQuarter} weighted pipeline`} onOpen={openQuarter} displayedAmount={quarterWeighted} valueMode="weighted"><span>Weighted</span><b>{privateMoney(quarterWeighted, privacyMode)}</b><small>HubSpot projected</small></OpenRecordsButton>
            </div>
          </article>
        </div>
        <article className={styles.dataCard}>
          <div className={styles.tableWrap}>
            <table className={styles.monthTable}>
              <thead><tr><th>Ay</th><th>Revenue kompozisyonu</th><th>Fatura</th><th>Açık order</th><th>Aktif pipeline</th><th>Weighted pipeline</th><th>Fırsat</th></tr></thead>
              <tbody>
                {!showPastMonths && pastMonths.length ? (
                  <tr className={styles.pastSummaryRow}>
                    <td><b>{past.label}</b><small>{pastMonths.length} ay · dönem özeti</small></td>
                    <td>
                      <div className={styles.pastTrend} aria-label="Geçmiş ayların fatura trendi">
                        {pastMonths.map((item) => {
                          const amount = sum(item.invoices);
                          const height = privacyMode === "normal" ? Math.max((amount / pastInvoiceMax) * 100, amount ? 8 : 2) : 45;
                          return <span key={item.month} title={item.label}><i style={{ height: `${height}%` }} /><small>{item.label.slice(0, 3)}</small></span>;
                        })}
                      </div>
                    </td>
                    <td><OpenRecordsButton rows={past.invoices} label={`${past.label} faturaları`} onOpen={openPast} showCountryBreakdown><b>{privateMoney(sum(past.invoices), privacyMode)}</b><small>{privateCount(past.invoices.length, privacyMode)} kayıt</small></OpenRecordsButton></td>
                    <td><OpenRecordsButton rows={past.orders} label={`${past.label} açık orderları`} onOpen={openPast} showCountryBreakdown><b>{privateMoney(sum(past.orders), privacyMode)}</b><small>{privateCount(past.orders.length, privacyMode)} kayıt</small></OpenRecordsButton></td>
                    <td><OpenRecordsButton rows={past.deals} label={`${past.label} kapanış tarihli aktif fırsatlar`} onOpen={openPast} showCountryBreakdown><b>{privateMoney(sum(past.deals), privacyMode)}</b><small>{privateCount(past.deals.length, privacyMode)} kayıt</small></OpenRecordsButton></td>
                    <td><OpenRecordsButton rows={past.deals} label={`${past.label} weighted pipeline kayıtları`} onOpen={openPast} displayedAmount={past.weightedPipeline} valueMode="weighted"><b>{privateMoney(past.weightedPipeline, privacyMode)}</b><small>HubSpot projected</small></OpenRecordsButton></td>
                    <td><span className={styles.countCell}>{privateCount(past.deals.length, privacyMode)}</span></td>
                  </tr>
                ) : null}
                {visibleMonths.map((item) => {
                  const invoiceAmount = sum(item.invoices);
                  const orderAmount = sum(item.orders);
                  const forecastAmount = invoiceAmount + orderAmount + item.weightedPipeline;
                  const rowClass = [
                    item.month === currentMonth ? styles.currentRow : "",
                    item.month < currentMonth ? styles.pastRow : "",
                    item.month > currentMonth ? styles.futureRow : "",
                    [1, 4, 7, 10].includes(item.month) ? styles.quarterStart : "",
                  ].filter(Boolean).join(" ");
                  return (
                    <tr key={item.month} className={rowClass}>
                      <td><b>{item.label}</b>{item.month === currentMonth ? <span className={styles.nowPill}>{isCurrent ? "Rapor ayı" : isPlanning ? "Plan başlangıcı" : "Yıl sonu"}</span> : null}{[1, 4, 7, 10].includes(item.month) ? <small>Q{Math.floor((item.month - 1) / 3) + 1}</small> : null}</td>
                      <td>
                        <div className={styles.monthComposition} aria-label={`${item.label} revenue kompozisyonu`}>
                          <div><i className={styles.invoiceSegment} style={{ width: `${privacyMode === "normal" ? pct(invoiceAmount, forecastAmount) : 0}%` }} /><i className={styles.orderSegment} style={{ width: `${privacyMode === "normal" ? pct(orderAmount, forecastAmount) : 0}%` }} /><i className={styles.forecastSegment} style={{ width: `${privacyMode === "normal" ? pct(item.weightedPipeline, forecastAmount) : 0}%` }} /></div>
                          <span><b>{privateMoney(invoiceAmount + orderAmount, privacyMode)}</b> garanti · {privateMoney(forecastAmount, privacyMode)} forecast</span>
                        </div>
                      </td>
                      <td><OpenRecordsButton rows={item.invoices} label={`${item.label} faturaları`} onOpen={openInScope(scopes.periods(item.month))} showCountryBreakdown><b>{privateMoney(invoiceAmount, privacyMode)}</b><small>{privateCount(item.invoices.length, privacyMode)} kayıt</small></OpenRecordsButton></td>
                      <td><OpenRecordsButton rows={item.orders} label={`${item.label} açık orderları`} onOpen={openInScope(scopes.periods(item.month))} showCountryBreakdown><b>{privateMoney(orderAmount, privacyMode)}</b><small>{privateCount(item.orders.length, privacyMode)} kayıt</small></OpenRecordsButton></td>
                      <td><OpenRecordsButton rows={item.deals} label={`${item.label} kapanış tarihli aktif fırsatlar`} onOpen={openInScope(scopes.periods(item.month))} showCountryBreakdown><b>{privateMoney(sum(item.deals), privacyMode)}</b><small>{privateCount(item.deals.length, privacyMode)} kayıt</small></OpenRecordsButton></td>
                      <td><OpenRecordsButton rows={item.deals} label={`${item.label} weighted pipeline kayıtları`} onOpen={openInScope(scopes.periods(item.month))} displayedAmount={item.weightedPipeline} valueMode="weighted"><b>{privateMoney(item.weightedPipeline, privacyMode)}</b><small>HubSpot projected</small></OpenRecordsButton></td>
                      <td><span className={styles.countCell}>{privateCount(item.deals.length, privacyMode)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>
        <InfoNote>Takvim ayı ve çeyreğin tamamı kullanılır. {calculationRules.invoice} {calculationRules.order} Fırsatlar planlanan kapanış ayına girer.</InfoNote>
      </section>

      <section id="funnel">
        <div className={styles.sectionHead}>
          <div><span>03</span><h2>Pipeline stage funnel</h2></div>
          <div className={styles.sectionActions}>
            <p>{year} kapanış planı · Tüm şirket · Açık fırsatlar</p>
            <button className={styles.sectionAction} type="button" disabled={!funnelDeals.length || privacyMode !== "normal"} onClick={() => openRecords("Tüm aktif pipeline deal'ları", funnelDeals)}>
              <List size={13} /> Tüm deal&apos;ları gör ({privateCount(funnelDeals.length, privacyMode)})
            </button>
          </div>
        </div>
        <article className={styles.dataCard}>
          {data.stageFunnel.length ? (
            <div className={styles.funnelFlow}>
              {data.stageFunnel.map((stage, index) => {
                const stageAmount = sum(stage.records);
                const color = chartColors[index % chartColors.length];
                return (
                  <button
                    type="button"
                    key={stage.id}
                    style={{ borderTopColor: color, background: `linear-gradient(145deg, ${color}14, var(--paper) 58%)` }}
                    disabled={privacyMode !== "normal"}
                    onClick={() => openInScope(scopes.segment("Aşama · " + stage.label))(`${stage.label} fırsatları`, stage.records)}
                  >
                    <span className={styles.funnelStageHead}><i style={{ background: color }}>{String(index + 1).padStart(2, "0")}</i><b>{stage.label}</b>{privacyMode === "normal" ? <ArrowUpRight size={15} /> : null}</span>
                    <strong>{privateMoney(stageAmount, privacyMode)}</strong>
                    <span className={styles.funnelStageStats}><span><b>{privateCount(stage.records.length, privacyMode)}</b> fırsat</span><span><b>{privacyMode === "hidden" ? "••••" : `%${(stage.probability * 100).toFixed(0)}`}</b> olasılık</span><span><b>{privacyMode === "hidden" ? "••••" : stage.averageAgeDays.toFixed(0)}</b> gün</span></span>
                    <span className={styles.funnelMeter}><i style={{ width: `${privacyMode === "normal" ? Math.max((stageAmount / funnelMax) * 100, 2) : 0}%`, background: color }} /></span>
                    <span className={styles.funnelWeighted}><b>{privateMoney(stage.weightedPipeline, privacyMode)}</b> weighted pipeline</span>
                  </button>
                );
              })}
            </div>
          ) : <div className={styles.empty}>Aktif pipeline stage’i bulunmuyor.</div>}
        </article>
        <InfoNote>Funnel yalnız aktif fırsatları gösterir. Won, Lost ve Open ayrımı stage adından değil HubSpot closed/won alanları ve pipeline metadata’sından yapılır.</InfoNote>
      </section>

      <section id="new-business">
        <div className={styles.sectionHead}>
          <div><span>04</span><h2>New Business</h2></div>
          <p>Toplam portföy ve {year} kazanım kohortu</p>
        </div>
        <div className={styles.nbSplit}>
          <article className={`${styles.nbPanel} ${styles.nbAll}`}>
            <div className={styles.nbPanelHead}>
              <div><span>Tüm New Business portföyü</span><small>Kazanım yılından bağımsız olarak kazanılan fırsatlara bağlı {year} geliri</small></div>
              <div className={styles.nbTotal}><small>Fatura + açık order</small><strong>{privateMoney(sum(data.newBusiness.invoices) + sum(data.newBusiness.orders), privacyMode)}</strong></div>
            </div>
            <div className={styles.nbMetrics}>
              <OpenRecordsButton rows={data.newBusiness.invoices} label="Tüm New Business faturaları" onOpen={openPortfolio}><span>Fatura edilen</span><b>{privateMoney(sum(data.newBusiness.invoices), privacyMode)}</b><small>{privateCount(data.newBusiness.invoices.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={data.newBusiness.orders} label="Tüm New Business açık orderları" onOpen={openPortfolio}><span>Açık order</span><b>{privateMoney(sum(data.newBusiness.orders), privacyMode)}</b><small>{privateCount(data.newBusiness.orders.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={[...nbCarryoverInvoices, ...nbCarryoverOrders]} label="Aynı yıl kazanımı olmayan New Business geliri" onOpen={openInScope({ ...scopes.segment("Aynı yılda kazanılmış bir New Business fırsatına bağlı olmayan gelir"), formula: calculationRules.guaranteed })}><span>Diğer kazanımlar</span><b>{privateMoney(sum(nbCarryoverInvoices) + sum(nbCarryoverOrders), privacyMode)}</b><small>{privateCount(nbCarryoverInvoices.length + nbCarryoverOrders.length, privacyMode)} kayıt</small></OpenRecordsButton>
            </div>
          </article>
          <article className={`${styles.nbPanel} ${styles.nbCurrent}`}>
            <div className={styles.nbPanelHead}>
              <div><span>{year} kazanımları</span><small>Yalnız {year} yılında kazanılan New Business fırsatları ve aynı yıldaki bağlı gelir</small></div>
              <div className={styles.nbTotal}><small>Fatura + açık order</small><strong>{privateMoney(sum(data.newBusiness.sameYearInvoices) + sum(data.newBusiness.sameYearOrders), privacyMode)}</strong></div>
            </div>
            <div className={styles.nbMetrics}>
              <OpenRecordsButton rows={data.newBusiness.sameYearDeals} label={`${year} kazanılan New Business fırsatları`} onOpen={openInScope({ ...scopes.segment("New Business · Kazanılan fırsatlar"), formula: scopes.won.formula })}><span>Closed Won deal</span><b>{privateMoney(sum(data.newBusiness.sameYearDeals), privacyMode)}</b><small>{privateCount(data.newBusiness.sameYearDeals.length, privacyMode)} fırsat</small></OpenRecordsButton>
              <OpenRecordsButton rows={data.newBusiness.sameYearInvoices} label={`${year} kazanımlarına bağlı faturalar`} onOpen={openCohort}><span>Fatura edilen</span><b>{privateMoney(sum(data.newBusiness.sameYearInvoices), privacyMode)}</b><small>{privateCount(data.newBusiness.sameYearInvoices.length, privacyMode)} kayıt</small></OpenRecordsButton>
              <OpenRecordsButton rows={data.newBusiness.sameYearOrders} label={`${year} kazanımlarına bağlı açık orderlar`} onOpen={openCohort}><span>Açık order</span><b>{privateMoney(sum(data.newBusiness.sameYearOrders), privacyMode)}</b><small>{privateCount(data.newBusiness.sameYearOrders.length, privacyMode)} kayıt</small></OpenRecordsButton>
            </div>
          </article>
        </div>
      </section>

      <section id="breakdowns">
        <div className={styles.sectionHead}>
          <div><span>05</span><h2>Revenue kırılımları</h2></div>
          <p>{year} · Tüm şirket · Gerçekleşen, planlanan ve pipeline kompozisyonu</p>
        </div>
        <div className={styles.tabs} role="tablist" aria-label="Revenue kırılımı">
          {data.revenueBreakdowns.map((breakdown) => (
            <button type="button" role="tab" aria-selected={breakdown.key === selectedBreakdown?.key} key={breakdown.key} onClick={() => setBreakdownKey(breakdown.key)}>{breakdown.label}</button>
          ))}
        </div>
        <article className={styles.dataCard}>
          {selectedBreakdown?.entries.length ? (
            <div>
              <DonutChart entries={breakdownChart} overlapping={selectedBreakdown.multiValue} />
              <div className={styles.tableWrap}>
                <table className={styles.breakdownTable}>
                  <thead><tr><th>{selectedBreakdown.label}</th><th>Fatura</th><th>Açık order</th><th>Aktif pipeline</th><th>Weighted</th><th>Garanti gelir</th></tr></thead>
                  <tbody>
                    {selectedBreakdown.entries.map((entry) => {
                      const openCategory = openInScope(scopes.segment(selectedBreakdown.label + " · " + entry.label));
                      const realized = sum(entry.invoices) + sum(entry.orders);
                      return (
                        <tr key={entry.key}>
                          <td><b>{entry.label}</b></td>
                          <td><OpenRecordsButton rows={breakdownRows(entry, "invoices")} label={`${entry.label} faturaları`} onOpen={openCategory}>{privateMoney(sum(entry.invoices), privacyMode)}</OpenRecordsButton></td>
                          <td><OpenRecordsButton rows={breakdownRows(entry, "orders")} label={`${entry.label} açık orderları`} onOpen={openCategory}>{privateMoney(sum(entry.orders), privacyMode)}</OpenRecordsButton></td>
                          <td><OpenRecordsButton rows={breakdownRows(entry, "deals")} label={`${entry.label} aktif fırsatları`} onOpen={openCategory}>{privateMoney(sum(entry.deals), privacyMode)}</OpenRecordsButton></td>
                          <td><OpenRecordsButton rows={breakdownRows(entry, "deals")} label={`${entry.label} weighted fırsatları`} onOpen={openCategory} displayedAmount={entry.weightedPipeline} valueMode="weighted">{privateMoney(entry.weightedPipeline, privacyMode)}</OpenRecordsButton></td>
                          <td><b>{privateMoney(realized, privacyMode)}</b><small> fatura + order</small></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : <div className={styles.empty}>Bu kırılım için sınıflandırılmış kayıt bulunmuyor.</div>}
        </article>
        <InfoNote>{selectedBreakdown?.multiValue ? `${selectedBreakdown.label} çoklu seçim alanıdır. Bir kayıt seçili her kategoride tam tutarıyla yer alabileceği için satır toplamları genel toplamı aşabilir.` : "Belirtilmemiş satırı, ilgili HubSpot alanı boş olan kayıtları görünür tutar."}</InfoNote>
      </section>

      <section id="hygiene">
        <div className={styles.sectionHead}>
          <div><span>06</span><h2>CRM hygiene</h2></div>
          <p>Fatura, order ve deal kayıtlarında operasyon ve sınıflandırma kontrolleri</p>
        </div>
        {visibleHygiene.length ? <div className={styles.hygieneGrid}>
          {visibleHygiene.map((group) => {
            const classification = group.key.startsWith("missing-") || requiredHygieneChecks.some((check) => check.key === group.key);
            const checkPending = hygieneCheckPending(group.key);
            return (
            <button
              type="button"
              className={`${styles.hygieneCard} ${classification ? styles.hygieneClassification : ""}`}
              key={group.key}
              disabled={checkPending || !group.records.length || privacyMode !== "normal"}
              title={group.description}
              onClick={() => openRecords(group.label, group.records, false, "amount", undefined, group.key)}
            >
              <span>{group.label}</span>
              <strong>{checkPending ? "—" : privateCount(group.records.length, privacyMode)}{!checkPending && privacyMode === "normal" ? <small> kayıt</small> : null}</strong>
              {group.records.length && privacyMode === "normal" ? <ArrowUpRight size={14} aria-hidden /> : null}
            </button>
            );
          })}
        </div> : null}
        {cleanHygiene.length ? (
          <button className={styles.hygieneCleanSummary} type="button" aria-expanded={showCleanHygiene} onClick={() => setShowCleanHygiene((current) => !current)}>
            <span><b>{privateCount(cleanHygiene.length, privacyMode)} kontrol temiz</b><small>Sorun bulunmayan kontroller kompakt gösteriliyor.</small></span>
            <span>{showCleanHygiene ? "Temiz kontrolleri gizle" : "Temiz kontrolleri göster"}</span>
          </button>
        ) : null}
      </section>

      <footer>Ereteam · Spark Gelir ve Pipeline Raporu · {formatDate(data.generatedAt)}</footer>
        {detail && privacyMode === "normal" ? <RecordDialog
          calculation={detail.calculation ?? scopes.annual} source={reportSource}
          updated={data.generatedAt} companyTarget={hasTarget ? data.target : undefined}
          hygieneReview={hygieneReview} reportYear={year} coverage={detail.coverage} title={detail.title} rows={detail.hygieneKey ? activeHygiene?.records ?? [] : detail.rows} showCountryBreakdown={detail.showCountryBreakdown} onClose={() => setDetail(null)} onRecordsUpdated={isMutable ? handleRecordsUpdated : undefined} allowEditing={isMutable} valueMode={detail.valueMode ?? "amount"} /> : null}
        {isCurrent && isMutable && privacyMode === "normal" ? <SparkChatWidget /> : null}
      </div>
    </PrivacyContext.Provider>
  );
}
