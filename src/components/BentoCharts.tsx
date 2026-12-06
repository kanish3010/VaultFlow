"use client";

import React from "react";
import type { CurrencyCode } from "@/types/finance";
import { formatMoney } from "@/lib/finance-math";

/** Dark circular ring gauge matching the reference "36% Growth rate" widget. */
export function DarkSavingsGauge({
  percentage,
  label = "Savings rate",
}: {
  percentage: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="bg-ink text-white rounded-full w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center relative shrink-0 shadow-soft">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="#2A2A2A"
          strokeWidth="8"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="#DD5B3E"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-xl sm:text-2xl font-semibold tracking-tight leading-none">
          {clamped}%
        </span>
        <span className="text-[11px] text-ink-faint mt-1 leading-tight">{label}</span>
      </div>
    </div>
  );
}

/** Nested concentric coral-tinted circles matching the reference "Annual profits" card. */
export function ConcentricWealthCircles({
  items,
  currency,
}: {
  items: { label: string; amount: number }[];
  currency: CurrencyCode;
}) {
  const nonZero = items.filter((i) => i.amount > 0);
  if (nonZero.length === 0) {
    return (
      <div className="relative flex items-center justify-center w-full py-2 min-h-[244px]">
        <div className="w-[200px] h-[200px] rounded-full border-2 border-dashed border-border flex flex-col items-center justify-center text-center px-6">
          <span className="text-xs font-semibold text-ink">No data yet</span>
          <span className="text-[11px] text-ink-muted mt-1">
            Add income, expenses, FD, or gold to see layers
          </span>
        </div>
      </div>
    );
  }

  const sorted = [...nonZero].sort((a, b) => b.amount - a.amount).slice(0, 4);
  const diameters = [228, 176, 128, 82];
  const fills = ["#FBECE8", "#F4BFB2", "#E98A74", "#DD5B3E"];
  const textColors = ["text-ink", "text-ink", "text-ink", "text-white"];

  return (
    <div className="relative flex items-center justify-center w-full py-2 min-h-[244px]">
      <div className="relative w-[228px] h-[228px] flex items-end justify-center">
        {sorted.map((item, idx) => {
          const size = diameters[idx] ?? 80;
          const bg = fills[idx] ?? "#DD5B3E";
          const txt = textColors[idx] ?? "text-white";
          const isInnermost = idx === sorted.length - 1;
          return (
            <div
              key={item.label}
              style={{
                width: `${size}px`,
                height: `${size}px`,
                backgroundColor: bg,
              }}
              className={`absolute bottom-0 rounded-full flex flex-col items-center ${
                isInnermost ? "justify-center" : "justify-start pt-3"
              } transition-all duration-300`}
              title={`${item.label}: ${formatMoney(item.amount, currency)}`}
            >
              <span className={`text-xs font-semibold leading-tight ${txt}`}>
                {formatMoney(item.amount, currency, { compact: true })}
              </span>
              <span
                className={`text-[10px] leading-tight truncate max-w-[85%] ${
                  idx === 3 ? "text-white/85" : "text-ink-muted"
                }`}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Smooth coral sparkline matching the reference "Main Stocks" chart. */
export function SparklineWave({ values }: { values: number[] }) {
  const pts = values.length >= 2 ? values : [10, 14, 12, 18, 16, 22];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(1, max - min);
  const width = 260;
  const height = 64;
  const padY = 8;

  const coords = pts.map((v, idx) => {
    const x = (idx / (pts.length - 1)) * width;
    const y = height - padY - ((v - min) / span) * (height - padY * 2);
    return { x, y };
  });

  const d = coords
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      const prev = coords[i - 1];
      const cx = ((prev.x + pt.x) / 2).toFixed(1);
      return `Q ${cx} ${prev.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-16 overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke="#DD5B3E"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Vertical alternating coral & neutral bars matching the Activity Manager pulse card. */
export function ActivityBarsPulse({
  bars,
}: {
  bars: { date: string; inflow: number; outflow: number }[];
}) {
  const maxVal = Math.max(
    1,
    ...bars.map((b) => Math.max(b.inflow, b.outflow))
  );

  return (
    <div className="flex items-end justify-between gap-1.5 h-20 pt-2">
      {bars.map((b) => {
        const total = b.inflow + b.outflow;
        const heightPct = total === 0 ? 18 : Math.max(20, Math.round((total / (maxVal * 1.4)) * 100));
        const isNetPositive = b.inflow >= b.outflow && b.inflow > 0;
        return (
          <div
            key={b.date}
            className="flex-1 flex flex-col items-center justify-end h-full group"
            title={`${b.date}: In ${Math.round(b.inflow)} / Out ${Math.round(b.outflow)}`}
          >
            <div
              style={{ height: `${Math.min(100, heightPct)}%` }}
              className={`w-1.5 rounded-full transition-all duration-300 ${
                isNetPositive
                  ? "bg-accent"
                  : total > 0
                  ? "bg-ink"
                  : "bg-border"
              }`}
            />
          </div>
        );
      })}
    </div>
  );
}

/** 20-dot activity streak grid matching the reference "13 Days" card. */
export function StreakDotMatrix({ activeDays }: { activeDays: number }) {
  const totalDots = 20;
  const filled = Math.min(totalDots, Math.max(0, activeDays));

  return (
    <div className="grid grid-cols-10 gap-1.5 pt-2">
      {Array.from({ length: totalDots }).map((_, idx) => (
        <span
          key={idx}
          className={`w-2 h-2 rounded-full transition-colors ${
            idx < filled ? "bg-accent" : "bg-border"
          }`}
        />
      ))}
    </div>
  );
}

/** Minimalist Year-over-Year pill comparison card matching the reference "2022 / 2023" card. */
export function YearlyComparisonCard({
  prevYear,
  currentYear,
  prevValue,
  currentValue,
  currency,
}: {
  prevYear: number;
  currentYear: number;
  prevValue: number;
  currentValue: number;
  currency: CurrencyCode;
}) {
  return (
    <div className="relative h-28 w-full flex flex-col justify-between py-1">
      {/* Subtle grid background */}
      <div className="absolute inset-0 grid grid-cols-4 grid-rows-3 pointer-events-none">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="border-r border-b border-border/60 last:border-r-0" />
        ))}
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 mt-2">
        <div
          className="px-2.5 py-1 rounded-full bg-subtle border border-border text-[11px] font-medium text-ink"
          title={`${prevYear}: ${formatMoney(prevValue, currency)}`}
        >
          {prevYear}
        </div>
        <div
          className="px-3 py-1 rounded-full bg-accent text-white text-[11px] font-semibold shadow-soft"
          title={`${currentYear}: ${formatMoney(currentValue, currency)}`}
        >
          {currentYear}
        </div>
      </div>

      <div className="relative z-10 flex items-end justify-between text-[10px] text-ink-muted pt-3">
        <span>{formatMoney(prevValue, currency, { compact: true })}</span>
        <span className="font-semibold text-ink">
          {formatMoney(currentValue, currency, { compact: true })}
        </span>
      </div>
    </div>
  );
}
