"use client";

import { useEffect, useRef, useState } from "react";
import {
  hygieneKey,
  mergeRetry,
  resultRows,
  type HygieneChange,
  type HygieneResponse,
  type HygieneResult,
} from "@/lib/spark/hygieneResults";
import type { SparkRecord } from "@/lib/spark/types";
import styles from "./hygieneResults.module.css";

export type HygieneReview = {
  generatedAt: string;
  verified: boolean;
  sourceRows?: SparkRecord[];
  refreshing: boolean;
  message: string;
  onRefresh: () => void;
};

export function useHygieneBatch(review?: HygieneReview) {
  const [result, setResult] = useState<HygieneResult>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [requestedCheck, setRequestedCheck] = useState(false);

  const verified = !!(result && review?.verified && review.sourceRows
    && Date.parse(review.generatedAt) > Date.parse(result.generatedAt));
  const remaining = verified ? new Set(review?.sourceRows?.map(hygieneKey)) : null;
  const failed = new Set(result?.rows.filter(item => item.status === "failed").map(item => hygieneKey(item.record)));
  const conflicts = new Set(result?.rows.filter(item => item.status === "conflicts").map(item => hygieneKey(item.record)));
  const canRetry = (row: SparkRecord) => failed.has(hygieneKey(row)) && (!remaining || remaining.has(hygieneKey(row)));
  const blocked = (row: SparkRecord) => !verified && conflicts.has(hygieneKey(row));
  const clear = () => {
    setRetrying(false);
    setSelected(new Set());
  };
  const finish = (records: SparkRecord[], change: HygieneChange, response: HygieneResponse, fallback?: string) => {
    const { outcome, rows } = resultRows(records, response, fallback);
    setResult({
      generatedAt: review?.generatedAt ?? "",
      change,
      rows: retrying && result ? mergeRetry(result.rows, rows) : rows,
    });
    setRequestedCheck(false);
    clear();
    return outcome;
  };
  const check = () => {
    if (!review || saving || review.refreshing) return;
    clear();
    setRequestedCheck(true);
    review.onRefresh();
  };
  const selectFailed = (rows: SparkRecord[]) => {
    const candidates = rows.filter(canRetry);
    if (!candidates.length || saving || review?.refreshing) return;
    setSelected(new Set(candidates.map(row => row.url)));
    setRetrying(true);
  };
  return {
    result, selected, setSelected, saving, setSaving, retrying, canRetry, selectFailed,
    blocked, clear, finish, check, requestedCheck, review, remaining,
  };
}

export type HygieneBatch = ReturnType<typeof useHygieneBatch>;

export function HygieneResults({ batch, rows, reportYear, allowEditing }: {
  batch: HygieneBatch;
  rows: SparkRecord[];
  reportYear: number;
  allowEditing: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const { result, review, remaining, saving, requestedCheck, retrying } = batch;
  useEffect(() => {
    if (result) panel.current?.scrollIntoView({ block: "nearest" });
  }, [result]);
  if (!result || !review) return null;

  const groups = [
    { status: "updated", label: "Başarılı", title: "Güncellendi" },
    { status: "conflicts", label: "Çakışan", title: remaining ? "İşlem sırasında değişmiş" : "Çakışma var, raporu yenileyin" },
    { status: "failed", label: "Başarısız", title: "Güncelleme doğrulanamadı" },
  ].map(group => ({ ...group, items: result.rows.filter(item => item.status === group.status) }));
  const retryable = rows.filter(batch.canRetry).length;
  const unresolved = result.rows.filter(item => remaining?.has(hygieneKey(item.record)));
  const busy = !!saving || review.refreshing;
  return <section ref={panel} className={styles.results} aria-label="Toplu düzeltme sonucu">
    <div role="status" aria-live="polite">
      <p className={styles.title}>Toplu düzeltme · {result.change.description}</p>
      <div className={styles.counts}>
        {groups.map(group => <b key={group.status} data-outcome={group.status}>{group.label} {group.items.length}</b>)}
      </div>
      {requestedCheck && (review.refreshing
        ? <p>Rapor yenileniyor…</p>
        : remaining
          ? <p className={styles.notice}>{reportYear} raporunda {unresolved.length
            ? <>bu gruptaki {result.rows.length} kaydın {unresolved.length} tanesinde aynı sorun sürüyor.</>
            : <>işlemdeki {result.rows.length} kaydın hiçbiri bu kontrolde görünmüyor.</>}</p>
          : <p className={styles.notice}>{review.verified ? "Yeni raporda bu kontrol bulunamadı." : review.message || "Rapor henüz doğrulanmadı."}</p>)}
      {groups.map(({ status, title, items }) => items.length ? (
        <details key={status} className={styles.group} open={items.length < 6 &&
          (status !== "updated" || items.some(item => remaining?.has(hygieneKey(item.record))))}>
          <summary>{title} ({items.length})</summary>{" "}
          <ul>{items.map(({ record, reason }) => <li key={hygieneKey(record)}>
            <b>{record.name}</b> <span>{record.objectType} #{record.id}</span>
            <p>{reason}</p>
            {remaining && <strong>{remaining.has(hygieneKey(record)) ? "Sorun sürüyor" : "Bu kontrolde artık görünmüyor"}</strong>}
          </li>)}</ul>
        </details>
      ) : null)}
    </div>
    <div className={styles.actions}>
      <button type="button" disabled={busy} onClick={batch.check}>Yenile ve kalanları kontrol et</button>
      {retrying && rows.length === 0 && <button type="button" disabled={busy} onClick={batch.clear}>Vazgeç</button>}
      {allowEditing && retryable > 0 && !retrying && <button type="button" disabled={busy}
        onClick={() => batch.selectFailed(rows)}>Başarısızları seç ({retryable})</button>}
    </div>
    {allowEditing && retryable > 0 && !retrying && <small>Yalnızca listede görünen başarısız kayıtlar seçilir. Tekrar denemek için ayrıca onay vermeniz gerekir.</small>}
    {retrying && rows.length > 0 && <small>Seçimi aşağıdaki tablodan değiştirebilir ve aynı değeri yeniden gönderebilirsiniz.</small>}
  </section>;
}

export function HygieneRetry({ batch, count, onRetry, disabled }: {
  batch: HygieneBatch;
  count: number;
  onRetry: () => void;
  disabled: boolean;
}) {
  return <div className={styles.actions}>
    <span>{batch.result?.change.description}</span>
    <button type="button" disabled={!count || disabled || !!batch.saving} onClick={onRetry}>
      {batch.saving ? "Kaydediliyor" : "Seçilenleri yeniden dene"} ({count})
    </button>
    <button type="button" disabled={!!batch.saving} onClick={batch.clear}>Vazgeç</button>
  </div>;
}
