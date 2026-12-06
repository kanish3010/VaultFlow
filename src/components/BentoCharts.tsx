"use client";

import React, { useId } from "react";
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

export interface GoldPulsePoint {
  date: string;
  value: number;
}

/** Interactive area spline chart for gold rate snapshots with selectable nodes. */
export function GoldPulseChart({
  points,
  activeDate,
  onSelectDate,
}: {
  points: GoldPulsePoint[];
  activeDate?: string | null;
  onSelectDate?: (date: string) => void;
}) {
  const gradId = useId();
  const safePts =
    points.length >= 2
      ? points
      : points.length === 1
      ? [
          { date: `${points[0].date}-prev`, value: points[0].value },
          points[0],
        ]
      : [
          { date: "baseline-1", value: 1 },
          { date: "baseline-2", value: 1 },
        ];

  const values = safePts.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const width = 360;
  const height = 112;
  const padX = 12;
  const padY = 16;

  const coords = safePts.map((pt, idx) => {
    const x =
      padX + (idx / Math.max(1, safePts.length - 1)) * (width - padX * 2);
    const ratio = span === 0 ? 0.5 : (pt.value - min) / span;
    const y = height - padY - ratio * (height - padY * 2);
    return { ...pt, x, y, isSynthetic: pt.date.endsWith("-prev") || pt.date.startsWith("baseline-") };
  });

  const linePath = coords
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      const prev = coords[i - 1];
      const cx = ((prev.x + pt.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    })
    .join(" ");

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height - 4} L ${first.x.toFixed(1)} ${height - 4} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-28 overflow-visible select-none"
      role="img"
      aria-label="Gold market rate history chart"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DD5B3E" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#DD5B3E" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {[padY, height / 2, height - padY].map((yPos, idx) => (
        <line
          key={idx}
          x1={padX}
          y1={yPos}
          x2={width - padX}
          y2={yPos}
          stroke="#EAEAE7"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      ))}

      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="#DD5B3E"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {coords
        .filter((pt) => !pt.isSynthetic)
        .map((pt, idx, arr) => {
          const isSelected = activeDate
            ? pt.date === activeDate
            : idx === arr.length - 1;
          return (
            <g
              key={pt.date}
              className="cursor-pointer"
              onClick={() => onSelectDate?.(pt.date)}
              onMouseEnter={() => onSelectDate?.(pt.date)}
            >
              {isSelected && (
                <line
                  x1={pt.x}
                  y1={padY - 4}
                  x2={pt.x}
                  y2={height - 6}
                  stroke="#F4BFB2"
                  strokeWidth="1.5"
                  strokeDasharray="2 3"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 10 : 7}
                fill="transparent"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 5 : 3.5}
                fill={isSelected ? "#141414" : "#DD5B3E"}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          );
        })}
    </svg>
  );
}
