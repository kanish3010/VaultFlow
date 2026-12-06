"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Download,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { exportTransactionsToCsv } from "@/lib/export-utils";
import {
  convertCurrency,
  filterTransactionsByTimeframe,
  formatMoney,
  formatMonthKey,
  getAvailableMonthKeys,
  getLocalDateIso,
  getWeekStartIso,
} from "@/lib/finance-math";
import type {
  CurrencyCode,
  FlowType,
  PeriodGranularity,
  TimeframeFilter,
  Transaction,
} from "@/types/finance";
import type { EditEntryTarget, EntryMode } from "@/components/QuickEntryModal";

interface TransactionsViewProps {
  globalSearch: string;
  onOpenEntry: (mode?: EntryMode, flowType?: FlowType) => void;
  onEditEntry: (target: EditEntryTarget) => void;
}

type GroupMode = "flat" | PeriodGranularity;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatHumanDate(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) return "Today";
  const tMs = new Date(`${todayIso}T00:00:00Z`).getTime();
  const dMs = new Date(`${isoDate}T00:00:00Z`).getTime();
  if (Math.round((tMs - dMs) / 86400000) === 1) return "Yesterday";
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function TransactionRow({
  tx,
  accountName,
  primaryCurrency,
  onEdit,
  onDelete,
}: {
  tx: Transaction;
  accountName?: string;
  primaryCurrency: CurrencyCode;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group py-4 px-5 flex items-center justify-between gap-4 hover:bg-subtle/60 transition rounded-2xl">
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            tx.flowType === "income"
              ? "bg-accent-pale text-accent"
              : tx.flowType === "saving"
              ? "bg-ink text-white"
              : "bg-subtle border border-border text-ink"
          }`}
        >
          {tx.flowType === "income" ? (
            <ArrowDownLeft className="w-4 h-4" />
          ) : tx.flowType === "saving" ? (
            <PiggyBank className="w-4 h-4" />
          ) : (
            <ArrowUpRight className="w-4 h-4" />
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-semibold text-ink truncate">{tx.title}</p>
          <div className="flex items-center gap-2 text-xs text-ink-muted flex-wrap">
            <span className="text-ink font-medium">{tx.categoryName}</span>
            <span>·</span>
            <span>{tx.occurredOn}</span>
            {accountName && (
              <>
                <span>·</span>
                <span>{accountName}</span>
              </>
            )}
            {tx.bankName && (
              <>
                <span>·</span>
                <span className="text-ink">{tx.bankName}</span>
              </>
            )}
            {tx.notes && (
              <>
                <span>·</span>
                <span className="truncate max-w-[200px]">{tx.notes}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="text-right">
          <p
            className={`text-sm sm:text-base font-bold tracking-tight ${
              tx.flowType === "income" ? "text-accent" : "text-ink"
            }`}
          >
            {tx.flowType === "income" ? "+" : "-"}
            {formatMoney(tx.amount, tx.currency)}
          </p>
          {tx.currency !== primaryCurrency && (
            <p className="text-[11px] text-ink-muted">
              ≈{" "}
              {formatMoney(
                convertCurrency(tx.amount, tx.currency, primaryCurrency),
                primaryCurrency
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:opacity-75 group-hover:opacity-100 transition">
          <button
            type="button"
            onClick={onEdit}
            className="w-8 h-8 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition"
            aria-label={`Edit ${tx.title}`}
            title="Edit amount or details"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="w-8 h-8 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-accent transition"
            aria-label={`Delete ${tx.title}`}
            title="Delete"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function TransactionsView({
  globalSearch,
  onOpenEntry,
  onEditEntry,
}: TransactionsViewProps) {
  const { state, deleteTransaction, addCategory, updateCategory, deleteCategory } =
    useFinance();
  const [flowFilter, setFlowFilter] = useState<FlowType | "all">("all");
  const [timeframeFilter, setTimeframeFilter] = useState<TimeframeFilter>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [groupMode, setGroupMode] = useState<GroupMode>("daily");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [showCategories, setShowCategories] = useState(false);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState("");
  const [newCatFlow, setNewCatFlow] = useState<FlowType>("expense");
  const [newCatBank, setNewCatBank] = useState("");
  const [newCatDetails, setNewCatDetails] = useState("");

  const todayIso = getLocalDateIso();
  const availableMonths = useMemo(
    () => getAvailableMonthKeys(state.transactions, todayIso),
    [state.transactions, todayIso]
  );
  const query = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    const byPeriod =
      monthFilter !== "all"
        ? state.transactions.filter(
            (tx) => tx.occurredOn.slice(0, 7) === monthFilter
          )
        : filterTransactionsByTimeframe(state.transactions, timeframeFilter);
    return [...byPeriod]
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn))
      .filter((tx) => {
        if (flowFilter !== "all" && tx.flowType !== flowFilter) return false;
        if (categoryFilter !== "all" && tx.categoryName !== categoryFilter) {
          return false;
        }
        if (query) {
          const hay = `${tx.title} ${tx.categoryName} ${tx.notes ?? ""}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });
  }, [state.transactions, timeframeFilter, monthFilter, flowFilter, categoryFilter, query]);

  const groupedTransactions = useMemo(() => {
    if (groupMode === "flat") return null;
    const cur = state.preferences.primaryCurrency;
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        income: number;
        expense: number;
        items: Transaction[];
      }
    >();

    for (const tx of filtered) {
      let key = tx.occurredOn;
      let label = formatHumanDate(tx.occurredOn, todayIso);
      if (groupMode === "weekly") {
        key = getWeekStartIso(tx.occurredOn);
        label = `Week of ${formatHumanDate(key, todayIso)}`;
      } else if (groupMode === "monthly") {
        key = tx.occurredOn.slice(0, 7);
        const [y, m] = key.split("-");
        label = `${MONTHS[Math.max(0, Number(m) - 1)] ?? m} ${y}`;
      } else if (groupMode === "yearly") {
        key = tx.occurredOn.slice(0, 4);
        label = `Year ${key}`;
      }

      const existing = map.get(key) ?? {
        key,
        label,
        income: 0,
        expense: 0,
        items: [],
      };
      const amt = convertCurrency(tx.amount, tx.currency, cur);
      if (tx.flowType === "income") existing.income += amt;
      else if (tx.flowType === "expense") existing.expense += amt;
      existing.items.push(tx);
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [filtered, groupMode, state.preferences.primaryCurrency, todayIso]);

  const totals = useMemo(() => {
    const cur = state.preferences.primaryCurrency;
    let inflow = 0;
    let outflow = 0;
    let saved = 0;
    for (const tx of filtered) {
      const amt = convertCurrency(tx.amount, tx.currency, cur);
      if (tx.flowType === "income") inflow += amt;
      else if (tx.flowType === "expense") outflow += amt;
      else saved += amt;
    }
    return {
      inflow,
      outflow,
      saved,
      net: inflow - outflow,
      currency: cur,
    };
  }, [filtered, state.preferences.primaryCurrency]);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    addCategory({
      name: newCatName.trim(),
      flowType: newCatFlow,
      bankName: newCatBank.trim() || undefined,
      details: newCatDetails.trim() || undefined,
    });
    setNewCatName("");
    setNewCatBank("");
    setNewCatDetails("");
  };

  return (
    <div className="space-y-6">
      {/* Unified, Breathable Summary Header */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-ink tracking-tight">
                Money Ledger
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-subtle border border-border text-[11px] font-medium text-ink-muted">
                {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              Calm, chronological log of every rupee in and out
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenEntry("transaction", "income")}
              className="px-4 py-2 rounded-full bg-ink text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Income
            </button>
            <button
              type="button"
              onClick={() => onOpenEntry("transaction", "expense")}
              className="px-4 py-2 rounded-full bg-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => setShowCategories((v) => !v)}
              className={`px-3.5 py-2 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition ${
                showCategories
                  ? "bg-ink text-white border-ink"
                  : "bg-subtle border-border text-ink hover:border-ink/40"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Categories
            </button>
            <button
              type="button"
              onClick={() => exportTransactionsToCsv(filtered)}
              className="w-9 h-9 rounded-full bg-subtle border border-border text-ink flex items-center justify-center hover:border-ink/40 transition"
              title="Export filtered CSV"
              aria-label="Export CSV"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Clean 4-column summary inside one calm card */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5 border-t border-border/70">
          <div>
            <p className="text-xs text-ink-muted">Incomes</p>
            <p className="text-xl font-bold text-accent mt-1">
              +{formatMoney(totals.inflow, totals.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Expenses</p>
            <p className="text-xl font-bold text-ink mt-1">
              -{formatMoney(totals.outflow, totals.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Saved to Vault</p>
            <p className="text-xl font-bold text-ink mt-1">
              {formatMoney(totals.saved, totals.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Net Balance</p>
            <p className="text-xl font-bold text-ink mt-1">
              {formatMoney(totals.net, totals.currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Category & Details Drawer */}
      {showCategories && (
        <div className="bg-surface rounded-bento border border-border shadow-card p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Category Bank &amp; Details Directory
              </h3>
              <p className="text-xs text-ink-muted">
                Click any category to add its bank name, linked vault, monthly limit,
                or custom details
              </p>
            </div>
            <form
              onSubmit={handleAddCategory}
              className="flex items-center gap-2 flex-wrap"
            >
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name..."
                className="rounded-full bg-subtle border border-border px-3.5 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
              />
              <input
                type="text"
                value={newCatBank}
                onChange={(e) => setNewCatBank(e.target.value)}
                placeholder="Bank / provider (optional)"
                className="rounded-full bg-subtle border border-border px-3.5 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
              />
              <input
                type="text"
                value={newCatDetails}
                onChange={(e) => setNewCatDetails(e.target.value)}
                placeholder="Details (optional)"
                className="rounded-full bg-subtle border border-border px-3.5 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
              />
              <select
                value={newCatFlow}
                onChange={(e) => setNewCatFlow(e.target.value as FlowType)}
                className="rounded-full bg-subtle border border-border px-3 py-1.5 text-xs text-ink focus:outline-none"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="saving">Saving</option>
              </select>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-ink text-white text-xs font-medium"
              >
                Add Category
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.categories.map((cat) => {
              const isExpanded = expandedCatId === cat.id;
              const linkedAcc = state.accounts.find(
                (a) => a.id === cat.defaultAccountId
              );
              return (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-subtle/70 border border-border p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-ink">
                          {cat.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium capitalize ${
                            cat.flowType === "income"
                              ? "bg-accent-pale text-accent"
                              : cat.flowType === "saving"
                              ? "bg-ink text-white"
                              : "bg-surface border border-border text-ink-muted"
                          }`}
                        >
                          {cat.flowType}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-muted mt-1 truncate">
                        {cat.bankName
                          ? `Bank: ${cat.bankName}`
                          : linkedAcc
                          ? `Vault: ${linkedAcc.bankName || linkedAcc.name}`
                          : "No bank or details added yet"}
                        {cat.details ? ` · ${cat.details}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCatId(isExpanded ? null : cat.id)
                        }
                        className={`px-2.5 py-1 rounded-full text-[10px] font-medium border transition ${
                          isExpanded
                            ? "bg-ink text-white border-ink"
                            : "bg-surface border-border text-ink hover:border-accent"
                        }`}
                      >
                        {isExpanded ? "Done" : "+ Details"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat.id)}
                        className="w-7 h-7 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-accent transition"
                        aria-label={`Delete category ${cat.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 border-t border-border/70 space-y-2">
                      <input
                        type="text"
                        value={cat.bankName ?? ""}
                        onChange={(e) =>
                          updateCategory(cat.id, {
                            bankName: e.target.value || undefined,
                          })
                        }
                        placeholder="Bank / Provider name (e.g. HDFC Bank, SBI)"
                        className="w-full rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={cat.defaultAccountId ?? ""}
                          onChange={(e) =>
                            updateCategory(cat.id, {
                              defaultAccountId: e.target.value || undefined,
                            })
                          }
                          aria-label={`Linked vault for ${cat.name}`}
                          className="rounded-xl bg-surface border border-border px-2.5 py-1.5 text-[11px] text-ink focus:outline-none"
                        >
                          <option value="">Linked Vault (optional)</option>
                          {state.accounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.bankName
                                ? `${acc.bankName} · ${acc.name}`
                                : acc.name}
                            </option>
                          ))}
                        </select>

                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={cat.monthlyBudget ?? ""}
                          onChange={(e) =>
                            updateCategory(cat.id, {
                              monthlyBudget: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            })
                          }
                          placeholder="Monthly limit ₹"
                          className="rounded-xl bg-surface border border-border px-2.5 py-1.5 text-[11px] text-ink focus:outline-none focus:border-accent"
                        />
                      </div>

                      <input
                        type="text"
                        value={cat.details ?? ""}
                        onChange={(e) =>
                          updateCategory(cat.id, {
                            details: e.target.value || undefined,
                          })
                        }
                        placeholder="Details / Account ref / Notes..."
                        className="w-full rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Calm Single-Strip Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-1">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search entries, categories, or notes..."
            className="w-full rounded-full bg-surface border border-border shadow-card pl-10 pr-4 py-2.5 text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Flow Pills */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-full border border-border shadow-card">
            {(["all", "income", "expense", "saving"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFlowFilter(f)}
                className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                  flowFilter === f
                    ? "bg-ink text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Period Select */}
          <div className="relative">
            <select
              value={timeframeFilter}
              onChange={(e) => {
                setTimeframeFilter(e.target.value as TimeframeFilter);
                setMonthFilter("all");
              }}
              aria-label="Filter by period"
              className="appearance-none rounded-full bg-surface border border-border shadow-card pl-3.5 pr-8 py-2 text-xs font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="all">All Dates</option>
              <option value="daily">Today</option>
              <option value="weekly">This Week</option>
              <option value="monthly">This Month</option>
              <option value="yearly">This Year</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Specific Month Select (Nov, Dec, Oct...) */}
          <div className="relative">
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                if (e.target.value !== "all") setTimeframeFilter("all");
              }}
              aria-label="Filter by specific month"
              className="appearance-none rounded-full bg-surface border border-border shadow-card pl-3.5 pr-8 py-2 text-xs font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="all">All Months</option>
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKey(mk, true)}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Group Select */}
          <div className="relative">
            <select
              value={groupMode}
              onChange={(e) => setGroupMode(e.target.value as GroupMode)}
              aria-label="Group transactions by period"
              className="appearance-none rounded-full bg-surface border border-border shadow-card pl-3.5 pr-8 py-2 text-xs font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="daily">Group: Day</option>
              <option value="weekly">Group: Week</option>
              <option value="monthly">Group: Month</option>
              <option value="yearly">Group: Year</option>
              <option value="flat">Flat List</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Category Select */}
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="appearance-none rounded-full bg-surface border border-border shadow-card pl-3.5 pr-8 py-2 text-xs font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="all">All Categories</option>
              {state.categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Airy Timeline Stream */}
      {filtered.length === 0 ? (
        <div className="bg-surface rounded-bento border border-border shadow-card py-16 px-6 text-center space-y-3">
          <p className="text-sm font-semibold text-ink">Your ledger is clear</p>
          <p className="text-xs text-ink-muted max-w-xs mx-auto">
            No transactions match the current filters. Record your next income or
            expense to start your clean timeline.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenEntry("transaction", "income")}
              className="px-4 py-2 rounded-full bg-ink text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Income
            </button>
            <button
              type="button"
              onClick={() => onOpenEntry("transaction", "expense")}
              className="px-4 py-2 rounded-full bg-accent text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Expense
            </button>
          </div>
        </div>
      ) : groupedTransactions ? (
        <div className="space-y-6">
          {groupedTransactions.map((group) => (
            <section key={group.key} className="space-y-2.5">
              {/* Quiet Open Period Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  {group.label}
                </h3>
                <div className="flex items-center gap-3 text-xs">
                  {group.income > 0 && (
                    <span className="text-accent font-semibold">
                      +{formatMoney(group.income, totals.currency)}
                    </span>
                  )}
                  {group.expense > 0 && (
                    <span className="text-ink font-semibold">
                      -{formatMoney(group.expense, totals.currency)}
                    </span>
                  )}
                  <span className="text-ink-muted">
                    Net{" "}
                    <strong className="text-ink">
                      {formatMoney(group.income - group.expense, totals.currency)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Clean Floating White Card for the Group */}
              <div className="bg-surface rounded-bento border border-border shadow-card divide-y divide-border/60 p-1.5">
                {group.items.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    accountName={
                      state.accounts.find((a) => a.id === tx.accountId)?.name
                    }
                    primaryCurrency={state.preferences.primaryCurrency}
                    onEdit={() => onEditEntry({ type: "transaction", item: tx })}
                    onDelete={() => deleteTransaction(tx.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="bg-surface rounded-bento border border-border shadow-card divide-y divide-border/60 p-1.5">
          {filtered.map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              accountName={
                state.accounts.find((a) => a.id === tx.accountId)?.name
              }
              primaryCurrency={state.preferences.primaryCurrency}
              onEdit={() => onEditEntry({ type: "transaction", item: tx })}
              onDelete={() => deleteTransaction(tx.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
