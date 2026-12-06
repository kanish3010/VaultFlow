"use client";

import React, { useMemo, useState } from "react";
import {
  Landmark,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  calculateFDValuation,
  calculateGoldValuation,
  computeGoldPortfolioMetrics,
  formatMoney,
  getLocalDateIso,
} from "@/lib/finance-math";
import { GoldPulseChart } from "@/components/BentoCharts";
import type { EditEntryTarget, EntryMode } from "@/components/QuickEntryModal";
import type { FDStatus, FlowType, GoldRateSourceMode } from "@/types/finance";

interface SavingsAssetsViewProps {
  onOpenEntry: (mode?: EntryMode, flowType?: FlowType) => void;
  onEditEntry: (target: EditEntryTarget) => void;
}

const GOLD_FORM_LABEL: Record<string, string> = {
  "24k_coin": "24K Coin / Bar",
  "22k_jewellery": "22K Jewellery",
  "18k_jewellery": "18K Jewellery",
  digital_gold: "Digital Gold",
  sgb: "Sovereign Gold Bond",
};

export function SavingsAssetsView({
  onOpenEntry,
  onEditEntry,
}: SavingsAssetsViewProps) {
  const {
    state,
    goldFetching,
    goldFetchError,
    refreshLiveGoldRates,
    recordGoldSnapshot,
    updatePreferences,
    updateFixedDepositStatus,
    deleteFixedDeposit,
    deleteGoldHolding,
  } = useFinance();

  const cur = state.preferences.primaryCurrency;
  const sourceMode: GoldRateSourceMode =
    state.preferences.goldRateSourceMode ?? "tn_market";
  const dutyPercent = state.preferences.goldDutyPremiumPercent ?? 9;
  const pavan22k = state.preferences.goldRate22kPerGram * 8;

  const fdTotals = state.fixedDeposits.reduce(
    (acc, fd) => {
      if (fd.status === "closed") return acc;
      const val = calculateFDValuation(fd);
      return {
        principal: acc.principal + fd.principal,
        current: acc.current + val.currentValue,
        maturity: acc.maturity + val.maturityValue,
      };
    },
    { principal: 0, current: 0, maturity: 0 }
  );

  const goldPortfolio = useMemo(
    () =>
      computeGoldPortfolioMetrics(
        state.goldHoldings,
        state.preferences.goldRate24kPerGram,
        state.preferences.goldRate22kPerGram,
        state.preferences.goldRate18kPerGram,
        state.goldRateHistory
      ),
    [
      state.goldHoldings,
      state.preferences.goldRate24kPerGram,
      state.preferences.goldRate22kPerGram,
      state.preferences.goldRate18kPerGram,
      state.goldRateHistory,
    ]
  );

  const handleManualRateChange = (
    karat: 24 | 22 | 18,
    rawValue: string
  ) => {
    const num = Number(rawValue) || 0;
    const next24 =
      karat === 24 ? num : state.preferences.goldRate24kPerGram;
    const next22 =
      karat === 22 ? num : state.preferences.goldRate22kPerGram;
    const next18 =
      karat === 18 ? num : state.preferences.goldRate18kPerGram;

    updatePreferences({
      goldRate24kPerGram: next24,
      goldRate22kPerGram: next22,
      goldRate18kPerGram: next18,
    });
    if (num > 0) {
      recordGoldSnapshot({
        date: getLocalDateIso(),
        rate24k: next24,
        rate22k: next22,
        rate18k: next18,
        source: "manual",
      });
    }
  };

  const [selectedPulseKarat, setSelectedPulseKarat] = useState<24 | 22 | 18>(24);
  const [selectedSnapDate, setSelectedSnapDate] = useState<string | null>(null);

  const karatKey = (karat: 24 | 22 | 18) =>
    karat === 24 ? "rate24k" : karat === 22 ? "rate22k" : "rate18k";

  const pulseSnapshots = goldPortfolio.sortedHistory;
  const recentSnapshots = useMemo(
    () => pulseSnapshots.slice(-4).reverse(),
    [pulseSnapshots]
  );

  const activeSnapshot =
    pulseSnapshots.find((h) => h.date === selectedSnapDate) ??
    pulseSnapshots[pulseSnapshots.length - 1] ??
    null;

  const pulsePoints = useMemo(() => {
    const key = karatKey(selectedPulseKarat);
    if (pulseSnapshots.length === 0) {
      const fallbackRate =
        selectedPulseKarat === 24
          ? state.preferences.goldRate24kPerGram
          : selectedPulseKarat === 22
          ? state.preferences.goldRate22kPerGram
          : state.preferences.goldRate18kPerGram;
      return [{ date: getLocalDateIso(), value: fallbackRate }];
    }
    return pulseSnapshots.map((h) => ({ date: h.date, value: h[key] }));
  }, [
    pulseSnapshots,
    selectedPulseKarat,
    state.preferences.goldRate24kPerGram,
    state.preferences.goldRate22kPerGram,
    state.preferences.goldRate18kPerGram,
  ]);

  const pulseStats = useMemo(() => {
    const values = pulsePoints.map((p) => p.value);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const latest = values[values.length - 1] ?? 0;
    const prev = values.length >= 2 ? values[values.length - 2] : latest;
    const delta = latest - prev;
    const deltaPct = prev > 0 ? (delta / prev) * 100 : 0;
    return { low, high, latest, delta, deltaPct };
  }, [pulsePoints]);

  const purityAllocations = useMemo(() => {
    const total = goldPortfolio.totalGrams;
    return [
      {
        karat: 24 as const,
        label: "24K Pure",
        grams: goldPortfolio.grams24k,
        rate: state.preferences.goldRate24kPerGram,
      },
      {
        karat: 22 as const,
        label: "22K 916",
        grams: goldPortfolio.grams22k,
        rate: state.preferences.goldRate22kPerGram,
      },
      {
        karat: 18 as const,
        label: "18K 750",
        grams: goldPortfolio.grams18k,
        rate: state.preferences.goldRate18kPerGram,
      },
    ].map((item) => ({
      ...item,
      valuation: item.grams * item.rate,
      sharePct: total > 0 ? Math.round((item.grams / total) * 100) : 0,
    }));
  }, [
    goldPortfolio.grams24k,
    goldPortfolio.grams22k,
    goldPortfolio.grams18k,
    goldPortfolio.totalGrams,
    state.preferences.goldRate24kPerGram,
    state.preferences.goldRate22kPerGram,
    state.preferences.goldRate18kPerGram,
  ]);

  const buySpreadPerGram =
    goldPortfolio.totalGrams > 0
      ? goldPortfolio.weightedCurrentRatePerGram - goldPortfolio.avgBuyPricePerGram
      : 0;
  const maxComparisonBar = Math.max(
    1,
    goldPortfolio.avgBuyPricePerGram,
    goldPortfolio.weightedCurrentRatePerGram
  );

  return (
    <div className="space-y-5">
      {/* Row 1: FD Summary + Gold Investment Ratio + Live 24K/22K/18K Gold Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-subtle border border-border flex items-center justify-center">
                <Landmark className="w-4 h-4 text-ink" />
              </span>
              <span className="text-sm font-semibold text-ink">
                Bank Fixed Deposits
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenEntry("fd")}
              className="px-3 py-1.5 rounded-full bg-ink text-white text-xs font-medium flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              New FD
            </button>
          </div>

          <div className="mt-4">
            <p className="text-xs text-ink-muted">Accrued Current Value</p>
            <p className="text-2xl font-bold text-ink mt-0.5">
              {formatMoney(fdTotals.current, cur)}
            </p>
            <div className="flex items-center justify-between text-xs text-ink-muted mt-2 pt-2 border-t border-border/70">
              <span>Principal: {formatMoney(fdTotals.principal, cur)}</span>
              <span className="text-accent font-semibold">
                Maturity: {formatMoney(fdTotals.maturity, cur)}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-accent-pale flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-accent" />
              </span>
              <span className="text-sm font-semibold text-ink">
                Gold Savings Vault
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenEntry("gold")}
              className="px-3 py-1.5 rounded-full bg-accent text-white text-xs font-medium flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Buy Gold
            </button>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs text-ink-muted">
                Weight: {goldPortfolio.totalGrams.toFixed(2)} g
              </p>
              <span className="px-2.5 py-0.5 rounded-full bg-ink text-white text-[11px] font-semibold">
                Ratio{" "}
                {goldPortfolio.investmentRatio > 0
                  ? `${goldPortfolio.investmentRatio.toFixed(2)}×`
                  : "—"}
              </span>
            </div>
            <p className="text-2xl font-bold text-ink mt-0.5">
              {formatMoney(goldPortfolio.currentValue, "INR")}
            </p>
            <div className="flex items-center justify-between text-xs text-ink-muted mt-2 pt-2 border-t border-border/70">
              <span>Invested: {formatMoney(goldPortfolio.totalCost, "INR")}</span>
              <span className="text-accent font-semibold">
                {goldPortfolio.unrealizedGain >= 0 ? "+" : ""}
                {formatMoney(goldPortfolio.unrealizedGain, "INR")} (
                {goldPortfolio.gainPercent.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Live 24K / 22K / 18K Tamil Nadu Gold Market Rate Card */}
        <div className="lg:col-span-4 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Tamil Nadu Gold Rates (₹/g)
              </h3>
              <p className="text-[11px] text-ink-muted">
                {state.preferences.goldMarketLabel ?? "Tamil Nadu (Chennai +9%)"}
              </p>
            </div>
            <button
              type="button"
              disabled={goldFetching}
              onClick={() => refreshLiveGoldRates()}
              className="px-3 py-1.5 rounded-full bg-ink text-white text-[11px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3 h-3 ${goldFetching ? "animate-spin" : ""}`}
              />
              {goldFetching ? "Syncing" : "Live Sync"}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3">
            <div>
              <label className="block text-[10px] font-medium text-ink-muted mb-1">
                24K (999)
              </label>
              <input
                type="number"
                value={state.preferences.goldRate24kPerGram}
                onChange={(e) => handleManualRateChange(24, e.target.value)}
                className="w-full rounded-2xl bg-subtle border border-border px-2.5 py-2 text-xs font-bold text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium text-ink-muted mb-1">
                22K (916)
              </label>
              <input
                type="number"
                value={state.preferences.goldRate22kPerGram}
                onChange={(e) => handleManualRateChange(22, e.target.value)}
                className="w-full rounded-2xl bg-subtle border border-border px-2.5 py-2 text-xs font-bold text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium text-ink-muted mb-1">
                18K (750)
              </label>
              <input
                type="number"
                value={state.preferences.goldRate18kPerGram}
                onChange={(e) => handleManualRateChange(18, e.target.value)}
                className="w-full rounded-2xl bg-subtle border border-border px-2.5 py-2 text-xs font-bold text-ink focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] mt-2 px-1">
            <span className="text-ink-muted">1 Sovereign / Pavan (8g 22K)</span>
            <span className="font-bold text-accent">
              {formatMoney(pavan22k, "INR")}
            </span>
          </div>

          <div className="space-y-2 mt-2.5 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-subtle p-0.5 rounded-full border border-border">
                <button
                  type="button"
                  onClick={() =>
                    refreshLiveGoldRates({
                      mode: "tn_market",
                      dutyPremiumPercent: dutyPercent || 9,
                    })
                  }
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                    sourceMode === "tn_market"
                      ? "bg-accent text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  TN Market
                </button>
                <button
                  type="button"
                  onClick={() =>
                    refreshLiveGoldRates({ mode: "spot", dutyPremiumPercent: 0 })
                  }
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                    sourceMode === "spot"
                      ? "bg-ink text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Spot
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ goldRateSourceMode: "custom_api" })}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                    sourceMode === "custom_api"
                      ? "bg-ink text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  TN API
                </button>
              </div>

              {sourceMode === "tn_market" && (
                <div className="flex items-center gap-1 text-[10px] text-ink-muted">
                  <span>Duty+GST %</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="25"
                    value={dutyPercent}
                    onChange={(e) => {
                      const next = Number(e.target.value) || 0;
                      updatePreferences({ goldDutyPremiumPercent: next });
                    }}
                    className="w-12 rounded-full bg-subtle border border-border px-2 py-0.5 text-[10px] font-semibold text-ink text-center focus:outline-none focus:border-accent"
                  />
                </div>
              )}
            </div>

            {sourceMode === "custom_api" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <input
                  type="url"
                  value={state.preferences.goldCustomApiUrl ?? ""}
                  onChange={(e) =>
                    updatePreferences({ goldCustomApiUrl: e.target.value })
                  }
                  placeholder="TN Edge Function URL (optional)"
                  className="rounded-xl bg-subtle border border-border px-2.5 py-1.5 text-[11px] text-ink focus:outline-none focus:border-accent"
                />
                <input
                  type="password"
                  value={state.preferences.goldApiKey ?? ""}
                  onChange={(e) =>
                    updatePreferences({ goldApiKey: e.target.value })
                  }
                  placeholder="GoldAPI.io / Bearer key"
                  className="rounded-xl bg-subtle border border-border px-2.5 py-1.5 text-[11px] text-ink focus:outline-none focus:border-accent"
                />
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-ink-muted">
              <span>
                {state.preferences.goldSpotUsdPerOz && state.preferences.usdToInrRate
                  ? `XAU $${state.preferences.goldSpotUsdPerOz.toFixed(0)}/oz · ₹${state.preferences.usdToInrRate.toFixed(2)}/$`
                  : "Deploy supabase/functions/tn-gold-rate for custom feed"}
              </span>
              <span className={goldFetchError ? "text-accent font-medium" : ""}>
                {goldFetchError
                  ? goldFetchError
                  : state.preferences.goldLastFetchedAt
                  ? `Synced ${new Date(
                      state.preferences.goldLastFetchedAt
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : "Not synced"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Gold Position vs Spot & Market Rate Pulse (Modern Bento Cards) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Cost Basis vs Live Market + Purity Allocation */}
        <div className="lg:col-span-5 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Cost Basis vs Live Spot
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Weighted buy rate against today&apos;s market valuation
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                goldPortfolio.totalGrams > 0
                  ? "bg-accent-pale text-accent"
                  : "bg-subtle border border-border text-ink-muted"
              }`}
            >
              {goldPortfolio.totalGrams > 0
                ? `${goldPortfolio.investmentRatio.toFixed(2)}× Edge`
                : "Spot Ready"}
            </span>
          </div>

          {/* Dark Obsidian Spread Showcase */}
          <div className="rounded-2xl bg-ink text-white p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-ink-faint">
                  Your Avg Buy / g
                </p>
                <p className="text-lg font-bold tracking-tight mt-0.5">
                  {goldPortfolio.totalGrams > 0
                    ? formatMoney(goldPortfolio.avgBuyPricePerGram, "INR")
                    : "No holdings"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-ink-faint">
                  Live Spot / g
                </p>
                <p className="text-lg font-bold tracking-tight text-accent-soft mt-0.5">
                  {formatMoney(goldPortfolio.weightedCurrentRatePerGram, "INR")}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  style={{
                    width: `${
                      goldPortfolio.totalGrams > 0
                        ? Math.max(
                            8,
                            Math.round(
                              (goldPortfolio.avgBuyPricePerGram /
                                maxComparisonBar) *
                                100
                            )
                          )
                        : 0
                    }%`,
                  }}
                  className="h-full rounded-full bg-white/80 transition-all duration-500"
                />
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  style={{
                    width: `${Math.max(
                      12,
                      Math.round(
                        (goldPortfolio.weightedCurrentRatePerGram /
                          maxComparisonBar) *
                          100
                      )
                    )}%`,
                  }}
                  className="h-full rounded-full bg-accent transition-all duration-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[11px]">
              {goldPortfolio.totalGrams > 0 ? (
                <>
                  <span className="text-ink-faint">
                    Spread across {goldPortfolio.totalGrams.toFixed(2)}g
                  </span>
                  <span
                    className={`font-semibold ${
                      buySpreadPerGram >= 0 ? "text-accent-soft" : "text-white"
                    }`}
                  >
                    {buySpreadPerGram >= 0 ? "+" : ""}
                    {formatMoney(Math.round(buySpreadPerGram), "INR")}/g
                  </span>
                </>
              ) : (
                <>
                  <span className="text-ink-faint">
                    Log a purchase to track gain/g
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenEntry("gold")}
                    className="px-2.5 py-1 rounded-full bg-accent text-white text-[10px] font-semibold hover:opacity-95 transition inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    Buy Gold
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Karat Allocation Trio */}
          <div className="grid grid-cols-3 gap-2.5">
            {purityAllocations.map((tier) => (
              <div
                key={tier.karat}
                className="rounded-2xl bg-subtle/80 border border-border p-3 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-ink">
                    {tier.karat}K
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-surface border border-border text-[9px] font-semibold text-ink-muted">
                    {goldPortfolio.totalGrams > 0
                      ? `${tier.sharePct}%`
                      : tier.label.split(" ")[1]}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-ink tracking-tight">
                    {tier.grams.toFixed(2)}g
                  </p>
                  <p className="text-[10px] text-ink-muted truncate mt-0.5">
                    {tier.grams > 0
                      ? formatMoney(tier.valuation, "INR", { compact: true })
                      : `₹${tier.rate.toLocaleString("en-IN")}/g`}
                  </p>
                </div>
                <div className="h-1 w-full rounded-full bg-border overflow-hidden">
                  <div
                    style={{
                      width: `${
                        goldPortfolio.totalGrams > 0
                          ? Math.max(tier.grams > 0 ? 12 : 0, tier.sharePct)
                          : 0
                      }%`,
                    }}
                    className="h-full rounded-full bg-accent transition-all duration-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Interactive Market Rate Pulse & Snapshot History */}
        <div className="lg:col-span-7 bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Market Rate Pulse
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Recorded live &amp; manual TN / Spot price snapshots
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="flex items-center gap-0.5 bg-subtle p-0.5 rounded-full border border-border"
                role="tablist"
                aria-label="Select karat trend"
              >
                {([24, 22, 18] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={selectedPulseKarat === k}
                    onClick={() => setSelectedPulseKarat(k)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                      selectedPulseKarat === k
                        ? "bg-ink text-white shadow-sm"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {k}K
                  </button>
                ))}
              </div>

              <div
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  pulseStats.delta >= 0
                    ? "bg-accent-pale text-accent"
                    : "bg-subtle border border-border text-ink"
                }`}
              >
                {pulseStats.delta >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {pulseStats.delta >= 0 ? "+" : ""}
                  {Math.round(pulseStats.delta)} ₹/g ({pulseStats.deltaPct.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Spotlight Bar + High/Low Range */}
          {activeSnapshot && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-subtle/80 border border-border">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                <div className="text-xs">
                  <span className="font-semibold text-ink">
                    {activeSnapshot.date}
                  </span>
                  <span className="text-ink-muted ml-2">
                    {selectedPulseKarat}K:{" "}
                    <strong className="text-ink">
                      ₹
                      {activeSnapshot[karatKey(selectedPulseKarat)].toLocaleString(
                        "en-IN"
                      )}
                      /g
                    </strong>
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                <span>
                  Pavan: ₹{(activeSnapshot.rate22k * 8).toLocaleString("en-IN")}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10px] font-medium capitalize text-ink-muted">
                  {activeSnapshot.source.replace("_", " ")}
                </span>
              </div>
            </div>
          )}

          {/* Smooth Interactive Area Chart */}
          <div className="px-1">
            <GoldPulseChart
              points={pulsePoints}
              activeDate={activeSnapshot?.date ?? null}
              onSelectDate={(d) => setSelectedSnapDate(d)}
            />
            <div className="flex items-center justify-between text-[10px] text-ink-muted pt-1 px-1">
              <span>Low ₹{pulseStats.low.toLocaleString("en-IN")}/g</span>
              <span>
                {pulseSnapshots.length} snapshot
                {pulseSnapshots.length === 1 ? "" : "s"} recorded
              </span>
              <span>High ₹{pulseStats.high.toLocaleString("en-IN")}/g</span>
            </div>
          </div>

          {/* Selectable Recent Snapshots Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {recentSnapshots.map((snap) => {
              const isSelected = activeSnapshot?.date === snap.date;
              const rate = snap[karatKey(selectedPulseKarat)];
              return (
                <button
                  key={snap.date}
                  type="button"
                  onClick={() => setSelectedSnapDate(snap.date)}
                  onMouseEnter={() => setSelectedSnapDate(snap.date)}
                  className={`rounded-2xl border px-3 py-2 text-left transition ${
                    isSelected
                      ? "bg-accent-pale/55 border-accent"
                      : "bg-subtle/60 border-border hover:border-ink-faint"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] text-ink-muted">
                      {snap.date}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? "bg-accent" : "bg-border"
                      }`}
                    />
                  </div>
                  <p className="text-xs font-bold text-ink mt-0.5">
                    ₹{rate.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-ink-muted truncate mt-0.5">
                    {selectedPulseKarat === 24
                      ? `22K ₹${snap.rate22k.toLocaleString("en-IN")}`
                      : `24K ₹${snap.rate24k.toLocaleString("en-IN")}`}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bank Fixed Deposits Ledger */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Bank Fixed Deposit History
            </h3>
            <p className="text-xs text-ink-muted">
              Automatic compound interest projection &amp; maturity countdown
            </p>
          </div>
        </div>

        {state.fixedDeposits.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            No Fixed Deposits recorded yet. Click &quot;New FD&quot; above to add one.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {state.fixedDeposits.map((fd) => {
              const val = calculateFDValuation(fd);
              return (
                <div
                  key={fd.id}
                  className="rounded-2xl bg-subtle/70 border border-border p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-ink">{fd.bankName}</p>
                        {fd.fdNumber && (
                          <span className="text-[11px] text-ink-muted">
                            {fd.fdNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {fd.interestRate}% p.a. ({fd.compounding}) · {fd.startDate} →{" "}
                        {fd.maturityDate}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={fd.status}
                        onChange={(e) =>
                          updateFixedDepositStatus(
                            fd.id,
                            e.target.value as FDStatus
                          )
                        }
                        aria-label={`Status for ${fd.bankName}`}
                        className="rounded-full bg-surface border border-border px-2.5 py-1 text-[11px] font-medium text-ink capitalize"
                      >
                        <option value="active">Active</option>
                        <option value="matured">Matured</option>
                        <option value="closed">Closed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onEditEntry({ type: "fd", item: fd })}
                        className="w-7 h-7 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition"
                        aria-label={`Edit FD ${fd.bankName}`}
                        title="Edit Fixed Deposit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFixedDeposit(fd.id)}
                        className="w-7 h-7 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-accent transition"
                        aria-label={`Delete FD ${fd.bankName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-ink-muted">
                        Term progress ({val.progressPercent}%)
                      </span>
                      <span className="font-medium text-ink">
                        {fd.status === "active"
                          ? `${val.daysRemaining} days left`
                          : fd.status}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-border overflow-hidden">
                      <div
                        style={{ width: `${val.progressPercent}%` }}
                        className="h-full bg-accent rounded-full transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70 text-xs">
                    <div>
                      <p className="text-[10px] text-ink-muted">Principal</p>
                      <p className="font-semibold text-ink">
                        {formatMoney(fd.principal, fd.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-ink-muted">Current Value</p>
                      <p className="font-semibold text-ink">
                        {formatMoney(val.currentValue, fd.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-ink-muted">Maturity Value</p>
                      <p className="font-bold text-accent">
                        {formatMoney(val.maturityValue, fd.currency)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Gold Purchase History */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-ink">
            Gold Purchase History
          </h3>
          <p className="text-xs text-ink-muted">
            24K, 22K, 18K coins, jewellery, Digital Gold, and Sovereign Gold Bonds
          </p>
        </div>

        {state.goldHoldings.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            No gold purchases recorded yet. Click &quot;Buy Gold&quot; above to log one.
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {state.goldHoldings.map((g) => {
              const val = calculateGoldValuation(
                g,
                state.preferences.goldRate24kPerGram,
                state.preferences.goldRate22kPerGram,
                state.preferences.goldRate18kPerGram
              );
              return (
                <div
                  key={g.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-ink">{g.label}</p>
                      <span className="px-2.5 py-0.5 rounded-full bg-accent-pale text-accent text-[10px] font-semibold">
                        {g.purityKarat}K · {GOLD_FORM_LABEL[g.form] ?? g.form}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-subtle border border-border text-[10px] font-semibold text-ink">
                        {val.investmentRatio.toFixed(2)}× ratio
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {g.grams}g · Buy{" "}
                      {formatMoney(g.purchasePricePerGram, "INR")}/g vs Live{" "}
                      {formatMoney(val.currentRatePerGram, "INR")}/g ·{" "}
                      {g.purchasedOn}
                      {g.seller ? ` · ${g.seller}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-ink">
                        {formatMoney(val.currentValue, "INR")}
                      </p>
                      <p className="text-[11px] text-accent font-medium">
                        {val.unrealizedGain >= 0 ? "+" : ""}
                        {formatMoney(val.unrealizedGain, "INR")} (
                        {val.gainPercent.toFixed(1)}%)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditEntry({ type: "gold", item: g })}
                      className="w-8 h-8 rounded-full hover:bg-subtle flex items-center justify-center text-ink-muted hover:text-ink transition"
                      aria-label={`Edit ${g.label}`}
                      title="Edit Gold Purchase"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoldHolding(g.id)}
                      className="w-8 h-8 rounded-full hover:bg-subtle flex items-center justify-center text-ink-muted hover:text-accent transition"
                      aria-label={`Delete ${g.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
