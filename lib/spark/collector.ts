import { fetchAnnualTarget } from "./budget";
import {
  dealRecord,
  fetchHubSpotData,
  hubspotDealState,
  hubspotHelpers,
  invoiceRecord,
  isHubSpotOpenOrder,
  isIncludedInvoice,
  orderRecord,
  type HubSpotObject,
} from "./hubspot";
import { isBetween, isReportingMonth, isReportingYear, istanbulParts, reportDateKey, rollingPeriod } from "./time";
import type { SparkBreakdown, SparkData, SparkRecord, SparkReports, SparkSourceState } from "./types";

const sum = (records: SparkRecord[]) => records.reduce((total, record) => total + record.amount, 0);

function values(value: string | undefined, multiValue: boolean) {
  const result = multiValue
    ? (value ?? "").split(";").map((item) => item.trim()).filter(Boolean)
    : [value?.trim()].filter((item): item is string => Boolean(item));
  return result.length ? result : ["Belirtilmemiş"];
}

type HubSpotData = Awaited<ReturnType<typeof fetchHubSpotData>>;

export async function collectSparkData(
  now = new Date(),
  options: { reportYear?: number; hubspot?: HubSpotData } = {},
): Promise<{ data: SparkData; sourceState: SparkSourceState }> {
  const generatedAt = now.toISOString();
  const current = istanbulParts(now);
  const year = options.reportYear ?? current.year;
  const historical = year < current.year;
  // Keep the real read time. Only the report windows refer to the past year.
  if (historical) now = new Date(`${year}-12-31T23:59:59.999+03:00`);
  const { start, end } = rollingPeriod(now);
  const month = historical ? 12 : year === current.year ? current.month : 1;
  const sourceState: SparkSourceState = {
    hubspot: { ok: false },
    budget: { ok: false },
  };

  const hubspot = options.hubspot ?? await fetchHubSpotData();
  sourceState.hubspot = { ok: true };
  const { deals, invoices, orders, dealStages, orderStages, ownerMap, invoiceDeals, orderDeals } = hubspot;
  if (invoices.some(row => !invoiceDeals.has(row.id)) || orders.some(row => !orderDeals.has(row.id))) {
    throw new Error("HubSpot ilişki yanıtı eksik. Rapor yenilenemedi.");
  }
  const dealStage = (deal: HubSpotObject) => dealStages.get(deal.properties.dealstage || "");
  const isWon = (deal: HubSpotObject) => hubspotDealState(deal, dealStages) === "won";
  const isLost = (deal: HubSpotObject) => hubspotDealState(deal, dealStages) === "lost";
  const isNewBusiness = (deal: HubSpotObject) => hubspotHelpers.lower(deal.properties.dealtype) === "newbusiness";
  const openDeals = deals.filter((deal) => hubspotDealState(deal, dealStages) === "open");
  const yearOpenDeals = openDeals.filter((deal) => isReportingYear(deal.properties.closedate, year));
  const yearOpenOrders = orders.filter((order) =>
    isHubSpotOpenOrder(order, orderStages) && isReportingYear(order.properties.hs_processed_date, year));
  const yearInvoices = invoices.filter((invoice) =>
    isIncludedInvoice(invoice, hubspot.invoiceCancelledValue) && isReportingYear(invoice.properties.hs_invoice_date, year));
  const stageLabel = (deal: HubSpotObject) => dealStage(deal)?.label || "Tanımsız stage";
  const toDealRecord = (
    deal: HubSpotObject,
    options: { dateProperty?: "createdate" | "closedate"; issues?: string[] } = {},
  ) => dealRecord(deal, ownerMap, { ...options, stage: stageLabel(deal), now });

  const invoiceRows = yearInvoices.map((row) => invoiceRecord(row, ownerMap));
  const orderRows = yearOpenOrders.map((row) => orderRecord(row, ownerMap));
  const monthInvoices = invoiceRows.filter((row) => isReportingMonth(row.date, year, month));
  const monthOrders = orderRows.filter((row) => isReportingMonth(row.date, year, month));
  // Live movement follows event dates, independently of the annual close-date pipeline.
  // A planning-year view still shows only movement belonging to that year's plan.
  const weeklyDeals = year === current.year
    ? deals
    : deals.filter((deal) => isReportingYear(deal.properties.closedate, year));
  const weeklyNewDeals = weeklyDeals
    .filter((deal) => isNewBusiness(deal) && hubspotDealState(deal, dealStages) === "open" && isBetween(deal.properties.createdate, start, end))
    .map((row) => toDealRecord(row, { dateProperty: "createdate" }));
  const weeklyWon = weeklyDeals
    .filter((deal) => isNewBusiness(deal) && isWon(deal) && isBetween(deal.properties.closedate, start, end))
    .map((row) => toDealRecord(row, { dateProperty: "closedate" }));
  const weeklyLost = weeklyDeals
    .filter((deal) => isNewBusiness(deal) && isLost(deal) && isBetween(deal.properties.closedate, start, end))
    .map((row) => toDealRecord(row, { dateProperty: "closedate" }));
  const currentMonthOpenDeals = yearOpenDeals
    .filter((deal) => isReportingMonth(deal.properties.closedate, year, month))
    .map((row) => toDealRecord(row, { dateProperty: "closedate" }))
    .sort((left, right) => new Date(left.date || 0).getTime() - new Date(right.date || 0).getTime());
  const weightedAmount = (deal: HubSpotObject) => hubspotHelpers.amount(deal, "hs_projected_amount_in_home_currency");

  // Scenario candidates deliberately span close years. Existing financial rows are
  // deducted across ALL years; annual reporting populations above stay unchanged.
  const commitments = new Map<string, { amount: number; shared: boolean }>();
  const openIds = new Set(openDeals.map((deal) => deal.id));
  const addCommitment = (row: HubSpotObject, ids: string[], property: string) => {
    const uniqueIds = [...new Set(ids)];
    const candidateIds = uniqueIds.filter((id) => openIds.has(id));
    if (!candidateIds.length) return;
    const amount = hubspotHelpers.amount(row, property);
    for (const id of candidateIds) {
      const previous = commitments.get(id);
      commitments.set(id, {
        amount: (previous?.amount ?? 0) + amount,
        shared: Boolean(previous?.shared || (uniqueIds.length > 1 && amount !== 0)),
      });
    }
  };
  if (!historical) invoices.filter((row) => isIncludedInvoice(row, hubspot.invoiceCancelledValue)).forEach((row) =>
    addCommitment(row, invoiceDeals.get(row.id) ?? [], "hs_amount_billed_in_company_currency"));
  if (!historical) orders.filter((row) => isHubSpotOpenOrder(row, orderStages)).forEach((row) =>
    addCommitment(row, orderDeals.get(row.id) ?? [], "hs_homecurrency_amount"));
  const scenarioDeals = historical ? undefined : openDeals.map((deal) => ({
    ...toDealRecord(deal, { dateProperty: "closedate" }),
    committedAmount: commitments.get(deal.id)?.amount ?? 0,
    sharedCommitment: commitments.get(deal.id)?.shared ?? false,
  }));

  const newBusinessDeals = deals.filter((deal) => isWon(deal) && isNewBusiness(deal));
  const newBusinessIds = new Set(newBusinessDeals.map((deal) => deal.id));
  const sameYearNewBusiness = newBusinessDeals.filter((deal) => isReportingYear(deal.properties.closedate, year));
  const sameYearIds = new Set(sameYearNewBusiness.map((deal) => deal.id));
  const linkedTo = (associationMap: Map<string, string[]>, recordId: string, dealIds: Set<string>) =>
    (associationMap.get(recordId) ?? []).some((dealId) => dealIds.has(dealId));

  const nbInvoices = yearInvoices
    .filter((row) => linkedTo(invoiceDeals, row.id, newBusinessIds))
    .map((row) => {
      const record = invoiceRecord(row, ownerMap);
      record.carryover = !linkedTo(invoiceDeals, row.id, sameYearIds);
      return record;
    });
  const nbOrders = yearOpenOrders
    .filter((row) => linkedTo(orderDeals, row.id, newBusinessIds))
    .map((row) => {
      const record = orderRecord(row, ownerMap);
      record.carryover = !linkedTo(orderDeals, row.id, sameYearIds);
      return record;
    });

  let target = 0;
  try {
    target = await fetchAnnualTarget(year);
    sourceState.budget = { ok: true };
  } catch (error) {
    sourceState.budget = { ok: false, message: error instanceof Error ? error.message : "Hedef okunamadı" };
  }

  const monthLabel = (index: number) => new Intl.DateTimeFormat("tr-TR", {
    month: "short",
    timeZone: "Europe/Istanbul",
  }).format(new Date(Date.UTC(year, index, 1)));
  const monthlyPerformance = Array.from({ length: 12 }, (_, index) => {
    const reportMonth = index + 1;
    const monthDeals = yearOpenDeals
      .filter((deal) => isReportingMonth(deal.properties.closedate, year, reportMonth))
      .map((deal) => toDealRecord(deal, { dateProperty: "closedate" }));
    return {
      month: reportMonth,
      label: monthLabel(index),
      invoices: invoiceRows.filter((row) => isReportingMonth(row.date, year, reportMonth)),
      orders: orderRows.filter((row) => isReportingMonth(row.date, year, reportMonth)),
      deals: monthDeals,
      weightedPipeline: monthDeals.reduce((total, deal) => total + (deal.weightedAmount ?? 0), 0),
    };
  });
  const monthlyInvoiceTrend = monthlyPerformance.map((item) => ({
    month: item.label,
    amount: sum(item.invoices),
  }));

  const stageFunnel = Array.from(new Set(yearOpenDeals.map((deal) => deal.properties.dealstage || "unknown")))
    .map((stageId) => {
      const stage = dealStages.get(stageId);
      const stageDeals = yearOpenDeals.filter((deal) => (deal.properties.dealstage || "unknown") === stageId);
      const records = stageDeals.map((deal) => toDealRecord(deal, { dateProperty: "closedate" }));
      return {
        id: stageId,
        label: stage?.label || "Tanımsız stage",
        probability: stage?.probability ?? 0,
        records,
        weightedPipeline: stageDeals.reduce((total, deal) => total + weightedAmount(deal), 0),
        averageAgeDays: records.length
          ? records.reduce((total, record) => total + (record.ageDays ?? 0), 0) / records.length
          : 0,
        order: stage?.displayOrder ?? Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((left, right) => left.order - right.order)
    .map((stage) => ({
      id: stage.id,
      label: stage.label,
      probability: stage.probability,
      records: stage.records,
      weightedPipeline: stage.weightedPipeline,
      averageAgeDays: stage.averageAgeDays,
    }));

  const dimensions: Array<{
    key: SparkBreakdown["key"];
    label: string;
    property: "country" | "vendor_name" | "revenue_type" | "ereteam_domain";
    multiValue: boolean;
  }> = [
    { key: "country", label: "Ülke", property: "country", multiValue: false },
    { key: "vendor", label: "Vendor", property: "vendor_name", multiValue: true },
    { key: "revenueType", label: "Revenue Type", property: "revenue_type", multiValue: true },
    { key: "domain", label: "Ereteam Domain", property: "ereteam_domain", multiValue: false },
  ];
  const revenueBreakdowns = dimensions.map((dimension): SparkBreakdown => {
    const categoryNames = new Set<string>();
    for (const row of [
      ...yearInvoices,
      ...yearOpenOrders,
      ...yearOpenDeals,
    ]) {
      values(row.properties[dimension.property], dimension.multiValue).forEach((value) => categoryNames.add(value));
    }
    const entries = Array.from(categoryNames).map((category) => {
      const matches = (row: HubSpotObject) => values(row.properties[dimension.property], dimension.multiValue).includes(category);
      const matchingInvoices = yearInvoices.filter(matches);
      const matchingOrders = yearOpenOrders.filter(matches);
      const matchingDeals = yearOpenDeals.filter(matches);
      return {
        key: category,
        label: category,
        invoices: matchingInvoices.map((row) => invoiceRecord(row, ownerMap)),
        orders: matchingOrders.map((row) => orderRecord(row, ownerMap)),
        deals: matchingDeals.map((row) => toDealRecord(row, { dateProperty: "closedate" })),
        weightedPipeline: matchingDeals.reduce((total, deal) => total + weightedAmount(deal), 0),
      };
    }).sort((left, right) =>
      (sum(right.invoices) + sum(right.orders) + sum(right.deals)) -
      (sum(left.invoices) + sum(left.orders) + sum(left.deals))
    );
    return { key: dimension.key, label: dimension.label, multiValue: dimension.multiValue, entries };
  });

  const todayStart = new Date(`${reportDateKey(new Date(generatedAt))}T00:00:00+03:00`).getTime();
  const overdueDeals = yearOpenDeals.filter((deal) => {
    const closeTime = new Date(deal.properties.closedate || "").getTime();
    return Number.isFinite(closeTime) && closeTime < todayStart;
  });
  const missingCloseDate = historical ? [] : openDeals.filter((deal) => !deal.properties.closedate);
  const missingOwner = yearOpenDeals.filter((deal) => !deal.properties.hubspot_owner_id);
  const missingAmount = yearOpenDeals.filter((deal) => {
    const raw = deal.properties.amount_in_home_currency?.trim();
    return !raw || hubspotHelpers.amount(deal, "amount_in_home_currency") === 0;
  });
  const hygiene = [
    { key: "overdue", label: "Close date'i geçmiş", description: "Kapanış tarihi bugünden önce olan aktif fırsatlar", rows: overdueDeals },
    { key: "noCloseDate", label: "Close date eksik", description: "Planlanan kapanış tarihi bulunmayan aktif fırsatlar", rows: missingCloseDate },
    { key: "noOwner", label: "Owner eksik", description: "Sorumlu atanmamış aktif fırsatlar", rows: missingOwner },
    { key: "noAmount", label: "Tutar eksik", description: "Tutarı boş veya sıfır olan aktif fırsatlar", rows: missingAmount },
  ].filter(group => !historical || group.key !== "noCloseDate").map((group) => ({
    key: group.key,
    label: group.label,
    description: group.description,
    records: group.rows.map((row) => toDealRecord(row, {
      dateProperty: "closedate",
      issues: [group.label],
    })),
  }));
  const unpaidInvoices = yearInvoices
    .filter((row) => row.properties.hs_invoice_status !== "paid")
    .map((row) => ({ ...invoiceRecord(row, ownerMap), issues: ["Invoice status Paid değil"] }));
  hygiene.push({
    key: "invoice-status-not-paid",
    label: "Invoice status Paid değil",
    description: `${year} invoice kayıtlarında Invoice status alanı Paid olmayan kayıtlar`,
    records: unpaidInvoices,
  });
  const invoicesWithoutDeal = yearInvoices
    .filter((row) => !(invoiceDeals.get(row.id)?.length))
    .map((row) => ({ ...invoiceRecord(row, ownerMap), issues: ["Deal bağlantısı eksik"] }));
  hygiene.push({
    key: "invoice-without-deal",
    label: "Deal bağlantısı olmayan fatura",
    description: `${year} invoice kayıtlarında bağlı deal bulunmayan kayıtlar`,
    records: invoicesWithoutDeal,
  });
  const breakdownFields = [
    ["country", "Ülke", false],
    ["vendor_name", "Vendor", true],
    ["revenue_type", "Revenue type", true],
    ["ereteam_domain", "Ereteam domain", false],
  ] as const;
  for (const [property, label, multiValue] of breakdownFields) {
    const issue = `${label} eksik`;
    const isMissingValue = (row: HubSpotObject) => multiValue
      ? values(row.properties[property], true).includes("Belirtilmemiş")
      : !row.properties[property]?.trim();
    const invoiceIssues = yearInvoices
      .filter(isMissingValue)
      .map((row) => ({ ...invoiceRecord(row, ownerMap), issues: [issue] }));
    const orderIssues = yearOpenOrders
      .filter(isMissingValue)
      .map((row) => ({ ...orderRecord(row, ownerMap), issues: [issue] }));
    const dealIssues = yearOpenDeals
      .filter(isMissingValue)
      .map((row) => toDealRecord(row, { dateProperty: "closedate", issues: [issue] }));
    hygiene.push({
      key: `missing-${property}`,
      label: issue,
      description: `${year} fatura, açık order ve aktif fırsat kayıtlarında eksik ${label.toLocaleLowerCase("tr-TR")} bilgisi`,
      records: [...invoiceIssues, ...orderIssues, ...dealIssues],
    });
  }

  const data: SparkData = {
    generatedAt,
    reportDate: year <= current.year ? reportDateKey(now) : `${year}-01-01`,
    periodStart: start.toISOString(), periodEnd: end.toISOString(),
    target,
    ytdInvoice: sum(invoiceRows), monthInvoice: sum(monthInvoices), openOrders: sum(orderRows), monthExpected: sum(monthOrders),
    pipeline: yearOpenDeals.reduce((total, deal) => total + hubspotHelpers.amount(deal, "amount_in_home_currency"), 0),
    weightedForecast: yearOpenDeals.reduce((total, deal) => total + weightedAmount(deal), 0),
    yearWeightedPipeline: yearOpenDeals.reduce((total, deal) => total + weightedAmount(deal), 0),
    activeDeals: yearOpenDeals.length,
    scenarioDeals,
    weeklyMovementScope: year === current.year ? "all-close-years" : "report-year",
    weeklyNewPipeline: sum(weeklyNewDeals), weeklyNewDeals, weeklyWon, weeklyLost, currentMonthOpenDeals,
    monthInvoices, monthOrders, monthlyInvoiceTrend, monthlyPerformance, stageFunnel, revenueBreakdowns, hygiene,
    newBusiness: {
      invoices: nbInvoices,
      orders: nbOrders,
      sameYearDeals: sameYearNewBusiness.map((row) => toDealRecord(row, { dateProperty: "closedate" })),
      sameYearInvoices: nbInvoices.filter((row) => !row.carryover),
      sameYearOrders: nbOrders.filter((row) => !row.carryover),
    },
  };
  return { data, sourceState };
}

// A single HubSpot read feeds every year. Rebuild known years even after their
// last item moves to a different year, so the old totals can drop to zero.
export async function collectSparkReports(now = new Date(), known: number[] = [], source?: HubSpotData): Promise<SparkReports> {
  const hubspot = source ?? await fetchHubSpotData();
  const live = istanbulParts(now).year;
  const years = new Set(known.filter(y => Number.isInteger(y) && y >= 2000 && y < live));
  function include(value?: string) {
    if (!value) return;
    const { year } = istanbulParts(new Date(value));
    if (year >= 2000 && year < live) years.add(year);
  }
  for (const row of hubspot.invoices) include(row.properties.hs_invoice_date);
  for (const row of hubspot.orders) include(row.properties.hs_processed_date);
  for (const row of hubspot.deals) include(row.properties.closedate);
  const [current, planning, ...history] = await Promise.all(
    [live, live + 1, ...Array.from(years).sort((a, b) => a - b)]
      .map(reportYear => collectSparkData(now, { reportYear, hubspot })),
  );
  return { current, planning, history };
}
