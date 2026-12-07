"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  computeAllPeriodSummaries,
  computeDashboardMetrics,
  computePeriodSeries,
  computeSpecificMonthMetrics,
  convertCurrency,
  formatMoney,
  getLocalDateIso,
  getWeekStartIso,
} from "@/lib/finance-math";
import type { PeriodGranularity, TimeframeFilter } from "@/types/finance";
import type { EditEntryTarget } from "@/components/QuickEntryModal";
import {
  CategoryBreakdownPie,
  ConcentricWealthCircles,
  DarkSavingsGauge,
  type PieCategorySlice,
} from "@/components/BentoCharts";

const PIE_PALETTE = [
  { fill: "var(--pie-1)", textColor: "var(--pie-text-1)" },
  { fill: "var(--pie-2)", textColor: "var(--pie-text-2)" },
  { fill: "var(--pie-3)", textColor: "var(--pie-text-3)" },
  { fill: "var(--pie-4)", textColor: "var(--pie-text-4)" },
  { fill: "var(--pie-5)", textColor: "var(--pie-text-5)" },
  { fill: "var(--pie-6)", textColor: "var(--pie-text-6)" },
];

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getWeekBounds(todayIso: string, weekOffset: number) {
  const baseMondayIso = getWeekStartIso(todayIso);
  const [y, m, day] = baseMondayIso.split("-").map(Number);
  const start = new Date(y, m - 1, day + weekOffset * 7);
  const end = new Date(y, m - 1, day + weekOffset * 7 + 6);
  const startIso = getLocalDateIso(start);
  const endIso = getLocalDateIso(end);
  const startLabel = start.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
  const endLabel = end.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
  return { startIso, endIso, label: `${startLabel} – ${endLabel}` };
}

const MONTHS = [
  { num: "01", short: "Jan" },
  { num: "02", short: "Feb" },
  { num: "03", short: "Mar" },
  { num: "04", short: "Apr" },
  { num: "05", short: "May" },
  { num: "06", short: "Jun" },
  { num: "07", short: "Jul" },
  { num: "08", short: "Aug" },
  { num: "09", short: "Sep" },
  { num: "10", short: "Oct" },
  { num: "11", short: "Nov" },
  { num: "12", short: "Dec" },
];

