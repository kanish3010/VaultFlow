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
import { CostEdgeArcGauge, GoldPulseChart } from "@/components/BentoCharts";
import {
  NATIVE_GOLD_MARKETS,
  resolveNativeMarketPreset,
} from "@/lib/gold-api";
import type { EditEntryTarget, EntryMode } from "@/components/QuickEntryModal";
import type {
  FDStatus,
  FlowType,
  GoldNativeRegion,
  GoldRateSourceMode,
} from "@/types/finance";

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
  const nativeRegion: GoldNativeRegion =
    state.preferences.goldNativeRegion ?? "auto";
  const resolvedPreset = resolveNativeMarketPreset(nativeRegion, cur);
  const sourceMode: GoldRateSourceMode =
    state.preferences.goldRateSourceMode ?? "native_market";
  const isNativeMode =
    sourceMode === "native_market" || sourceMode === "tn_market";
  const dutyPercent =
    state.preferences.goldDutyPremiumPercent ??
    resolvedPreset.defaultDutyPercent;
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
  const [unitMode, setUnitMode] = useState<"gram" | "pavan">("gram");
  const [whatIfPct, setWhatIfPct] = useState<number>(8);

  const unitMultiplier = unitMode === "pavan" ? 8 : 1;
  const unitSuffix = unitMode === "pavan" ? "/pavan" : "/g";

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
      return [{ date: getLocalDateIso(), value: fallbackRate * unitMultiplier }];
    }
    return pulseSnapshots.map((h) => ({
      date: h.date,
      value: h[key] * unitMultiplier,
    }));
  }, [
    pulseSnapshots,
    selectedPulseKarat,
    unitMultiplier,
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
        grade: "999",
        dotClass: "bg-accent",
        grams: goldPortfolio.grams24k,
        rate: state.preferences.goldRate24kPerGram,
      },
      {
        karat: 22 as const,
        label: "22K Sovereign",
        grade: "916",
        dotClass: "bg-accent-soft",
        grams: goldPortfolio.grams22k,
        rate: state.preferences.goldRate22kPerGram,
      },
      {
        karat: 18 as const,
        label: "18K Fine",
        grade: "750",
        dotClass: "bg-accent-soft",
        grams: goldPortfolio.grams18k,
        rate: state.preferences.goldRate18kPerGram,
      },
    ].map((item) => ({
      ...item,
      valuation: item.grams * item.rate,
      pavans: item.grams / 8,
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
  const simulatorBase =
    goldPortfolio.totalGrams > 0 ? goldPortfolio.currentValue : pavan22k;
  const simulatorProjected = simulatorBase * (1 + whatIfPct / 100);
  const simulatorDelta = simulatorProjected - simulatorBase;
  const activeHeadlineRate = activeSnapshot
    ? activeSnapshot[karatKey(selectedPulseKarat)] * unitMultiplier
    : pulseStats.latest;
  const snapshotGridClass =
    recentSnapshots.length <= 1
      ? "grid-cols-1"
      : recentSnapshots.length === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : recentSnapshots.length === 3
      ? "grid-cols-1 sm:grid-cols-3"
      : "grid-cols-2 sm:grid-cols-4";

  return (
    <div className="space-y-6">
      {/* Row 1: FD Summary + Gold Investment Ratio + Live 24K/22K/18K Gold Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 neu-card rounded-bento p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full neu-knob flex items-center justify-center">
                <Landmark className="w-4 h-4 text-accent" />
              </span>
              <span className="text-sm font-semibold text-ink">
                Bank Fixed Deposits
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenEntry("fd")}
              className="px-3.5 py-1.5 rounded-full neu-primary text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              New FD
            </button>
          </div>

          <div className="mt-4">
            <p className="text-xs text-ink-muted">Accrued Current Value</p>
            <p className="text-2xl font-bold text-ink mt-0.5 tabular-nums">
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

        <div className="lg:col-span-4 neu-card rounded-bento p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full neu-knob flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-accent" />
              </span>
              <span className="text-sm font-semibold text-ink">
                Gold Savings Vault
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenEntry("gold")}
              className="px-3.5 py-1.5 rounded-full neu-primary text-xs font-semibold flex items-center gap-1"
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
              <span className="px-2.5 py-0.5 rounded-full neu-inset text-accent text-[11px] font-semibold">
                Ratio{" "}
                {goldPortfolio.investmentRatio > 0
                  ? `${goldPortfolio.investmentRatio.toFixed(2)}×`
                  : "—"}
              </span>
            </div>
            <p className="text-2xl font-bold text-ink mt-0.5 tabular-nums">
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

        {/* Live 24K / 22K / 18K User-Native Gold Market Rate Card */}
        <div className="lg:col-span-4 neu-card rounded-bento p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Live Gold Rates ({cur}/g)
              </h3>
              <p className="text-[11px] text-ink-muted">
                {state.preferences.goldMarketLabel ?? resolvedPreset.label}
              </p>
            </div>
            <button
              type="button"
              disabled={goldFetching}
              onClick={() => refreshLiveGoldRates()}
              className="px-3 py-1.5 rounded-full neu-primary text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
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
                className="w-full rounded-2xl neu-inset px-2.5 py-2 text-xs font-bold text-ink focus:outline-none"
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
                className="w-full rounded-2xl neu-inset px-2.5 py-2 text-xs font-bold text-ink focus:outline-none"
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
                className="w-full rounded-2xl neu-inset px-2.5 py-2 text-xs font-bold text-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] mt-2 px-1">
            <span className="text-ink-muted">1 Sovereign / Pavan (8g 22K)</span>
            <span className="font-bold text-accent">
              {formatMoney(pavan22k, cur)}
            </span>
          </div>

          <div className="space-y-2 mt-2.5 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 neu-inset p-1 rounded-full">
                <button
                  type="button"
                  onClick={() =>
                    refreshLiveGoldRates({
                      mode: "native_market",
                      region: nativeRegion,
                      currency: cur,
                      dutyPremiumPercent: dutyPercent,
                    })
                  }
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                    isNativeMode
                      ? "neu-primary"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Native
                </button>
                <button
                  type="button"
                  onClick={() =>
                    refreshLiveGoldRates({
                      mode: "spot",
                      currency: cur,
                      dutyPremiumPercent: 0,
                    })
                  }
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition ${
                    sourceMode === "spot"
                      ? "neu-primary"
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
                      ? "neu-primary"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Custom API
                </button>
              </div>

              {isNativeMode && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={nativeRegion}
                    onChange={(e) => {
                      const nextRegion = e.target.value as GoldNativeRegion;
                      const nextPreset = resolveNativeMarketPreset(nextRegion, cur);
                      refreshLiveGoldRates({
                        mode: "native_market",
                        region: nextRegion,
                        currency: cur,
                        dutyPremiumPercent: nextPreset.defaultDutyPercent,
                      });
                    }}
                    aria-label="Select native gold market region"
                    className="rounded-full neu-inset px-2.5 py-1 text-[10px] font-semibold text-ink focus:outline-none cursor-pointer"
                  >
                    <option value="auto">
                      Auto ({resolvedPreset.shortLabel})
                    </option>
                    {NATIVE_GOLD_MARKETS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.shortLabel}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 text-[10px] text-ink-muted">
                    <span>Spread %</span>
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
                      className="w-11 rounded-full neu-inset px-1.5 py-0.5 text-[10px] font-semibold text-ink text-center focus:outline-none"
                    />
                  </div>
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
                  placeholder="Custom Gold API / Edge URL"
                  className="rounded-xl neu-inset px-2.5 py-1.5 text-[11px] text-ink focus:outline-none"
                />
                <input
                  type="password"
                  value={state.preferences.goldApiKey ?? ""}
                  onChange={(e) =>
                    updatePreferences({ goldApiKey: e.target.value })
                  }
                  placeholder="GoldAPI.io / Bearer key"
                  className="rounded-xl neu-inset px-2.5 py-1.5 text-[11px] text-ink focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-ink-muted">
              <span>
                {state.preferences.goldSpotUsdPerOz && state.preferences.usdToInrRate
                  ? `XAU $${state.preferences.goldSpotUsdPerOz.toFixed(0)}/oz · ${cur} ${state.preferences.usdToInrRate.toFixed(2)}/$`
                  : "Auto multi-feed bullion + live FX fallback"}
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

      {/* Row 2: Gold Intelligence Studio (Precision Position + Market Terminal) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Gold Position Gauge, Karat Composition & What-If Simulator */}
        <div className="lg:col-span-5 neu-card rounded-bento p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-semibold text-ink">Gold Position</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Cost edge, purity mix &amp; target simulator
              </p>
            </div>
            <div
              className="flex items-center gap-0.5 neu-inset p-1 rounded-full"
              role="tablist"
              aria-label="Pricing unit"
            >
              <button
                type="button"
                role="tab"
                aria-selected={unitMode === "gram"}
                onClick={() => setUnitMode("gram")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                  unitMode === "gram"
                    ? "neu-primary"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Per g
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={unitMode === "pavan"}
                onClick={() => setUnitMode("pavan")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                  unitMode === "pavan"
                    ? "neu-primary"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                1 Pavan (8g)
              </button>
            </div>
          </div>

          {/* Precision Semi-Circular Gauge + Editorial Cost vs Live Spot */}
          <div className="rounded-2xl bg-subtle/75 border border-border p-4 flex flex-col sm:flex-row items-center gap-4">
            <CostEdgeArcGauge
              ratio={goldPortfolio.investmentRatio}
              hasHoldings={goldPortfolio.totalGrams > 0}
            />

            <div className="flex-1 w-full space-y-3">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border/80">
                <span className="text-[11px] text-ink-muted">Your Avg Buy</span>
                <span className="text-sm font-bold text-ink tabular-nums">
                  {goldPortfolio.totalGrams > 0
                    ? `${formatMoney(
                        Math.round(
                          goldPortfolio.avgBuyPricePerGram * unitMultiplier
                        ),
                        cur
                      )}${unitSuffix}`
                    : "No purchases"}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border/80">
                <span className="text-[11px] text-ink-muted">Live Spot</span>
                <span className="text-sm font-bold text-accent tabular-nums">
                  {formatMoney(
                    Math.round(
                      goldPortfolio.weightedCurrentRatePerGram * unitMultiplier
                    ),
                    cur
                  )}
                  {unitSuffix}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                {goldPortfolio.totalGrams > 0 ? (
                  <>
                    <span className="text-[11px] text-ink-muted">
                      Net Spread ({goldPortfolio.totalGrams.toFixed(1)}g)
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        buySpreadPerGram >= 0
                          ? "bg-accent-pale text-accent"
                          : "bg-surface border border-border text-ink"
                      }`}
                    >
                      {buySpreadPerGram >= 0 ? "+" : ""}
                      {formatMoney(
                        Math.round(buySpreadPerGram * unitMultiplier),
                        cur
                      )}
                      {unitSuffix}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] text-ink-muted">
                      Start tracking gold ROI
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenEntry("gold")}
                      className="px-3 py-1 rounded-full bg-accent text-canvas text-[11px] font-semibold hover:opacity-95 transition inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      Buy Gold
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Continuous Stacked Purity Ribbon + Clean Hairline Karat Ledger */}
          <div className="space-y-2.5">
            <div className="h-2 w-full rounded-full bg-subtle border border-border overflow-hidden flex gap-0.5">
              {goldPortfolio.totalGrams > 0 ? (
                purityAllocations.map((tier) =>
                  tier.sharePct > 0 ? (
                    <div
                      key={`seg-${tier.karat}`}
                      style={{ width: `${Math.max(4, tier.sharePct)}%` }}
                      className={`h-full ${tier.dotClass} transition-all duration-500`}
                      title={`${tier.label}: ${tier.grams.toFixed(2)}g (${tier.sharePct}%)`}
                    />
                  ) : null
                )
              ) : (
                <div className="w-full h-full flex gap-0.5 opacity-60">
                  <div className="flex-1 bg-accent" />
                  <div className="flex-1 bg-accent-soft" />
                  <div className="flex-1 bg-accent-tint" />
                </div>
              )}
            </div>

            <div className="divide-y divide-border/70">
              {purityAllocations.map((tier) => (
                <div
                  key={tier.karat}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${tier.dotClass}`}
                    />
                    <span className="font-semibold text-ink">{tier.label}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-subtle border border-border text-ink-muted">
                      {tier.grade}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-ink-muted text-[11px]">
                      {tier.grams > 0
                        ? `${tier.grams.toFixed(2)}g (${tier.pavans.toFixed(2)}p)`
                        : "0.00g"}
                    </span>
                    <span className="font-bold text-ink min-w-[78px] text-right">
                      {tier.grams > 0
                        ? formatMoney(tier.valuation, "INR", { compact: true })
                        : `${formatMoney(
                            Math.round(tier.rate * unitMultiplier),
                            "INR"
                          )}${unitSuffix}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive What-If Spot Target Simulator */}
          <div className="rounded-2xl bg-subtle/80 border border-border p-4 space-y-3 select-none">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-accent-pale text-accent flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink leading-tight">
                    {goldPortfolio.totalGrams > 0
                      ? "Vault Target Simulator"
                      : "1 Pavan (22K) Forecast"}
                  </p>
                  <p className="text-[10px] text-ink-muted tabular-nums mt-0.5">
                    Base {formatMoney(Math.round(simulatorBase), cur)}
                  </p>
                </div>
              </div>

              <div className="text-right tabular-nums">
                <p className="text-base font-bold text-ink leading-tight">
                  {formatMoney(Math.round(simulatorProjected), cur)}
                </p>
                <span
                  className={`inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    whatIfPct > 0
                      ? "bg-accent-pale text-accent"
                      : "bg-surface border border-border text-ink-muted"
                  }`}
                >
                  {simulatorDelta >= 0 ? "+" : ""}
                  {formatMoney(Math.round(simulatorDelta), cur)} (
                  {whatIfPct >= 0 ? `+${whatIfPct}%` : `${whatIfPct}%`})
                </span>
              </div>
            </div>

            {/* Scenario Preset Pills */}
            <div
              className="grid grid-cols-6 gap-1 neu-inset p-1 rounded-full"
              role="group"
              aria-label="Spot change presets"
            >
              {([-5, 0, 5, 10, 15, 25] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setWhatIfPct(pct)}
                  className={`py-1 rounded-full text-[10px] font-semibold tabular-nums transition ${
                    whatIfPct === pct
                      ? "neu-primary"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {pct > 0 ? `+${pct}%` : `${pct}%`}
                </button>
              ))}
            </div>

            {/* Custom Neumorphic Range Track & Knob */}
            <div className="space-y-1.5 pt-0.5">
              <div className="relative h-6 flex items-center">
                <div className="w-full h-2.5 rounded-full neu-inset overflow-hidden p-0.5">
                  <div
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, ((whatIfPct + 10) / 35) * 100)
                      )}%`,
                    }}
                    className="h-full rounded-full neu-bar transition-all duration-150"
                  />
                </div>
                <div
                  style={{
                    left: `calc(${Math.max(
                      0,
                      Math.min(100, ((whatIfPct + 10) / 35) * 100)
                    )}% - 10px)`,
                  }}
                  className="pointer-events-none absolute w-5 h-5 rounded-full neu-knob flex items-center justify-center transition-all duration-150"
                >
                  <span className="w-2 h-2 rounded-full bg-accent" />
                </div>
                <input
                  type="range"
                  min={-10}
                  max={25}
                  step={1}
                  value={whatIfPct}
                  onChange={(e) => setWhatIfPct(Number(e.target.value))}
                  aria-label="Simulate gold spot change percentage"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-ink-muted tabular-nums">
                <span>-10%</span>
                <span>Spot (0%)</span>
                <span>+10%</span>
                <span>+25%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Market Rate Terminal & Hybrid Capsule Chart */}
        <div className="lg:col-span-7 neu-card rounded-bento p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Market Rate Terminal
                </h3>
                <p className="text-xs text-ink-muted">
                  {state.preferences.goldMarketLabel || resolvedPreset.label}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="flex items-center gap-0.5 neu-inset p-1 rounded-full"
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
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                      selectedPulseKarat === k
                        ? "neu-primary"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {k}K
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  refreshLiveGoldRates({
                    mode: sourceMode,
                    dutyPremiumPercent: dutyPercent,
                  })
                }
                disabled={goldFetching}
                className="px-3 py-1.5 rounded-full neu-pill text-[11px] font-semibold text-ink hover:text-accent transition inline-flex items-center gap-1.5 disabled:opacity-60"
                title="Sync live market snapshot"
              >
                <RefreshCw
                  className={`w-3 h-3 text-accent ${
                    goldFetching ? "animate-spin" : ""
                  }`}
                />
                {goldFetching ? "Syncing" : "Sync"}
              </button>
            </div>
          </div>

          {/* Editorial Hero Price Readout + Selected Snapshot Meta */}
          <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-border/80">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                {selectedPulseKarat}K Gold ·{" "}
                {unitMode === "pavan" ? "1 Pavan (8g)" : "Per Gram"}
              </p>
              <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
                <span className="text-3xl sm:text-[34px] font-bold tracking-tight text-ink tabular-nums leading-none">
                  {formatMoney(activeHeadlineRate, cur)}
                </span>
                <span className="text-xs font-medium text-ink-muted">
                  {unitSuffix}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${
                    pulseStats.delta >= 0
                      ? "bg-accent-pale text-accent"
                      : "bg-subtle border border-border text-ink"
                  }`}
                >
                  {pulseStats.delta >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {pulseStats.delta >= 0 ? "+" : ""}
                  {formatMoney(pulseStats.delta, cur)} (
                  {pulseStats.deltaPct.toFixed(2)}%)
                </span>
              </div>
            </div>

            {activeSnapshot && (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2.5 py-1 rounded-full bg-subtle border border-border font-semibold text-ink">
                  {activeSnapshot.date}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-subtle border border-border text-ink-muted capitalize">
                  {activeSnapshot.source.replace("_", " ")}
                </span>
              </div>
            )}
          </div>

          {/* Hybrid Capsule Column + Area Spline Chart */}
          <div className="rounded-2xl bg-subtle/50 border border-border/80 px-3 pt-3 pb-2">
            <GoldPulseChart
              points={pulsePoints}
              activeDate={activeSnapshot?.date ?? null}
              onSelectDate={(d) => setSelectedSnapDate(d)}
            />
            <div className="flex items-center justify-between text-[10px] text-ink-muted pt-1.5 border-t border-border/70 px-1 tabular-nums">
              <span>
                Low {formatMoney(pulseStats.low, cur)}
                {unitSuffix}
              </span>
              <span>
                Range Δ {formatMoney(pulseStats.high - pulseStats.low, cur)}
              </span>
              <span>
                High {formatMoney(pulseStats.high, cur)}
                {unitSuffix}
              </span>
            </div>
          </div>

          {/* Adaptive Selectable Snapshot Timeline */}
          <div className={`grid ${snapshotGridClass} gap-2.5`}>
            {recentSnapshots.map((snap) => {
              const isSelected = activeSnapshot?.date === snap.date;
              const rate = snap[karatKey(selectedPulseKarat)] * unitMultiplier;
              const secondaryRate =
                (selectedPulseKarat === 24 ? snap.rate22k : snap.rate24k) *
                unitMultiplier;
              return (
                <button
                  key={snap.date}
                  type="button"
                  onClick={() => setSelectedSnapDate(snap.date)}
                  onMouseEnter={() => setSelectedSnapDate(snap.date)}
                  className={`rounded-2xl border px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? "bg-accent-pale/60 border-accent shadow-sm"
                      : "bg-subtle/60 border-border hover:border-ink-faint"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-medium text-ink-muted">
                      {snap.date}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? "bg-accent" : "bg-border"
                      }`}
                    />
                  </div>
                  <p className="text-sm font-bold text-ink mt-1 tabular-nums">
                    {formatMoney(rate, cur)}
                  </p>
                  <p className="text-[10px] text-ink-muted truncate mt-0.5 tabular-nums">
                    {selectedPulseKarat === 24 ? "22K" : "24K"}{" "}
                    {formatMoney(secondaryRate, cur)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bank Fixed Deposits Ledger */}
      <div className="neu-card rounded-bento p-5">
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
                    <div className="w-full h-2.5 rounded-full neu-inset overflow-hidden p-0.5">
                      <div
                        style={{ width: `${val.progressPercent}%` }}
                        className="h-full neu-bar rounded-full transition-all"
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
      <div className="neu-card rounded-bento p-5">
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
