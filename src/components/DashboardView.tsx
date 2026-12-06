"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  computeAllPeriodSummaries,
  computeDashboardMetrics,
  computeSpecificMonthMetrics,
  formatMoney,
  formatMonthKey,
  getAvailableMonthKeys,
  getLocalDateIso,
} from "@/lib/finance-math";
import type {
  AccountType,
  AppView,
  FlowType,
  PeriodGranularity,
  TimeframeFilter,
} from "@/types/finance";
import type { EditEntryTarget, EntryMode } from "@/components/QuickEntryModal";
import {
  ActivityBarsPulse,
  ConcentricWealthCircles,
} from "@/components/BentoCharts";

interface DashboardViewProps {
  searchQuery: string;
  onNavigate: (view: AppView) => void;
  onOpenEntry: (mode?: EntryMode, flowType?: FlowType) => void;
  onEditEntry: (target: EditEntryTarget) => void;
}

export function DashboardView({
  searchQuery,
  onNavigate,
  onOpenEntry,
  onEditEntry,
}: DashboardViewProps) {
  const { state, updatePreferences, addAccount, updateAccount } = useFinance();
  const currentMonthKey = getLocalDateIso().slice(0, 7);
  const [incomeTimeframe, setIncomeTimeframe] =
    useState<TimeframeFilter>("monthly");
  const [incomeMonth, setIncomeMonth] = useState<string>(currentMonthKey);
  const [expenseTimeframe, setExpenseTimeframe] =
    useState<TimeframeFilter>("monthly");
  const [expenseMonth, setExpenseMonth] = useState<string>(currentMonthKey);
  const [summaryPeriod, setSummaryPeriod] =
    useState<PeriodGranularity>("monthly");
  const [summaryMonth, setSummaryMonth] = useState<string>(currentMonthKey);
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [circleMode, setCircleMode] = useState<"wealth" | "expenses">("wealth");
  const [activityFilter, setActivityFilter] = useState<FlowType | "all">("all");
  const [activitySearch, setActivitySearch] = useState("");
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(
    String(state.preferences.monthlySavingsGoal)
  );
  const [vaultPanelOpen, setVaultPanelOpen] = useState(false);
  const [vaultPanelMode, setVaultPanelMode] = useState<"edit" | "add">("edit");
  const [vaultBankName, setVaultBankName] = useState("");
  const [vaultName, setVaultName] = useState("");
  const [vaultType, setVaultType] = useState<AccountType>("bank");
  const [vaultLastFour, setVaultLastFour] = useState("");
  const [vaultOpening, setVaultOpening] = useState("0");
  const [vaultDetails, setVaultDetails] = useState("");

  const availableMonths = useMemo(
    () => getAvailableMonthKeys(state.transactions),
    [state.transactions]
  );

  const incomeMetrics = useMemo(
    () => computeDashboardMetrics(state, incomeTimeframe, accountFilter),
    [state, incomeTimeframe, accountFilter]
  );

  const selectedIncomeMonthData = useMemo(
    () => computeSpecificMonthMetrics(state, incomeMonth, accountFilter),
    [state, incomeMonth, accountFilter]
  );

  const expenseMetrics = useMemo(
    () => computeDashboardMetrics(state, expenseTimeframe, accountFilter),
    [state, expenseTimeframe, accountFilter]
  );

  const selectedExpenseMonthData = useMemo(
    () => computeSpecificMonthMetrics(state, expenseMonth, accountFilter),
    [state, expenseMonth, accountFilter]
  );

  const metrics = incomeMetrics;

  const periodSummaries = useMemo(
    () => computeAllPeriodSummaries(state, accountFilter),
    [state, accountFilter]
  );

  const selectedSummaryMonthData = useMemo(
    () => computeSpecificMonthMetrics(state, summaryMonth, accountFilter),
    [state, summaryMonth, accountFilter]
  );

  const activePeriodSummary =
    summaryPeriod === "monthly"
      ? {
          period: "monthly" as const,
          label: selectedSummaryMonthData.label,
          income: selectedSummaryMonthData.income,
          expense: selectedSummaryMonthData.expense,
          saving: selectedSummaryMonthData.saving,
          net: selectedSummaryMonthData.net,
          count: selectedSummaryMonthData.count,
        }
      : periodSummaries.find((p) => p.period === summaryPeriod) ??
        periodSummaries[0];

  const displayedTotalIncome =
    incomeTimeframe === "monthly"
      ? selectedIncomeMonthData.income
      : incomeMetrics.totalIncome;

  const displayedTotalExpense =
    expenseTimeframe === "monthly"
      ? selectedExpenseMonthData.expense
      : expenseMetrics.totalExpense;

  const shiftSummaryMonth = (delta: number) => {
    const idx = availableMonths.indexOf(summaryMonth);
    if (idx === -1) return;
    // availableMonths is newest-first, so delta -1 (older) moves to idx + 1
    const nextIdx = Math.max(0, Math.min(availableMonths.length - 1, idx - delta));
    setSummaryMonth(availableMonths[nextIdx]);
  };

  const selectedAccount =
    accountFilter === "all"
      ? state.accounts[0]
      : state.accounts.find((a) => a.id === accountFilter) ?? state.accounts[0];

  const combinedSearch = (activitySearch || searchQuery).trim().toLowerCase();

  const filteredActivities = useMemo(() => {
    return [...state.transactions]
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn))
      .filter((tx) => {
        if (accountFilter !== "all" && tx.accountId !== accountFilter) return false;
        if (activityFilter !== "all" && tx.flowType !== activityFilter) return false;
        if (combinedSearch) {
          const hay = `${tx.title} ${tx.categoryName} ${tx.notes ?? ""}`.toLowerCase();
          if (!hay.includes(combinedSearch)) return false;
        }
        return true;
      })
      .slice(0, 5);
  }, [state.transactions, accountFilter, activityFilter, combinedSearch]);

  const concentricItems = useMemo(() => {
    if (circleMode === "expenses" && metrics.topExpenseCategories.length > 0) {
      return metrics.topExpenseCategories.slice(0, 4).map((c) => ({
        label: c.name.split(" ")[0],
        amount: c.amount,
      }));
    }
    return [
      { label: "Net Worth", amount: Math.max(1, metrics.netWorth) },
      { label: "Bank FDs", amount: Math.max(0, metrics.fdCurrentValue) },
      { label: "Liquid", amount: Math.max(0, metrics.liquidBalance) },
      { label: "Gold", amount: Math.max(0, metrics.goldCurrentValue) },
    ];
  }, [circleMode, metrics]);

  return (
    <div className="space-y-4">
      {/* Row 1 Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
        {/* Card 1: Primary Wallet / Account Card */}
        <div className="xl:col-span-7 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-bold tracking-tight text-ink uppercase">
                  {accountFilter === "all"
                    ? "VAULT"
                    : selectedAccount?.accountType ?? "BANK"}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                {selectedAccount?.bankName && accountFilter !== "all" && (
                  <span className="text-xs font-semibold text-ink truncate">
                    {selectedAccount.bankName}
                  </span>
                )}
                <span className="text-xs text-ink-muted font-medium">
                  •••• {selectedAccount?.lastFour ?? "0000"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (vaultPanelOpen) {
                      setVaultPanelOpen(false);
                      return;
                    }
                    const targetAcc = selectedAccount;
                    setVaultPanelMode(targetAcc ? "edit" : "add");
                    setVaultBankName(targetAcc?.bankName ?? "");
                    setVaultName(targetAcc?.name ?? "");
                    setVaultType(targetAcc?.accountType ?? "bank");
                    setVaultLastFour(targetAcc?.lastFour ?? "");
                    setVaultOpening(String(targetAcc?.openingBalance ?? 0));
                    setVaultDetails(targetAcc?.details ?? "");
                    setVaultPanelOpen(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition inline-flex items-center gap-1 ${
                    vaultPanelOpen
                      ? "bg-ink text-white border-ink"
                      : "bg-subtle border-border text-ink hover:border-accent"
                  }`}
                  title="Add or edit bank name & vault details"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Bank / Vault</span>
                </button>

                <div className="relative">
                  <select
                    value={accountFilter}
                    onChange={(e) => setAccountFilter(e.target.value)}
                    aria-label="Filter account"
                    className="appearance-none bg-subtle border border-border rounded-full pl-3 pr-7 py-1.5 text-xs font-medium text-ink focus:outline-none focus:border-accent cursor-pointer"
                  >
                    <option value="all">All Accounts</option>
                    {state.accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.bankName ? `${acc.bankName} · ${acc.name}` : acc.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-ink-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-subtle/80 border border-border/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-ink-muted">
                  {accountFilter === "all"
                    ? "Liquid cash & bank balance"
                    : selectedAccount?.bankName
                    ? `${selectedAccount.bankName} · ${selectedAccount.name}`
                    : `${selectedAccount?.name} balance`}
                </p>
                {accountFilter !== "all" && selectedAccount?.details && (
                  <p className="text-[10px] text-ink-muted mt-0.5">
                    {selectedAccount.details}
                  </p>
                )}
                <p className="text-2xl font-bold tracking-tight text-ink mt-0.5">
                  <span className="text-accent mr-0.5">
                    {metrics.targetCurrency === "INR" ? "₹" : ""}
                  </span>
                  {formatMoney(
                    metrics.liquidBalance,
                    metrics.targetCurrency
                  ).replace(/^₹\s?/, "")}
                </p>
              </div>
              <div className="flex flex-wrap sm:justify-end gap-1 max-w-full sm:max-w-[230px]">
                <button
                  type="button"
                  onClick={() => setAccountFilter("all")}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium border transition ${
                    accountFilter === "all"
                      ? "bg-ink text-white border-ink"
                      : "bg-surface text-ink-muted border-border hover:text-ink"
                  }`}
                >
                  All
                </button>
                {state.accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setAccountFilter(acc.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-medium border transition truncate max-w-[115px] ${
                      accountFilter === acc.id
                        ? "bg-ink text-white border-ink"
                        : "bg-surface text-ink-muted border-border hover:text-ink"
                    }`}
                    title={acc.bankName ? `${acc.bankName} — ${acc.name}` : acc.name}
                  >
                    {acc.bankName || acc.name}
                  </button>
                ))}
              </div>
            </div>

            {vaultPanelOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!vaultName.trim() && !vaultBankName.trim()) return;
                  const payload = {
                    name: vaultName.trim() || vaultBankName.trim(),
                    bankName: vaultBankName.trim() || undefined,
                    accountType: vaultType,
                    lastFour: vaultLastFour.trim() || undefined,
                    openingBalance: Number(vaultOpening) || 0,
                    currency: metrics.targetCurrency,
                    details: vaultDetails.trim() || undefined,
                  };
                  if (vaultPanelMode === "edit" && selectedAccount) {
                    updateAccount(selectedAccount.id, payload);
                  } else {
                    addAccount(payload);
                  }
                  setVaultPanelOpen(false);
                }}
                className="rounded-2xl bg-subtle border border-border p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    {vaultPanelMode === "edit"
                      ? `Edit Vault (${selectedAccount?.name ?? "Bank"})`
                      : "Add New Bank / Vault"}
                  </span>
                  <div className="flex items-center gap-1 bg-surface p-0.5 rounded-full border border-border">
                    <button
                      type="button"
                      onClick={() => {
                        setVaultPanelMode("edit");
                        setVaultBankName(selectedAccount?.bankName ?? "");
                        setVaultName(selectedAccount?.name ?? "");
                        setVaultType(selectedAccount?.accountType ?? "bank");
                        setVaultLastFour(selectedAccount?.lastFour ?? "");
                        setVaultOpening(String(selectedAccount?.openingBalance ?? 0));
                        setVaultDetails(selectedAccount?.details ?? "");
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition ${
                        vaultPanelMode === "edit"
                          ? "bg-ink text-white"
                          : "text-ink-muted"
                      }`}
                    >
                      Edit Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVaultPanelMode("add");
                        setVaultBankName("");
                        setVaultName("");
                        setVaultType("bank");
                        setVaultLastFour("");
                        setVaultOpening("0");
                        setVaultDetails("");
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition ${
                        vaultPanelMode === "add"
                          ? "bg-accent text-white"
                          : "text-ink-muted"
                      }`}
                    >
                      + New Bank
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={vaultBankName}
                    onChange={(e) => setVaultBankName(e.target.value)}
                    placeholder="Bank name (e.g., HDFC Bank, SBI, GPay)"
                    className="rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    value={vaultName}
                    onChange={(e) => setVaultName(e.target.value)}
                    placeholder="Vault label (e.g., Primary Bank, Salary)"
                    className="rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={vaultType}
                    onChange={(e) => setVaultType(e.target.value as AccountType)}
                    className="rounded-xl bg-surface border border-border px-2.5 py-1.5 text-xs text-ink focus:outline-none"
                  >
                    <option value="bank">Bank</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="wallet">Wallet</option>
                  </select>
                  <input
                    type="text"
                    maxLength={8}
                    value={vaultLastFour}
                    onChange={(e) => setVaultLastFour(e.target.value)}
                    placeholder="Last 4 (e.g. 2719)"
                    className="rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={vaultOpening}
                    onChange={(e) => setVaultOpening(e.target.value)}
                    placeholder="Opening bal"
                    className="rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={vaultDetails}
                    onChange={(e) => setVaultDetails(e.target.value)}
                    placeholder="Details (Branch, IFSC, UPI ID, or note)"
                    className="flex-1 rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-accent text-white text-xs font-semibold shrink-0"
                  >
                    {vaultPanelMode === "edit" ? "Update" : "Add Vault"}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenEntry("transaction", "income")}
                className="py-2.5 px-4 rounded-full bg-ink text-white text-xs font-semibold hover:opacity-90 transition flex items-center justify-center gap-1.5 shadow-soft"
              >
                <span className="w-4 h-4 rounded-full bg-white/15 flex items-center justify-center">
                  <Plus className="w-3 h-3" />
                </span>
                Income
              </button>
              <button
                type="button"
                onClick={() => onOpenEntry("transaction", "expense")}
                className="py-2.5 px-4 rounded-full bg-subtle border border-border text-ink text-xs font-semibold hover:border-accent transition flex items-center justify-center gap-1.5"
              >
                <span className="w-4 h-4 rounded-full bg-accent text-white flex items-center justify-center">
                  <Plus className="w-3 h-3" />
                </span>
                Expense
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3.5 border-t border-border/70 gap-2">
            <div>
              <p className="text-[11px] text-ink-muted">Monthly saving goal</p>
              {editingGoal ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    updatePreferences({
                      monthlySavingsGoal: Math.max(0, Number(goalDraft) || 0),
                    });
                    setEditingGoal(false);
                  }}
                  className="flex items-center gap-1.5 mt-0.5"
                >
                  <input
                    type="number"
                    min="0"
                    step="1"
                    autoFocus
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    className="w-28 rounded-full bg-subtle border border-accent px-2.5 py-0.5 text-xs font-semibold text-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-0.5 rounded-full bg-ink text-white text-[10px] font-medium"
                  >
                    Save
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(state.preferences.monthlySavingsGoal));
                    setEditingGoal(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-accent transition"
                  title="Edit monthly saving goal"
                >
                  <span>
                    {formatMoney(
                      state.preferences.monthlySavingsGoal,
                      metrics.targetCurrency
                    )}
                  </span>
                  <Pencil className="w-3 h-3 text-ink-muted" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate("transactions")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink hover:text-accent transition"
            >
              <span className="w-5 h-5 rounded-full bg-accent text-white flex items-center justify-center text-[10px]">
                →
              </span>
              Full ledger
            </button>
          </div>
        </div>

        {/* Card 2: Total Income & Total Expenses Stack */}
        <div className="xl:col-span-5 flex flex-col gap-3">
          <div className="bg-surface rounded-bento border border-border shadow-card p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <div className="w-7 h-7 rounded-full bg-subtle border border-border flex items-center justify-center">
                  <ArrowDownLeft className="w-3.5 h-3.5 text-ink" />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenEntry("transaction", "income")}
                  title="Add income"
                  aria-label="Add income"
                  className="w-7 h-7 rounded-full bg-ink text-white flex items-center justify-center hover:opacity-90 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {incomeTimeframe === "monthly" && (
                  <div className="relative">
                    <select
                      value={incomeMonth}
                      onChange={(e) => setIncomeMonth(e.target.value)}
                      aria-label="Select income month"
                      className="appearance-none bg-subtle border border-border rounded-full pl-2.5 pr-6 py-1 text-[11px] font-medium text-ink focus:outline-none cursor-pointer"
                    >
                      {availableMonths.map((mk) => (
                        <option key={mk} value={mk}>
                          {formatMonthKey(mk, true)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 text-ink-muted absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                )}
                <div className="relative">
                  <select
                    value={incomeTimeframe}
                    onChange={(e) =>
                      setIncomeTimeframe(e.target.value as TimeframeFilter)
                    }
                    aria-label="Income timeframe"
                    className="appearance-none bg-subtle border border-border rounded-full pl-3 pr-7 py-1 text-[11px] font-medium text-ink focus:outline-none cursor-pointer"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="all">All Time</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-ink-muted absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
            <div className="mt-3">
              <p className="text-xs text-ink-muted">
                Total income
                {incomeTimeframe === "monthly"
                  ? ` · ${formatMonthKey(incomeMonth, false)}`
                  : ""}
              </p>
              <p className="text-2xl font-bold tracking-tight text-ink mt-0.5">
                <span className="text-accent mr-0.5">
                  {incomeMetrics.targetCurrency === "INR" ? "₹" : ""}
                </span>
                {formatMoney(
                  displayedTotalIncome,
                  incomeMetrics.targetCurrency
                ).replace(/^₹\s?/, "")}
              </p>
            </div>
          </div>

          <div className="bg-surface rounded-bento border border-border shadow-card p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <div className="w-7 h-7 rounded-full bg-subtle border border-border flex items-center justify-center">
                  <ArrowUpRight className="w-3.5 h-3.5 text-ink" />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenEntry("transaction", "expense")}
                  title="Add expense"
                  aria-label="Add expense"
                  className="w-7 h-7 rounded-full bg-accent text-white flex items-center justify-center hover:opacity-90 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {expenseTimeframe === "monthly" && (
                  <div className="relative">
                    <select
                      value={expenseMonth}
                      onChange={(e) => setExpenseMonth(e.target.value)}
                      aria-label="Select expense month"
                      className="appearance-none bg-subtle border border-border rounded-full pl-2.5 pr-6 py-1 text-[11px] font-medium text-ink focus:outline-none cursor-pointer"
                    >
                      {availableMonths.map((mk) => (
                        <option key={mk} value={mk}>
                          {formatMonthKey(mk, true)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3 h-3 text-ink-muted absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                )}
                <div className="relative">
                  <select
                    value={expenseTimeframe}
                    onChange={(e) =>
                      setExpenseTimeframe(e.target.value as TimeframeFilter)
                    }
                    aria-label="Expense timeframe"
                    className="appearance-none bg-subtle border border-border rounded-full pl-3 pr-7 py-1 text-[11px] font-medium text-ink focus:outline-none cursor-pointer"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="all">All Time</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-ink-muted absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <p className="text-xs text-ink-muted">
                  Total expenses
                  {expenseTimeframe === "monthly"
                    ? ` · ${formatMonthKey(expenseMonth, false)}`
                    : ""}
                </p>
                <p className="text-2xl font-bold tracking-tight text-ink mt-0.5">
                  <span className="text-accent mr-0.5">
                    {expenseMetrics.targetCurrency === "INR" ? "₹" : ""}
                  </span>
                  {formatMoney(
                    displayedTotalExpense,
                    expenseMetrics.targetCurrency
                  ).replace(/^₹\s?/, "")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("analytics")}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-accent transition text-right"
              >
                <span className="w-4 h-4 rounded-full bg-accent text-white flex items-center justify-center text-[9px] shrink-0">
                  ↗
                </span>
                Chart mode
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Single Enclosed Period Flow Box: switch between Daily / Weekly / Monthly / Yearly */}
      {activePeriodSummary && (
        <div className="bg-surface rounded-bento border border-border shadow-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-semibold text-ink">
                Period Flow ({activePeriodSummary.label})
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-subtle border border-border text-[10px] font-medium text-ink-muted">
                {activePeriodSummary.count}{" "}
                {activePeriodSummary.count === 1 ? "entry" : "entries"}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {summaryPeriod === "monthly" && (
                <div className="flex items-center gap-1 bg-subtle p-1 rounded-full border border-border">
                  <button
                    type="button"
                    onClick={() => shiftSummaryMonth(-1)}
                    className="w-6 h-6 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition"
                    aria-label="Previous month"
                    title="Previous month"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={summaryMonth}
                    onChange={(e) => setSummaryMonth(e.target.value)}
                    aria-label="Select month for Period Flow"
                    className="bg-transparent text-xs font-semibold text-ink px-1 focus:outline-none cursor-pointer"
                  >
                    {availableMonths.map((mk) => (
                      <option key={mk} value={mk}>
                        {formatMonthKey(mk, false)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => shiftSummaryMonth(1)}
                    className="w-6 h-6 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition"
                    aria-label="Next month"
                    title="Next month"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1 bg-subtle p-1 rounded-full border border-border">
              {(
                [
                  { id: "daily", label: "Daily" },
                  { id: "weekly", label: "Weekly" },
                  { id: "monthly", label: "Monthly" },
                  { id: "yearly", label: "Yearly" },
                ] as const
              ).map((tab) => {
                const active = summaryPeriod === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSummaryPeriod(tab.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                      active
                        ? "bg-ink text-white"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
              <p className="text-[11px] text-ink-muted">Income</p>
              <p className="text-base font-bold text-accent mt-0.5">
                +{formatMoney(activePeriodSummary.income, metrics.targetCurrency)}
              </p>
            </div>
            <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
              <p className="text-[11px] text-ink-muted">Expenses</p>
              <p className="text-base font-bold text-ink mt-0.5">
                -{formatMoney(activePeriodSummary.expense, metrics.targetCurrency)}
              </p>
            </div>
            <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
              <p className="text-[11px] text-ink-muted">Saved (FD / Gold)</p>
              <p className="text-base font-bold text-ink mt-0.5">
                {formatMoney(activePeriodSummary.saving, metrics.targetCurrency)}
              </p>
            </div>
            <div className="rounded-2xl bg-subtle/70 border border-border/80 px-4 py-3">
              <p className="text-[11px] text-ink-muted">Net Flow</p>
              <p className="text-base font-bold text-ink mt-0.5">
                {formatMoney(activePeriodSummary.net, metrics.targetCurrency)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Row 2 Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Concentric Nested Circles Card (mirrors "Annual profits") */}
        <div className="lg:col-span-4 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-ink">
              {circleMode === "wealth" ? "Wealth layers" : "Top expenses"}
            </h3>
            <div className="flex bg-subtle p-0.5 rounded-full border border-border">
              <button
                type="button"
                onClick={() => setCircleMode("wealth")}
                className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                  circleMode === "wealth"
                    ? "bg-ink text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Assets
              </button>
              <button
                type="button"
                onClick={() => setCircleMode("expenses")}
                className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                  circleMode === "expenses"
                    ? "bg-ink text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Spend
              </button>
            </div>
          </div>

          <ConcentricWealthCircles
            items={concentricItems}
            currency={metrics.targetCurrency}
          />
        </div>

        {/* Activity Manager */}
        <div className="lg:col-span-8 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-ink">Activity manager</h3>
              <span className="px-2 py-0.5 rounded-full bg-subtle border border-border text-[10px] font-medium text-ink-muted">
                {filteredActivities.length} shown
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Filter activity..."
                  className="w-36 sm:w-44 rounded-full bg-subtle border border-border pl-8 pr-3 py-1 text-[11px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex items-center gap-1 bg-subtle p-0.5 rounded-full border border-border">
                {(["all", "income", "expense", "saving"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setActivityFilter(f)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize transition ${
                      activityFilter === f
                        ? "bg-ink text-white"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch flex-1">
            {/* Left: Clean Recent Activity Stream */}
            <div className="md:col-span-7 rounded-2xl bg-subtle/60 border border-border/80 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between px-1.5 pb-2 border-b border-border/70">
                <p className="text-xs font-semibold text-ink">Recent transactions</p>
                <button
                  type="button"
                  onClick={() => onNavigate("transactions")}
                  className="text-[11px] font-medium text-accent hover:underline"
                >
                  Open full ledger →
                </button>
              </div>

              <div className="divide-y divide-border/60 flex-1 flex flex-col justify-center">
                {filteredActivities.length === 0 ? (
                  <div className="py-8 text-center space-y-2">
                    <p className="text-xs text-ink-muted">No matching entries yet.</p>
                    <button
                      type="button"
                      onClick={() => onOpenEntry("transaction", "expense")}
                      className="px-3.5 py-1.5 rounded-full bg-ink text-white text-[11px] font-medium inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      Add Transaction
                    </button>
                  </div>
                ) : (
                  filteredActivities.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() =>
                        onEditEntry({ type: "transaction", item: tx })
                      }
                      className="w-full py-2.5 px-1.5 flex items-center justify-between gap-2.5 text-left hover:bg-surface/80 rounded-xl transition group"
                      title="Click to edit amount or details"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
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
                          <p className="text-xs font-semibold text-ink truncate group-hover:text-accent transition">
                            {tx.title}
                          </p>
                          <p className="text-[10px] text-ink-muted truncate">
                            {tx.categoryName} · {tx.occurredOn}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                          tx.flowType === "income" ? "text-accent" : "text-ink"
                        }`}
                      >
                        {tx.flowType === "income" ? "+" : "-"}
                        {formatMoney(tx.amount, tx.currency)}
                        <Pencil className="w-2.5 h-2.5 text-ink-muted opacity-0 group-hover:opacity-100 transition" />
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Right: 10d Cash Flow Pulse + FD & Gold Quick Actions */}
            <div className="md:col-span-5 flex flex-col gap-3">
              <div className="rounded-2xl bg-subtle/60 border border-border/80 p-4 flex-1 flex flex-col justify-between">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-ink-muted">Net cash flow</p>
                    <p className="text-xl font-bold text-ink mt-0.5">
                      <span className="text-accent">
                        {metrics.netCashFlow < 0 ? "-" : ""}
                      </span>
                      {formatMoney(
                        Math.abs(metrics.netCashFlow),
                        metrics.targetCurrency
                      )}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10px] font-medium text-ink-muted">
                    10d flow
                  </span>
                </div>

                <ActivityBarsPulse bars={metrics.dailyBars} />

                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-border/60">
                  <span className="text-accent font-semibold">
                    +{formatMoney(metrics.totalIncome, metrics.targetCurrency, { compact: true })} in
                  </span>
                  <span className="text-ink font-semibold">
                    -{formatMoney(metrics.totalExpense, metrics.targetCurrency, { compact: true })} out
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-subtle/60 border border-border/80 p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-ink">FD &amp; Gold Vault</p>
                    <p className="text-[11px] text-ink-muted">
                      {metrics.activeFdCount} active FDs ·{" "}
                      {metrics.goldTotalGrams.toFixed(1)}g gold
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate("savings")}
                    className="text-[11px] font-medium text-accent hover:underline shrink-0"
                  >
                    Inspect →
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenEntry("fd")}
                    className="py-2 px-3 rounded-full bg-ink text-white text-[11px] font-semibold hover:opacity-90 transition inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Bank FD
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEntry("gold")}
                    className="py-2 px-3 rounded-full bg-accent text-white text-[11px] font-semibold hover:opacity-95 transition inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Buy Gold
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Asset Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate("transactions")}
          className="bg-surface rounded-2xl border border-border p-4 flex items-center justify-between hover:border-accent transition text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-subtle flex items-center justify-center">
              <Wallet className="w-4 h-4 text-ink" />
            </div>
            <div>
              <p className="text-xs text-ink-muted">Liquid Cash & Bank</p>
              <p className="text-sm font-bold text-ink">
                {formatMoney(metrics.liquidBalance, metrics.targetCurrency)}
              </p>
            </div>
          </div>
          <span className="text-xs text-ink-muted">→</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("savings")}
          className="bg-surface rounded-2xl border border-border p-4 flex items-center justify-between hover:border-accent transition text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-subtle flex items-center justify-center">
              <Landmark className="w-4 h-4 text-ink" />
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                Bank FDs ({metrics.activeFdCount} active)
              </p>
              <p className="text-sm font-bold text-ink">
                {formatMoney(metrics.fdCurrentValue, metrics.targetCurrency)}
              </p>
            </div>
          </div>
          <span className="text-xs text-accent font-medium">
            Maturity {formatMoney(metrics.fdMaturityValue, metrics.targetCurrency, { compact: true })}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("savings")}
          className="bg-surface rounded-2xl border border-border p-4 flex items-center justify-between hover:border-accent transition text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-accent-pale flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-accent" />
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                Gold ({metrics.goldTotalGrams.toFixed(2)} g · 24K ₹
                {state.preferences.goldRate24kPerGram.toLocaleString("en-IN")}/g)
              </p>
              <p className="text-sm font-bold text-ink">
                {formatMoney(metrics.goldCurrentValue, metrics.targetCurrency)}
              </p>
            </div>
          </div>
          <span className="text-xs text-accent font-semibold">
            {metrics.goldInvestmentRatio > 0
              ? `${metrics.goldInvestmentRatio.toFixed(2)}×`
              : "→"}
          </span>
        </button>
      </div>
    </div>
  );
}
