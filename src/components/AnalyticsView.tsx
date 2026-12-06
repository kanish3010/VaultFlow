"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Pencil, PiggyBank } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  computeAllPeriodSummaries,
  computeDashboardMetrics,
  computePeriodSeries,
  computeSpecificMonthMetrics,
  formatMoney,
  getLocalDateIso,
} from "@/lib/finance-math";
import type { PeriodGranularity, TimeframeFilter } from "@/types/finance";
import type { EditEntryTarget } from "@/components/QuickEntryModal";
import { ConcentricWealthCircles, DarkSavingsGauge } from "@/components/BentoCharts";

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

  return (
    <div className="space-y-4">
      {/* Header & Timeframe Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface rounded-bento border border-border shadow-card p-5">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Money Flow &amp; Wealth Analytics
          </h2>
          <p className="text-xs text-ink-muted">
            Track incomes &amp; expenses across every day, week, month, and year
          </p>
        </div>
        <div className="w-full sm:w-auto grid grid-cols-5 sm:flex items-center gap-1 bg-subtle p-1 rounded-full border border-border">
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
                  ? "bg-ink text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Month-by-Month Individual Monitor (Jan..Dec across years) */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5 space-y-5">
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

          <div className="flex items-center gap-1.5 bg-subtle p-1 rounded-full border border-border">
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedMonthKey(`${yr}-${selectedMonthNum}`)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  selectedYear === yr
                    ? "bg-ink text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        {/* 12 Month Pills */}
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
          {MONTHS.map((m) => {
            const key = `${selectedYear}-${m.num}`;
            const active = selectedMonthKey === key;
            const hasActivity = monthsWithData.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedMonthKey(key)}
                className={`py-2 px-2 rounded-full text-xs font-medium border transition flex items-center justify-center gap-1.5 ${
                  active
                    ? "bg-accent text-white border-accent"
                    : "bg-subtle text-ink border-border hover:border-ink/40"
                }`}
              >
                <span>{m.short}</span>
                {hasActivity && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? "bg-white" : "bg-accent"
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
                      <div className="w-full h-2 rounded-full bg-surface border border-border/70 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-accent rounded-full"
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
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          tx.flowType === "income"
                            ? "bg-accent-pale text-accent"
                            : tx.flowType === "saving"
                            ? "bg-ink text-white"
                            : "bg-surface border border-border text-ink"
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
      <div className="bg-surface rounded-bento border border-border shadow-card p-5">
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

      {/* Period-by-Period Income vs Expense Timeline */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Income vs Expense Timeline
            </h3>
            <p className="text-xs text-ink-muted">
              Coral bars represent income; dark charcoal bars represent expenses
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-subtle p-1 rounded-full border border-border">
            {(
              [
                { id: "daily", label: "Daily (14d)" },
                { id: "weekly", label: "Weekly (8w)" },
                { id: "monthly", label: "Monthly (12m)" },
                { id: "yearly", label: "Yearly" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  granularity === g.id
                    ? "bg-accent text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dual-bar chart in strict coral + ink palette */}
        <div className="flex items-end justify-between gap-2 h-40 pt-4 pb-1 px-1 overflow-x-auto">
          {series.map((bucket) => {
            const incPct =
              bucket.income > 0
                ? Math.max(8, Math.round((bucket.income / maxSeriesVal) * 100))
                : 3;
            const expPct =
              bucket.expense > 0
                ? Math.max(8, Math.round((bucket.expense / maxSeriesVal) * 100))
                : 3;
            return (
              <div
                key={bucket.key}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-[42px]"
                title={`${bucket.label}: In ${formatMoney(bucket.income, cur)} / Out ${formatMoney(bucket.expense, cur)}`}
              >
                <div className="flex items-end gap-1 h-28 w-full justify-center">
                  <div
                    style={{ height: `${incPct}%` }}
                    className={`w-2.5 rounded-full transition-all duration-300 ${
                      bucket.income > 0 ? "bg-accent" : "bg-border"
                    }`}
                  />
                  <div
                    style={{ height: `${expPct}%` }}
                    className={`w-2.5 rounded-full transition-all duration-300 ${
                      bucket.expense > 0 ? "bg-ink" : "bg-border"
                    }`}
                  />
                </div>
                <span className="text-[10px] text-ink-muted whitespace-nowrap">
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Compact period ledger table */}
        <div className="overflow-x-auto pt-2 border-t border-border/70">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-ink-muted border-b border-border/70">
                <th className="py-2 font-medium">Period</th>
                <th className="py-2 font-medium text-right">Income</th>
                <th className="py-2 font-medium text-right">Expense</th>
                <th className="py-2 font-medium text-right">Saved</th>
                <th className="py-2 font-medium text-right">Net Flow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {[...series].reverse().map((b) => (
                <tr
                  key={b.key}
                  onClick={() => {
                    if (granularity === "monthly") setSelectedMonthKey(b.key);
                  }}
                  className={
                    granularity === "monthly"
                      ? "cursor-pointer hover:bg-subtle/60 transition"
                      : undefined
                  }
                >
                  <td className="py-2 font-medium text-ink">{b.label}</td>
                  <td className="py-2 text-right text-accent font-semibold">
                    +{formatMoney(b.income, cur)}
                  </td>
                  <td className="py-2 text-right text-ink font-semibold">
                    -{formatMoney(b.expense, cur)}
                  </td>
                  <td className="py-2 text-right text-ink-muted">
                    {formatMoney(b.saving, cur)}
                  </td>
                  <td className="py-2 text-right font-bold text-ink">
                    {formatMoney(b.net, cur)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cash Flow Summary */}
        <div className="lg:col-span-4 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col items-center justify-between gap-4">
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
        <div className="lg:col-span-5 bg-surface rounded-bento border border-border shadow-card p-5">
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
                    <div className="w-full h-2.5 rounded-full bg-subtle border border-border/60 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(6, pctOfMax)}%` }}
                        className="h-full rounded-full bg-accent transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Concentric Asset Mix */}
        <div className="lg:col-span-3 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between">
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
