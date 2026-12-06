"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Check,
  Cloud,
  Landmark,
  LayoutGrid,
  Menu,
  Plus,
  Search,
  TrendingUp,
  User,
  UserPlus,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  computeAllPeriodSummaries,
  formatMoney,
  getLocalDateIso,
} from "@/lib/finance-math";
import type { AppView, FlowType } from "@/types/finance";
import { DashboardView } from "@/components/DashboardView";
import { VaultFlowLogo } from "@/components/VaultFlowLogo";
import { TransactionsView } from "@/components/TransactionsView";
import { SavingsAssetsView } from "@/components/SavingsAssetsView";
import { AnalyticsView } from "@/components/AnalyticsView";
import { CloudSyncView } from "@/components/CloudSyncView";
import {
  QuickEntryModal,
  type EditEntryTarget,
  type EntryMode,
} from "@/components/QuickEntryModal";

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Overview", icon: LayoutGrid },
  { id: "transactions", label: "Ledger", icon: ArrowLeftRight },
  { id: "savings", label: "FD & Gold", icon: Landmark },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "cloud", label: "Cloud", icon: Cloud },
];

export function AppShell() {
  const {
    state,
    hydrated,
    user,
    profiles,
    activeProfile,
    hasCloudConfig,
    switchUserProfile,
    signInWithGoogle,
  } = useFinance();
  const [activeView, setActiveView] = useState<AppView>("dashboard");
  const [globalSearch, setGlobalSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<EntryMode>("transaction");
  const [modalFlow, setModalFlow] = useState<FlowType>("expense");
  const [editTarget, setEditTarget] = useState<EditEntryTarget | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const openEntry = (mode: EntryMode = "transaction", flow: FlowType = "expense") => {
    setEditTarget(null);
    setModalMode(mode);
    setModalFlow(flow);
    setModalOpen(true);
  };

  const openEdit = (target: EditEntryTarget) => {
    setEditTarget(target);
    setModalOpen(true);
  };

  const today = new Date();
  const dayNum = today.getDate();
  const weekday = today.toLocaleDateString("en-US", { weekday: "short" });
  const monthName = today.toLocaleDateString("en-US", { month: "long" });
  const todayIso = getLocalDateIso(today);

  const monthSummary = useMemo(() => {
    const periods = computeAllPeriodSummaries(state, "all", todayIso);
    return (
      periods.find((p) => p.period === "monthly") ?? {
        income: 0,
        expense: 0,
        saving: 0,
        net: 0,
        count: 0,
      }
    );
  }, [state, todayIso]);

  return (
    <div className="min-h-screen bg-canvas text-ink pb-24 lg:pb-8">
      <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-4 sm:pt-6">
        {/* Top Navigation Header (mirrors reference header) */}
        <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="w-10 h-10 rounded-full bg-surface border border-border shadow-card flex items-center justify-center text-ink hover:border-accent transition"
              aria-label="Toggle navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveView("dashboard")}
              className="flex items-center gap-2.5 text-left group"
            >
              <VaultFlowLogo className="w-10 h-10 shrink-0 shadow-soft rounded-full transition-transform group-hover:scale-105" />
              <div>
                <p className="text-sm font-bold text-ink leading-tight">
                  Vault<span className="text-accent">Flow</span>
                </p>
                <p className="text-xs text-ink-muted leading-tight">
                  {NAV_ITEMS.find((n) => n.id === activeView)?.label ?? "Dashboard"}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => openEntry("transaction", "expense")}
              className="w-10 h-10 rounded-full bg-surface border border-border shadow-card flex items-center justify-center text-ink hover:border-accent hover:text-accent transition"
              aria-label="Quick add transaction"
              title="Quick add"
            >
              <Plus className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="flex items-center gap-2.5 bg-surface rounded-full border border-border shadow-card p-1.5 sm:pl-1.5 sm:pr-4 sm:py-1.5 hover:border-accent transition"
                aria-label="Switch or add user account"
              >
                {activeProfile.avatarUrl ? (
                  <img
                    src={activeProfile.avatarUrl}
                    alt={activeProfile.displayName}
                    className="w-7 h-7 rounded-full object-cover border border-border"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-accent-pale text-accent flex items-center justify-center font-semibold text-xs">
                    {activeProfile.displayName ? (
                      activeProfile.displayName.charAt(0).toUpperCase()
                    ) : (
                      <User className="w-3.5 h-3.5" />
                    )}
                  </div>
                )}
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-semibold text-ink leading-tight">
                    {state.preferences.displayName || activeProfile.displayName}
                  </p>
                  <p className="text-[10px] text-ink-muted leading-tight truncate max-w-[140px]">
                    {activeProfile.email ||
                      (user ? "Cloud Synced" : state.preferences.subtitle)}
                  </p>
                </div>
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-surface rounded-bento border border-border shadow-soft p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between px-1 pb-1.5 border-b border-border/70">
                    <span className="text-[11px] font-semibold text-ink">
                      Connected Accounts ({profiles.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setActiveView("cloud");
                      }}
                      className="text-[10px] font-medium text-accent hover:underline"
                    >
                      Manage all
                    </button>
                  </div>

                  <div className="space-y-1 max-h-52 overflow-y-auto">
                    {profiles.map((prof) => {
                      const isCurrent = prof.id === activeProfile.id;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => {
                            switchUserProfile(prof.id);
                            setAccountMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-2xl text-left transition ${
                            isCurrent
                              ? "bg-subtle border border-border"
                              : "hover:bg-subtle/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {prof.avatarUrl ? (
                              <img
                                src={prof.avatarUrl}
                                alt={prof.displayName}
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-accent-pale text-accent flex items-center justify-center text-xs font-bold shrink-0">
                                {prof.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink truncate">
                                {prof.displayName}
                              </p>
                              <p className="text-[10px] text-ink-muted truncate">
                                {prof.email || `${prof.provider} vault`}
                              </p>
                            </div>
                          </div>
                          {isCurrent && (
                            <Check className="w-3.5 h-3.5 text-accent shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1.5 border-t border-border/70 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        if (hasCloudConfig) {
                          signInWithGoogle().catch(() => setActiveView("cloud"));
                        } else {
                          setActiveView("cloud");
                        }
                      }}
                      className="w-full py-2 px-3 rounded-full bg-ink text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                    >
                      <span className="w-4 h-4 rounded-full bg-white text-ink text-[10px] font-bold flex items-center justify-center">
                        G
                      </span>
                      Add Google Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setActiveView("cloud");
                      }}
                      className="w-full py-1.5 px-3 rounded-full bg-subtle border border-border text-ink text-[11px] font-medium inline-flex items-center justify-center gap-1.5 hover:border-ink/40 transition"
                    >
                      <UserPlus className="w-3 h-3" />
                      Add / Switch User Vault
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="Toggle search"
                className="w-10 h-10 rounded-full bg-surface border border-border shadow-card flex items-center justify-center text-ink sm:hidden hover:border-accent transition"
              >
                <Search className="w-4 h-4" />
              </button>
              <div className="hidden sm:flex items-center bg-surface rounded-full border border-border shadow-card pl-3.5 pr-4 py-2 w-56 lg:w-64">
                <Search className="w-3.5 h-3.5 text-ink-muted mr-2 shrink-0" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Start searching here..."
                  className="bg-transparent text-xs text-ink placeholder:text-ink-faint focus:outline-none w-full"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Expandable mobile search bar */}
        {mobileSearchOpen && (
          <div className="sm:hidden mb-4 flex items-center bg-surface rounded-full border border-border shadow-card px-4 py-2.5">
            <Search className="w-4 h-4 text-ink-muted mr-2.5 shrink-0" />
            <input
              type="text"
              autoFocus
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search transactions, categories..."
              className="bg-transparent text-xs text-ink placeholder:text-ink-faint focus:outline-none w-full"
            />
          </div>
        )}

        {/* Optional expandable quick-nav pill drawer */}
        {mobileMenuOpen && (
          <div className="mb-5 bg-surface rounded-bento border border-border shadow-card p-3 flex flex-wrap gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-2 transition ${
                    active
                      ? "bg-ink text-white"
                      : "bg-subtle text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Date & Quick Context Pills Strip */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-3 pr-1">
              <div className="w-14 h-14 rounded-full bg-surface border border-border shadow-card flex items-center justify-center text-lg font-bold text-ink">
                {dayNum}
              </div>
              <div>
                <p className="text-xs font-semibold text-ink">{weekday},</p>
                <p className="text-xs text-ink-muted">{monthName}</p>
              </div>
            </div>

            {/* Split Quick-Log Pill (+ Income / - Expense) */}
            <div className="bg-surface rounded-full border border-border shadow-card p-1 inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => openEntry("transaction", "income")}
                className="px-3.5 py-2 rounded-full bg-accent-pale text-accent text-xs font-semibold hover:bg-accent hover:text-white transition inline-flex items-center gap-1.5"
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                Income
              </button>
              <button
                type="button"
                onClick={() => openEntry("transaction", "expense")}
                className="px-3.5 py-2 rounded-full bg-ink text-white text-xs font-semibold hover:opacity-90 transition inline-flex items-center gap-1.5"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                Expense
              </button>
            </div>

            {/* Monthly Outflow & Activity Pill */}
            <button
              type="button"
              onClick={() => setActiveView("analytics")}
              className="px-3.5 py-2.5 rounded-full bg-surface border border-border shadow-card hover:border-accent transition inline-flex items-center gap-2 text-xs tabular-nums"
              title="Open Monthly Monitor & Analytics"
            >
              <span className="text-ink-muted">{monthName.slice(0, 3)} spent</span>
              <span className="font-bold text-ink">
                {formatMoney(monthSummary.expense, state.preferences.primaryCurrency, {
                  compact: true,
                })}
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-subtle border border-border text-[10px] font-medium text-ink-muted">
                {monthSummary.count} tx
              </span>
            </button>

            {/* Live 22K Gold Ticker Pill */}
            <button
              type="button"
              onClick={() => setActiveView("savings")}
              className="px-3.5 py-2.5 rounded-full bg-surface border border-border shadow-card hover:border-accent transition inline-flex items-center gap-2 text-xs tabular-nums"
              title="Open FD & Gold Market Terminal"
            >
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <TrendingUp className="w-3.5 h-3.5 text-accent" />
              <span className="text-ink-muted">22K</span>
              <span className="font-bold text-ink">
                ₹{state.preferences.goldRate22kPerGram.toLocaleString("en-IN")}/g
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 lg:flex-row-reverse">
            <VaultFlowLogo className="w-10 h-10 shrink-0 shadow-soft rounded-full" />
            <div className="lg:text-right">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Track every rupee clearly
              </h1>
              <p className="text-sm sm:text-base text-ink-faint">
                Incomes, expenses, Bank FDs &amp; Gold in one flow
              </p>
            </div>
          </div>
        </section>

        {/* Main Workspace: Slim Left Rail + Active View */}
        <div className="flex gap-4 items-start">
          {/* Desktop Left Icon Rail (mirrors left vertical pill in reference UI) */}
          <aside className="hidden lg:flex flex-col items-center gap-2 w-14 shrink-0 sticky top-6">
            <div className="bg-surface rounded-full border border-border shadow-card p-1.5 flex flex-col items-center gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveView(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                      active
                        ? "bg-ink text-white shadow-soft"
                        : "text-ink-muted hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => openEntry("transaction", "income")}
              title="Quick Add"
              aria-label="Quick Add"
              className="w-11 h-11 rounded-full bg-surface border border-border shadow-card flex items-center justify-center text-ink hover:border-accent hover:text-accent transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </aside>

          {/* Active View Canvas */}
          <main className="flex-1 min-w-0">
            {!hydrated ? (
              <div className="bg-surface rounded-bento border border-border p-10 text-center text-xs text-ink-muted">
                Loading your financial vault...
              </div>
            ) : activeView === "dashboard" ? (
              <DashboardView
                searchQuery={globalSearch}
                onNavigate={setActiveView}
                onOpenEntry={openEntry}
                onEditEntry={openEdit}
              />
            ) : activeView === "transactions" ? (
              <TransactionsView
                globalSearch={globalSearch}
                onOpenEntry={openEntry}
                onEditEntry={openEdit}
              />
            ) : activeView === "savings" ? (
              <SavingsAssetsView onOpenEntry={openEntry} onEditEntry={openEdit} />
            ) : activeView === "analytics" ? (
              <AnalyticsView onEditEntry={openEdit} />
            ) : (
              <CloudSyncView />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 bg-surface/95 backdrop-blur border border-border rounded-full shadow-soft px-2 py-1.5 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center px-3 py-1.5 rounded-full text-[10px] font-medium transition ${
                active ? "bg-ink text-white" : "text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <QuickEntryModal
        open={modalOpen}
        initialMode={modalMode}
        initialFlowType={modalFlow}
        editTarget={editTarget}
        onClose={() => {
          setModalOpen(false);
          setEditTarget(null);
        }}
      />
    </div>
  );
}
