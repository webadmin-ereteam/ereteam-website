"use client";

import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, ChevronDown, ChevronUp, FlaskConical, Plus, RotateCcw, Search, X } from "lucide-react";
import { calculateScenario, evaluateAllocation, scenarioAvailable, scenarioDealCloseYear, scenarioDealList, splitScenarioAmount, type ScenarioAllocation, type ScenarioSelection, type ScenarioDealPeriod, type ScenarioDealSort } from "@/lib/spark/scenario";
import type { SparkScenarioDeal } from "@/lib/spark/types";
import styles from "./pipelineScenario.module.css";

const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value);
const percent = (value: number) => `%${value.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
const closeDate = (value?: string) => {
  const date = new Date(value ?? "");
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" }).format(date) : "Belirsiz";
};

export default function PipelineScenario({ deals, year, baseline, target, targetUnavailable, hidden }: {
  deals?: SparkScenarioDeal[];
  year: number;
  baseline: number;
  target: number;
  targetUnavailable: string;
  hidden: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<ScenarioDealPeriod>(year);
  const [sort, setSort] = useState<ScenarioDealSort>("date-asc");
  const [selections, setSelections] = useState<ScenarioSelection[]>([]);
  const [previous, setPrevious] = useState<{ selections: ScenarioSelection[]; search: string } | null>(null);
  const undo = () => {
    if (!previous) return;
    setSelections(previous.selections);
    setSearch(previous.search);
    setPrevious(null);
  };
  const prefix = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const years = Array.from({ length: 11 }, (_, index) => year + index);
  const result = calculateScenario(deals ?? [], selections, year, baseline, target);
  const selectedIds = new Set(selections.map((selection) => selection.id));
  const closeYears = [...new Set([year, year + 1, ...(deals ?? []).map((deal) => scenarioDealCloseYear(deal.date)).filter((value): value is number => value !== null)])].sort((a, b) => a - b);
  const visibleDeals = scenarioDealList(deals ?? [], period, sort, search);
  const visibleIds = new Set(visibleDeals.map((deal) => deal.id));
  const hiddenSelections = selections.filter((selection) => !visibleIds.has(selection.id)).length;
  const update = (id: string, allocations: ScenarioAllocation[], canUndo = false) => {
    setPrevious(canUndo ? { selections, search } : null);
    setSelections((current) => current.map((selection) => selection.id === id ? { ...selection, allocations } : selection));
  };
  const remove = (id: string) => {
    setPrevious({ selections, search });
    setSelections((current) => current.filter((selection) => selection.id !== id));
  };
  const toggle = (deal: SparkScenarioDeal) => {
    if (selectedIds.has(deal.id)) remove(deal.id);
    else {
      setPrevious(null);
      setSelections((current) => [...current, { id: deal.id, allocations: [{ year, amount: "" }, { year: year + 1, amount: "" }] }]);
    }
  };
  const reset = () => { setPrevious({ selections, search }); setSelections([]); setSearch(""); searchRef.current?.focus(); };
  const baseWidth = target > 0 ? Math.min(100, Math.max(0, baseline / target * 100)) : 0;
  const additionWidth = target > 0 ? Math.min(100 - baseWidth, Math.max(0, result.contribution / target * 100)) : 0;

  return <div className={styles.scenario} id="pipeline-scenario">
    <div className={styles.heading}>
      <div className={styles.headingCopy}>
        <span className={styles.icon}><FlaskConical size={20} aria-hidden /></span>
        <div><span className={styles.eyebrow}>PIPELINE SENARYOSU</span><h3>Bu işler kazanılırsa?</h3><p>Yıllara göre dağıtın, {year} toplamına etkisini görün.</p></div>
      </div>
      <button type="button" className={styles.primary} disabled={hidden} aria-expanded={open && !hidden} aria-controls={`${prefix}-workspace`} onClick={() => setOpen((value) => !value)}>
        {open ? "Senaryoyu daralt" : selections.length ? "Senaryoya dön" : "Senaryo oluştur"}{open ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
      </button>
    </div>
    {open && !hidden ? <div id={`${prefix}-workspace`} className={styles.workspace}>
      {!deals ? <p className={styles.empty}>Senaryo için güncel bağlantı verileri gerekiyor. Üstteki “Veriyi yenile” düğmesini kullanın.</p> : <>
        <div className={styles.scope}><span><b>{year} · Tüm şirket</b> · Özet filtrelerinden bağımsız</span><span>Bu sayfaya özel deneme · Yeniden yükleyince sıfırlanır</span></div>
        <div className={styles.mobileResult}><span><small>{year} senaryo toplamı{result.invalid ? " · Geçerli işler" : ""}</small><b>{money(result.total)}</b></span><a href={`${"#"}${prefix}-result`}>Sonucu gör <ArrowDown size={14} aria-hidden /></a></div>
        <div className={styles.layout}>
          <div className={styles.editor}>
            <div className={styles.stepHead}><h4><span>1</span> İşleri seçin</h4><span>{visibleDeals.length} iş</span></div>
            <div className={styles.listControls}>
              <label><span>Kapanış yılı</span><select aria-label="İşlerin kapanış yılı" value={period} onChange={(event) => setPeriod(event.target.value === "all" || event.target.value === "undated" ? event.target.value : Number(event.target.value))}>
                <option value="all">Tüm yıllar</option>
                {closeYears.map((option) => <option key={option} value={option}>{option}{option === year ? " · Rapor yılı" : option === year + 1 ? " · Sonraki yıl" : ""}</option>)}
                <option value="undated">Tarihi olmayanlar</option>
              </select></label>
              <label><span>Sıralama</span><select aria-label="İşleri sırala" value={sort} onChange={(event) => setSort(event.target.value as ScenarioDealSort)}>
                <option value="date-asc">Kapanış · Önce en yakın</option><option value="date-desc">Kapanış · Önce en ileri</option>
              </select></label>
            </div>
            <label className={styles.search}><Search size={17} aria-hidden /><input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="İş, satış sorumlusu veya stage ara" aria-label="Senaryo için iş ara" />{search ? <button type="button" aria-label="Aramayı temizle" onClick={() => { setSearch(""); searchRef.current?.focus(); }}><X size={15} /></button> : null}</label>
            <div className={styles.dealList} role="group" aria-label="Senaryoya eklenecek açık işler">
              {visibleDeals.length ? visibleDeals.map((deal) => {
                const available = scenarioAvailable(deal);
                const disabled = deal.sharedCommitment || available <= 0 || deal.amount <= 0;
                return <label key={deal.id} className={`${styles.dealOption} ${selectedIds.has(deal.id) ? styles.selected : ""}`}>
                  <input type="checkbox" checked={selectedIds.has(deal.id)} disabled={disabled && !selectedIds.has(deal.id)} onChange={() => toggle(deal)} />
                  <span className={styles.dealCopy}><b>{deal.name}</b><small>{deal.owner || "Sorumlu belirtilmemiş"} · {deal.stage} · Kapanış: {closeDate(deal.date)}</small>{disabled ? <small>{deal.sharedCommitment ? "Ortak fatura/order bağlantısı var; dağılımı belirsiz." : "Dağıtılabilecek ek tutar yok."}</small> : null}</span>
                  <span className={styles.dealAmount}><b>{deal.sharedCommitment ? "Kontrol gerekli" : money(available)}</b><small>{deal.sharedCommitment ? "dağılım belirsiz" : "dağıtılabilir"}</small></span>
                </label>;
              }) : <p className={styles.empty}>Seçili yıl ve aramaya uygun açık iş bulunamadı. Başka bir yıl veya “Tüm yıllar”ı seçebilirsiniz.</p>}
            </div>
            {hiddenSelections ? <p className={styles.filterNote}>{hiddenSelections} seçili iş bu listede görünmüyor. Dağılımları aşağıda korunur.</p> : null}
            <div className={styles.stepHead}><h4><span>2</span> Fatura yıllarına dağıtın</h4>
              {previous && <button type="button" className={styles.textButton} onClick={undo}><RotateCcw size={13} aria-hidden /> Geri al</button>}
              {selections.length ? <button type="button" className={styles.textButton} onClick={reset}><RotateCcw size={13} aria-hidden /> Sıfırla</button> : null}</div>
            {!selections.length ? <div className={styles.selectionEmpty}><ArrowUpRight size={23} aria-hidden /><b>Önce bir iş seçin</b><p>Ardından hangi yıl ne kadar ek fatura beklediğinizi girin. Birkaç işi birlikte deneyebilirsiniz.</p></div> : selections.map((selection) => {
              const deal = deals.find((candidate) => candidate.id === selection.id);
              if (!deal) return <div key={selection.id} className={styles.allocationCard}><p>Bu iş artık açık pipeline’da bulunmuyor.</p><button type="button" className={styles.textButton} onClick={() => remove(selection.id)}>Senaryodan çıkar</button></div>;
              const allocation = evaluateAllocation(deal, selection.allocations, year);
              const errorId = `${prefix}-${deal.id}-error`;
              return <article key={deal.id} className={styles.allocationCard}>
                <div className={styles.allocationHead}><a href={deal.url} target="_blank" rel="noopener noreferrer">{deal.name}<ArrowUpRight size={14} aria-hidden /></a><button type="button" className={styles.iconButton} onClick={() => remove(deal.id)} aria-label={`${deal.name} işini senaryodan çıkar`}><X size={17} /></button></div>
                <div className={styles.amountContext}><span>İş bedeli <b>{money(deal.amount)}</b></span><span>Bağlı fatura + açık order <b>{money(deal.committedAmount)}</b></span><span>Dağıtılabilir <b>{money(allocation.available)}</b></span></div>
                <div className={styles.allocationRows}>
                  {selection.allocations.map((row, index) => <div key={row.year} className={styles.allocationRow}>
                    <label><span>Fatura yılı</span><select aria-label={`${deal.name} ${index + 1}. fatura yılı`} value={row.year} onChange={(event) => update(deal.id, selection.allocations.map((item, rowIndex) => rowIndex === index ? { ...item, year: Number(event.target.value) } : item))}>{years.filter((option) => option === row.year || !selection.allocations.some((item) => item.year === option)).map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
                    <label className={styles.amountInput}><span>Ek fatura · USD</span><input type="text" inputMode="decimal" autoComplete="off" placeholder="Tutar girin" value={row.amount} aria-label={`${deal.name} ${row.year} ek fatura tutarı USD`} aria-invalid={Boolean(allocation.error)} aria-describedby={allocation.error ? errorId : undefined} onChange={(event) => update(deal.id, selection.allocations.map((item, rowIndex) => rowIndex === index ? { ...item, amount: event.target.value.replace(",", ".") } : item))} /></label>
                    <button type="button" className={styles.iconButton} disabled={selection.allocations.length === 1} onClick={() => update(deal.id, selection.allocations.filter((_, rowIndex) => rowIndex !== index), true)} aria-label={`${deal.name} ${row.year} dağılımını kaldır`}><X size={15} /></button>
                  </div>)}
                </div>
                <div className={styles.allocationActions}>
                  <button type="button" className={styles.textButton} disabled={selection.allocations.length >= years.length} onClick={() => { const next = years.find((option) => !selection.allocations.some((item) => item.year === option)); if (next) update(deal.id, [...selection.allocations, { year: next, amount: "" }]); }}><Plus size={14} aria-hidden /> Yıl ekle</button>
                  <button type="button" className={styles.textButton} onClick={() => update(deal.id, selection.allocations.map((row) => ({ ...row, amount: row.year === year ? String(allocation.available) : "" })), true)} disabled={Boolean(deal.sharedCommitment || allocation.available <= 0) || !selection.allocations.some((row) => row.year === year)}>Tamamı {year}</button>
                  <button type="button" className={styles.textButton} onClick={() => { const halves = splitScenarioAmount(allocation.available); update(deal.id, selection.allocations.map((row, index) => ({ ...row, amount: index < 2 ? String(halves[index]) : "" })), true); }} disabled={selection.allocations.length < 2 || deal.sharedCommitment || allocation.available <= 0}>İki yıla eşit böl{selection.allocations.length >= 2 && <> · {selection.allocations[0].year} ve {selection.allocations[1].year}</>}</button>
                </div>
                {allocation.error ? <p id={errorId} className={styles.error} role="alert">{allocation.error} Bu iş hesaba katılmıyor.</p> : <p className={styles.allocationStatus}>{!allocation.hasAmount ? "Dağılım bekliyor · Tutar girilene kadar katkısı 0 USD." : allocation.unallocated > 0 ? `${money(allocation.unallocated)} henüz dağıtılmadı; hesaba katılmıyor.` : <><Check size={14} aria-hidden /> Dağıtılabilir tutarın tamamı planlandı.</>}</p>}
              </article>;
            })}
            {selections.length ? <p className={styles.hint}>Tutarları binlik ayırıcı olmadan girin: 100000 veya 100000,50.</p> : null}
          </div>
          <aside id={`${prefix}-result`} className={styles.summary} aria-label={`${year} senaryo sonucu`}>
            <div className={styles.summaryHead}><span className={styles.eyebrow}>KAZANILIRSA</span><h4>{year} gelir etkisi</h4><p>Seçilen işlerin o yıl faturalanacak ek kısmı</p></div>
            <div className={styles.equation}><div><span>Mevcut fatura + açık order</span><b>{money(baseline)}</b></div><div className={styles.addition}><span>+ Senaryonun {year} katkısı</span><b>{money(result.contribution)}</b></div><ArrowDown size={17} aria-hidden /></div>
            <div className={styles.result} role="status" aria-live="polite" aria-atomic="true"><span>Senaryo toplamı{result.invalid ? " · Geçerli işler" : ""}</span><strong>{money(result.total)}</strong>{result.coverageChange !== null ? <small>Hedef karşılamaya +{result.coverageChange.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} puan</small> : null}</div>
            {result.coverage !== null ? <div className={styles.target}>
              <div><span>Hedef karşılama</span><b>{percent(result.coverage)}</b></div><div className={styles.meter} aria-hidden><i style={{ width: `${baseWidth}%` }} /><i style={{ width: `${additionWidth}%` }} /></div><div className={styles.legend}><span><i /> Mevcut</span><span><i /> Senaryo katkısı</span></div>
              <dl><div><dt>{year} hedefi</dt><dd>{money(target)}</dd></div><div><dt>{result.surplus ? "Hedefin üzerinde" : "Hedefe kalan"}</dt><dd>{money(result.surplus || result.remaining || 0)}</dd></div></dl>
            </div> : <p className={styles.hint}>{targetUnavailable}. Tutar etkisini görebilirsiniz.</p>}
            {selections.length ? <div className={styles.yearSummary}><h5>Yıllara göre ek katkı</h5>{years.filter((option) => result.byYear.has(option)).map((option) => <div key={option}><span>{option}{option === year ? " · Seçili rapor" : ""}</span><b>+{money(result.byYear.get(option) ?? 0)}</b></div>)}{result.pending ? <p>{result.pending} iş dağılım bekliyor.</p> : null}{result.unallocated > 0 ? <p>{money(result.unallocated)} henüz yıllara dağıtılmadı.</p> : null}{result.invalid ? <p className={styles.error} role="alert">{result.invalid} işteki dağılımı düzeltin; bu işler toplama dahil değil.</p> : null}</div> : null}
            <p className={styles.method}>Seçtiğiniz işler kazanılmış kabul edilir (%100). Mevcut weighted pipeline eklenmez. Bağlı, iptal edilmemiş faturalar ve açık order’lar tüm yıllarda dağıtılabilir tutardan düşülür. Bağlantısız kayıtlar eşleştirilemez.</p>
            <div className={styles.footer}><FlaskConical size={14} aria-hidden /> Senaryo · Rapor ve CRM kayıtları değişmez</div>
          </aside>
        </div>
      </>}
    </div> : null}
  </div>;
}