export function AnalyticsView({
  onEditEntry,
}: {
  onEditEntry?: (target: EditEntryTarget) => void;
}) {
  const { state } = useFinance();
  const todayIso = getLocalDateIso();
  const [timeframe, setTimeframe] = useState<TimeframeFilter>("monthly");
  const [granularity, setGranularity] = useState<PeriodGranularity>("daily");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    todayIso.slice(0, 7)
  );
  const [statsMode, setStatsMode] = useState<
    "weekly" | "monthly" | "yearly" | "all"
  >("monthly");
  const [statsFlowTab, setStatsFlowTab] = useState<"income" | "expense">(
    "expense"
  );
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [showAllTimelineRows, setShowAllTimelineRows] = useState(false);

  const selectedYear = Number(selectedMonthKey.slice(0, 4));
  const selectedMonthNum = selectedMonthKey.slice(5, 7);

  const availableYears = useMemo(() => {
    const curYr = Number(todayIso.slice(0, 4));
    const yrs = new Set<number>([curYr, curYr - 1]);
    for (const tx of state.transactions) {
      const y = Number(tx.occurredOn.slice(0, 4));
      if (!Number.isNaN(y)) yrs.add(y);
    }
    return Array.from(yrs).sort((a, b) => b - a);
  }, [state.transactions, todayIso]);

  const monthsWithData = useMemo(() => {
    const set = new Set<string>();
    for (const tx of state.transactions) {
      set.add(tx.occurredOn.slice(0, 7));
    }
    return set;
  }, [state.transactions]);

  const monthDetail = useMemo(
    () => computeSpecificMonthMetrics(state, selectedMonthKey, "all"),
    [state, selectedMonthKey]
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(state, timeframe, "all"),
    [state, timeframe]
  );

  const periodSummaries = useMemo(
    () => computeAllPeriodSummaries(state, "all"),
    [state]
  );

  const series = useMemo(
    () => computePeriodSeries(state, granularity, "all"),
    [state, granularity]
  );

  const cur = metrics.targetCurrency;

  const statsData = useMemo(() => {
    const week = getWeekBounds(todayIso, weekOffset);
    const periodLabel =
      statsMode === "monthly"
        ? monthDetail.shortLabel
        : statsMode === "yearly"
        ? String(selectedYear)
        : statsMode === "weekly"
        ? week.label
        : "All Time";

    const filteredTxs = state.transactions.filter((tx) => {
      if (statsMode === "monthly") {
        return tx.occurredOn.slice(0, 7) === selectedMonthKey;
      }
      if (statsMode === "yearly") {
        return tx.occurredOn.slice(0, 4) === String(selectedYear);
      }
      if (statsMode === "weekly") {
        return tx.occurredOn >= week.startIso && tx.occurredOn <= week.endIso;
      }
      return true;
    });

    let incomeTotal = 0;
    let expenseTotal = 0;
    const incomeMap = new Map<string, number>();
    const expenseMap = new Map<string, number>();

    for (const tx of filteredTxs) {
      const amt = convertCurrency(tx.amount, tx.currency, cur);
      if (tx.flowType === "income") {
        incomeTotal += amt;
        incomeMap.set(tx.categoryName, (incomeMap.get(tx.categoryName) ?? 0) + amt);
      } else if (tx.flowType === "expense") {
        expenseTotal += amt;
        expenseMap.set(
          tx.categoryName,
          (expenseMap.get(tx.categoryName) ?? 0) + amt
        );
      }
    }

    const activeTotal = statsFlowTab === "income" ? incomeTotal : expenseTotal;
    const activeMap = statsFlowTab === "income" ? incomeMap : expenseMap;
    const sorted = Array.from(activeMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    const slices: PieCategorySlice[] = sorted.map((item, idx) => {
      const swatch = PIE_PALETTE[idx % PIE_PALETTE.length];
      return {
        name: item.name,
        amount: item.amount,
        pct: activeTotal > 0 ? (item.amount / activeTotal) * 100 : 0,
        fill: swatch.fill,
        textColor: swatch.textColor,
      };
    });

    const activeTxs = filteredTxs
      .filter((tx) => tx.flowType === statsFlowTab)
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));

    return {
      periodLabel,
      incomeTotal,
      expenseTotal,
      slices,
      activeTxs,
    };
  }, [
    state.transactions,
    statsMode,
    statsFlowTab,
    selectedMonthKey,
    selectedYear,
    weekOffset,
    todayIso,
    cur,
    monthDetail.shortLabel,
  ]);

  const stepStatsPeriod = (delta: number) => {
    setActiveCategory(null);
    if (statsMode === "monthly") {
      setSelectedMonthKey((prev) => shiftMonthKey(prev, delta));
    } else if (statsMode === "yearly") {
      setSelectedMonthKey((prev) => `${Number(prev.slice(0, 4)) + delta}-${prev.slice(5, 7)}`);
    } else if (statsMode === "weekly") {
      setWeekOffset((prev) => prev + delta);
    }
  };

  const assetBreakdown = [
    { label: "Bank FDs", amount: metrics.fdCurrentValue },
    { label: "Liquid Cash", amount: Math.max(0, metrics.liquidBalance) },
    { label: "Gold Vault", amount: metrics.goldCurrentValue },
  ];

  const totalAssets = Math.max(
    1,
    assetBreakdown.reduce((sum, item) => sum + item.amount, 0)
  );

  const maxCatExpense = Math.max(
    1,
    ...metrics.topExpenseCategories.map((c) => c.amount)
  );

  const maxMonthCatExpense = Math.max(
    1,
    ...monthDetail.topExpenseCategories.map((c) => c.amount)
  );

  const maxSeriesVal = Math.max(
    1,
    ...series.map((b) => Math.max(b.income, b.expense))
  );

  const timelineTotals = useMemo(
    () =>
      series.reduce(
        (acc, b) => ({
          income: acc.income + b.income,
          expense: acc.expense + b.expense,
          saving: acc.saving + b.saving,
          net: acc.net + b.net,
        }),
        { income: 0, expense: 0, saving: 0, net: 0 }
      ),
    [series]
  );

  const activeSeriesRows = useMemo(
    () =>
      [...series]
        .reverse()
        .filter((b) => b.income > 0 || b.expense > 0 || b.saving > 0),
    [series]
  );

  const visibleSeriesRows = showAllTimelineRows
    ? [...series].reverse()
    : activeSeriesRows;

  return (
    <div className="space-y-6">
      {/* Category Pie Breakdown Card (Reference Stats Style) */}
      <div className="neu-card rounded-bento overflow-hidden">
        {/* Top Period Navigator (< Dec 2026 > | Monthly v) */}
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2">
            {statsMode !== "all" && (
              <button
                type="button"
                onClick={() => stepStatsPeriod(-1)}
                className="w-8 h-8 rounded-full neu-knob flex items-center justify-center text-ink-muted hover:text-ink transition"
                aria-label="Previous period"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <span className="text-sm sm:text-base font-bold tracking-tight text-ink px-1">
              {statsData.periodLabel}
            </span>
            {statsMode !== "all" && (
              <button
                type="button"
                onClick={() => stepStatsPeriod(1)}
                className="w-8 h-8 rounded-full neu-knob flex items-center justify-center text-ink-muted hover:text-ink transition"
                aria-label="Next period"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="relative">
            <select
              value={statsMode}
              onChange={(e) => {
                setActiveCategory(null);
                setStatsMode(
                  e.target.value as "weekly" | "monthly" | "yearly" | "all"
                );
              }}
              aria-label="Select analytics period view"
              className="appearance-none rounded-full neu-pill pl-3.5 pr-8 py-1.5 text-xs font-semibold text-ink focus:outline-none cursor-pointer"
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="all">All Time</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Split Underline Tabs: Income ₹... | Expenses ₹... */}
        <div className="grid grid-cols-2 border-b border-border/80">
          {(
            [
              {
                id: "income",
                label: "Income",
                value: statsData.incomeTotal,
              },
              {
                id: "expense",
                label: "Expenses",
                value: statsData.expenseTotal,
              },
            ] as const
          ).map((tab) => {
            const active = statsFlowTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatsFlowTab(tab.id);
                  setActiveCategory(null);
                }}
                className={`relative py-3 px-4 text-xs sm:text-sm font-semibold tabular-nums transition text-center ${
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                <span>
                  {tab.label}{" "}
                  <span className="ml-1">{formatMoney(tab.value, cur)}</span>
                </span>
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-ink rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* Pie Chart Canvas */}
        <div className="px-4 sm:px-6 py-6 flex items-center justify-center min-h-[240px]">
          {statsData.slices.length === 0 ? (
            <p className="text-xs text-ink-muted text-center py-10">
              No {statsFlowTab === "income" ? "income" : "expenses"} recorded
              for {statsData.periodLabel}.
            </p>
          ) : (
            <CategoryBreakdownPie
              slices={statsData.slices}
              selectedCategory={activeCategory}
              onSelectCategory={(catName) =>
                setActiveCategory((prev) => (prev === catName ? null : catName))
              }
            />
          )}
        </div>

        {/* Category Breakdown Rows ([57%] Category ...... ₹ 135.00) */}
        {statsData.slices.length > 0 && (
          <div className="border-t border-border/80 divide-y divide-border/60">
            {statsData.slices.map((slice) => {
              const isSelected = activeCategory === slice.name;
              const catTxs = statsData.activeTxs.filter(
                (t) => t.categoryName === slice.name
              );
              const roundedPct = Math.round(slice.pct);
              return (
                <div key={slice.name}>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCategory((prev) =>
                        prev === slice.name ? null : slice.name
                      )
                    }
                    className={`w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left transition ${
                      isSelected ? "bg-subtle/80" : "hover:bg-subtle/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={{
                          backgroundColor: slice.fill,
                          color: slice.textColor,
                        }}
                        className="w-12 py-0.5 rounded-md text-[11px] font-bold tabular-nums text-center shrink-0"
                      >
                        {roundedPct}%
                      </span>
                      <span className="text-xs sm:text-sm font-medium text-ink truncate">
                        {slice.name}
                      </span>
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-ink tabular-nums shrink-0">
                      {formatMoney(slice.amount, cur)}
                    </span>
                  </button>

                  {isSelected && catTxs.length > 0 && (
                    <div className="bg-subtle/50 px-5 py-2.5 space-y-2 border-t border-border/40">
                      {catTxs.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-2 text-xs py-1"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-ink truncate">
                              {tx.title}
                            </p>
                            <p className="text-[10px] text-ink-muted">
                              {tx.occurredOn}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-semibold text-ink tabular-nums">
                              {formatMoney(tx.amount, tx.currency)}
                            </span>
                            {onEditEntry && (
                              <button
                                type="button"
                                onClick={() =>
                                  onEditEntry({ type: "transaction", item: tx })
                                }
                                className="w-6 h-6 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition"
                                aria-label={`Edit ${tx.title}`}
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Header & Timeframe Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 neu-card rounded-bento p-5">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Money Flow &amp; Wealth Analytics
          </h2>
          <p className="text-xs text-ink-muted">
            Track incomes &amp; expenses across every day, week, month, and year
          </p>
        </div>
        <div className="w-full sm:w-auto grid grid-cols-5 sm:flex items-center gap-1 neu-inset p-1 rounded-full">
          {(["daily", "weekly", "monthly", "yearly", "all"] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                if (tf !== "all") setGranularity(tf);
              }}
              className={`px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-medium capitalize text-center transition ${
                timeframe === tf
                  ? "neu-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Month-by-Month Individual Monitor (Jan..Dec across years) */}
      <div className="neu-card rounded-bento p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Monthly Monitor ({monthDetail.label})
            </h3>
            <p className="text-xs text-ink-muted">
              Select any month (Jan–Dec) to inspect its individual incomes,
              expenses, and categories
            </p>
          </div>

          <div className="flex items-center gap-1.5 neu-inset p-1 rounded-full">
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedMonthKey(`${yr}-${selectedMonthNum}`)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  selectedYear === yr
                    ? "neu-primary"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        {/* 12 Month Pills */}
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">
          {MONTHS.map((m) => {
            const key = `${selectedYear}-${m.num}`;
            const active = selectedMonthKey === key;
            const hasActivity = monthsWithData.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedMonthKey(key)}
                className={`py-2 px-2 rounded-full text-xs font-medium transition flex items-center justify-center gap-1.5 ${
                  active
                    ? "neu-primary"
                    : "neu-pill text-ink hover:text-accent"
                }`}
              >
                <span>{m.short}</span>
                {hasActivity && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? "bg-current opacity-85" : "bg-accent"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Month KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
            <p className="text-[11px] text-ink-muted">Income</p>
            <p className="text-base font-bold text-accent mt-0.5">
              +{formatMoney(monthDetail.income, cur)}
            </p>
          </div>
          <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
            <p className="text-[11px] text-ink-muted">Expenses</p>
            <p className="text-base font-bold text-ink mt-0.5">
              -{formatMoney(monthDetail.expense, cur)}
            </p>
          </div>
          <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
            <p className="text-[11px] text-ink-muted">Saved</p>
            <p className="text-base font-bold text-ink mt-0.5">
              {formatMoney(monthDetail.saving, cur)}
            </p>
          </div>
          <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
            <p className="text-[11px] text-ink-muted">Net Flow</p>
            <p className="text-base font-bold text-ink mt-0.5">
              {formatMoney(monthDetail.net, cur)}
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
            <p className="text-[11px] text-ink-muted">Savings Rate</p>
            <p className="text-base font-bold text-ink mt-0.5">
              {monthDetail.savingsRate}% ({monthDetail.count} tx)
            </p>
          </div>
        </div>

        {/* Selected Month Categories & Entries */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          <div className="lg:col-span-5 rounded-2xl bg-subtle/50 border border-border/80 p-4 space-y-3">
            <p className="text-xs font-semibold text-ink">
              {monthDetail.shortLabel} Expenses by Category
            </p>
            {monthDetail.topExpenseCategories.length === 0 ? (
              <p className="text-xs text-ink-muted py-6 text-center">
                No expenses recorded in {monthDetail.label}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {monthDetail.topExpenseCategories.map((cat) => {
                  const pct = Math.max(
                    6,
                    Math.round((cat.amount / maxMonthCatExpense) * 100)
                  );
                  return (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-ink font-medium">{cat.name}</span>
                        <span className="font-semibold text-ink">
                          {formatMoney(cat.amount, cur)}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full neu-inset overflow-hidden p-0.5">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full neu-bar rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-subtle/50 border border-border/80 p-4 space-y-2">
            <p className="text-xs font-semibold text-ink">
              {monthDetail.shortLabel} Individual Transactions
            </p>
            {monthDetail.transactions.length === 0 ? (
              <p className="text-xs text-ink-muted py-6 text-center">
                No incomes or expenses logged for {monthDetail.label}.
              </p>
            ) : (
              <div className="divide-y divide-border/60 max-h-64 overflow-y-auto pr-1">
                {monthDetail.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          tx.flowType === "income"
                            ? "neu-knob text-accent"
                            : tx.flowType === "saving"
                            ? "neu-primary"
                            : "neu-knob text-ink-muted"
                        }`}
                      >
                        {tx.flowType === "income" ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        ) : tx.flowType === "saving" ? (
                          <PiggyBank className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">
                          {tx.title}
                        </p>
                        <p className="text-[10px] text-ink-muted truncate">
                          {tx.categoryName} · {tx.occurredOn}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          tx.flowType === "income" ? "text-accent" : "text-ink"
                        }`}
                      >
                        {tx.flowType === "income" ? "+" : "-"}
                        {formatMoney(tx.amount, tx.currency)}
                      </span>
                      {onEditEntry && (
                        <button
                          type="button"
                          onClick={() =>
                            onEditEntry({ type: "transaction", item: tx })
                          }
                          className="w-7 h-7 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition"
                          aria-label={`Edit ${tx.title}`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Enclosed Single-Box Period Summary (Today / This Week / This Month / This Year) */}
      <div className="neu-card rounded-bento p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
          {periodSummaries.map((p) => (
            <div key={p.period} className="py-3 sm:py-0 sm:px-4 first:pl-0 last:pr-0 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">{p.label}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-subtle border border-border text-ink-muted">
                  {p.count} tx
                </span>
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-ink-muted">Income</span>
                <span className="font-semibold text-accent">
                  +{formatMoney(p.income, cur)}
                </span>
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-ink-muted">Expense</span>
                <span className="font-semibold text-ink">
                  -{formatMoney(p.expense, cur)}
                </span>
              </div>
              <div className="flex items-baseline justify-between text-xs pt-1 border-t border-border/60">
                <span className="text-ink-muted">Net</span>
                <span className="font-bold text-ink">
                  {formatMoney(p.net, cur)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Compact Modern Income vs Expense Timeline */}
      <div className="neu-card rounded-bento p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-ink">
              Income vs Expense Timeline
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-accent" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-ink-faint" />
                Expense
              </span>
              <span className="text-ink-faint">·</span>
              <span>
                {activeSeriesRows.length}/{series.length} active
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 neu-inset p-1 rounded-full">
            {(
              [
                { id: "daily", label: "14D" },
                { id: "weekly", label: "8W" },
                { id: "monthly", label: "12M" },
                { id: "yearly", label: "Yearly" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  granularity === g.id
                    ? "neu-primary"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Concise Period Totals Pill Strip */}
        <div className="grid grid-cols-3 gap-2.5 rounded-2xl neu-inset px-4 py-2.5 text-xs">
          <div>
            <p className="text-[10px] text-ink-muted">Inflow</p>
            <p className="font-bold text-accent tabular-nums">
              +{formatMoney(timelineTotals.income, cur)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-ink-muted">Outflow</p>
            <p className="font-bold text-ink tabular-nums">
              -{formatMoney(timelineTotals.expense, cur)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-ink-muted">Net Flow</p>
            <p className="font-bold text-ink tabular-nums">
              {formatMoney(timelineTotals.net, cur)}
            </p>
          </div>
        </div>

        {/* Sleek Slim Bar Chart */}
        <div className="flex items-end justify-between gap-2 h-28 pt-2 pb-1 px-1 overflow-x-auto">
          {series.map((bucket) => {
            const hasVal = bucket.income > 0 || bucket.expense > 0;
            const incPct =
              bucket.income > 0
                ? Math.max(14, Math.round((bucket.income / maxSeriesVal) * 100))
                : 0;
            const expPct =
              bucket.expense > 0
                ? Math.max(14, Math.round((bucket.expense / maxSeriesVal) * 100))
                : 0;
            return (
              <button
                key={bucket.key}
                type="button"
                onClick={() => {
                  if (granularity === "monthly") setSelectedMonthKey(bucket.key);
                }}
                className={`flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-[38px] group ${
                  hasVal ? "opacity-100" : "opacity-55 hover:opacity-85"
                } transition-opacity`}
                title={`${bucket.label}: In ${formatMoney(bucket.income, cur)} / Out ${formatMoney(bucket.expense, cur)}`}
              >
                <div className="flex items-end gap-1 h-20 w-full justify-center">
                  <div className="w-2 h-full rounded-full neu-inset p-[1.5px] flex items-end overflow-hidden">
                    {incPct > 0 && (
                      <div
                        style={{ height: `${incPct}%` }}
                        className="w-full rounded-full neu-bar-vert transition-all duration-300"
                      />
                    )}
                  </div>
                  <div className="w-2 h-full rounded-full neu-inset p-[1.5px] flex items-end overflow-hidden">
                    {expPct > 0 && (
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-full rounded-full neu-bar-muted-vert transition-all duration-300"
                      />
                    )}
                  </div>
                </div>
                <span
                  className={`text-[10px] whitespace-nowrap ${
                    hasVal ? "font-semibold text-ink" : "text-ink-muted"
                  }`}
                >
                  {bucket.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Concise Active-Only Breakdown Cards (No empty zero wall) */}
        <div className="pt-2 border-t border-border/70 space-y-2.5">
          {visibleSeriesRows.length === 0 ? (
            <p className="text-xs text-ink-muted text-center py-2">
              No activity recorded in this window.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visibleSeriesRows.map((b) => (
                <div
                  key={b.key}
                  onClick={() => {
                    if (granularity === "monthly") setSelectedMonthKey(b.key);
                  }}
                  className={`rounded-2xl neu-inset px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                    granularity === "monthly"
                      ? "cursor-pointer hover:ring-1 hover:ring-accent/40 transition"
                      : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{b.label}</p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      <span className="text-accent font-medium">
                        +{formatMoney(b.income, cur)}
                      </span>
                      {" · "}
                      <span>-{formatMoney(b.expense, cur)}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-ink-muted">Net</p>
                    <p className="font-bold text-ink tabular-nums">
                      {formatMoney(b.net, cur)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {series.length > activeSeriesRows.length && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllTimelineRows((v) => !v)}
                className="px-3.5 py-1 rounded-full neu-pill text-[11px] font-medium text-ink-muted hover:text-ink transition"
              >
                {showAllTimelineRows
                  ? "Show active periods only"
                  : `Show all ${series.length} periods (${series.length - activeSeriesRows.length} empty)`}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cash Flow Summary */}
        <div className="lg:col-span-4 neu-card rounded-bento p-5 flex flex-col items-center justify-between gap-4">
          <div className="w-full flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Savings Efficiency</h3>
            <span className="text-xs text-ink-muted capitalize">{timeframe}</span>
          </div>

          <DarkSavingsGauge percentage={metrics.savingsRate} label="Retained" />

          <div className="w-full space-y-2 pt-2 border-t border-border/70 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Total Inflow</span>
              <span className="font-semibold text-ink">
                {formatMoney(metrics.totalIncome, cur)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Total Outflow</span>
              <span className="font-semibold text-ink">
                {formatMoney(metrics.totalExpense, cur)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Saved to FD / Gold / Vault</span>
              <span className="font-semibold text-accent">
                {formatMoney(metrics.totalSavedInPeriod, cur)}
              </span>
            </div>
          </div>
        </div>

        {/* Category Spend & Budget Bars */}
        <div className="lg:col-span-5 neu-card rounded-bento p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-ink">Expense by Category</h3>
            <span className="text-xs text-ink-muted">
              {metrics.topExpenseCategories.length} categories
            </span>
          </div>

          {metrics.topExpenseCategories.length === 0 ? (
            <p className="text-xs text-ink-muted py-12 text-center">
              No expense entries in this timeframe.
            </p>
          ) : (
            <div className="space-y-3.5">
              {metrics.topExpenseCategories.map((cat) => {
                const catConfig = state.categories.find(
                  (c) => c.name === cat.name && c.flowType === "expense"
                );
                const pctOfMax = Math.round((cat.amount / maxCatExpense) * 100);
                const budget = catConfig?.monthlyBudget;
                return (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink">{cat.name}</span>
                      <span className="text-ink font-semibold">
                        {formatMoney(cat.amount, cur)}
                        {budget ? (
                          <span className="text-ink-muted font-normal">
                            {" "}
                            / {formatMoney(budget, cur)}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full neu-inset overflow-hidden p-0.5">
                      <div
                        style={{ width: `${Math.max(6, pctOfMax)}%` }}
                        className="h-full rounded-full neu-bar transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Concentric Asset Mix */}
        <div className="lg:col-span-3 neu-card rounded-bento p-5 flex flex-col justify-between">
          <h3 className="text-sm font-semibold text-ink">Portfolio Mix</h3>
          <ConcentricWealthCircles
            items={[
              { label: "Total", amount: metrics.netWorth },
              ...assetBreakdown,
            ]}
            currency={cur}
          />
          <div className="space-y-1.5 pt-2 border-t border-border/70 text-xs">
            {assetBreakdown.map((item) => (
              <div key={item.label} className="flex justify-between">
                <span className="text-ink-muted">{item.label}</span>
                <span className="font-semibold text-ink">
                  {Math.round((item.amount / totalAssets) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
