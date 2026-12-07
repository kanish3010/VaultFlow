"use client";

import React, { useId } from "react";
import type { CurrencyCode } from "@/types/finance";
import { formatMoney } from "@/lib/finance-math";

/** Neumorphic circular ring gauge with soft bevels & Google Blue progress arc. */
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
    <div className="neu-card rounded-full w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center relative shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="var(--border-hair)"
          strokeWidth="8"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="var(--glow-warm)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-xl sm:text-2xl font-bold tracking-tight text-ink leading-none tabular-nums">
          {clamped}%
        </span>
        <span className="text-[11px] text-ink-muted mt-1 leading-tight">{label}</span>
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
  const fills = [
    "var(--chart-circle-1)",
    "var(--chart-circle-2)",
    "var(--chart-circle-3)",
    "var(--chart-circle-4)",
  ];
  const textColors = ["text-ink", "text-ink", "text-white", "text-canvas"];

  return (
    <div className="relative flex items-center justify-center w-full py-2 min-h-[244px]">
      <div className="relative w-[228px] h-[228px] flex items-end justify-center">
        {sorted.map((item, idx) => {
          const size = diameters[idx] ?? 80;
          const bg = fills[idx] ?? "var(--chart-circle-4)";
          const txt = textColors[idx] ?? "text-canvas";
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
                  idx === 3
                    ? "text-canvas opacity-80"
                    : idx === 2
                    ? "text-white/85"
                    : "text-ink-muted"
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
        stroke="var(--glow-warm)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Vertical neumorphic capsule bar meters inside recessed soft tracks. */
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
    <div className="flex items-end justify-between gap-2 h-24 pt-2">
      {bars.map((b) => {
        const total = b.inflow + b.outflow;
        const heightPct = total === 0 ? 16 : Math.max(22, Math.round((total / (maxVal * 1.35)) * 100));
        const isNetPositive = b.inflow >= b.outflow && b.inflow > 0;
        return (
          <div
            key={b.date}
            className="flex-1 h-full flex items-end justify-center group"
            title={`${b.date}: In ${Math.round(b.inflow)} / Out ${Math.round(b.outflow)}`}
          >
            <div className="w-2.5 sm:w-3 h-full rounded-full neu-inset p-0.5 flex items-end overflow-hidden">
              <div
                style={{ height: `${Math.min(100, heightPct)}%` }}
                className={`w-full rounded-full transition-all duration-300 ${
                  isNetPositive
                    ? "neu-bar-vert"
                    : total > 0
                    ? "neu-bar-muted-vert"
                    : "bg-accent-tint/50"
                }`}
              />
            </div>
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
          className="px-3 py-1 rounded-full bg-accent text-canvas text-[11px] font-semibold shadow-soft"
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

function formatShortChartDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const m = Number(parts[1]) - 1;
  const d = Number(parts[2]);
  return `${monthNames[m] ?? parts[1]} ${Number.isFinite(d) ? d : parts[2]}`;
}

/** Semi-circular precision gauge comparing Avg Cost vs Live Market Spot. */
export function CostEdgeArcGauge({
  ratio,
  hasHoldings,
}: {
  ratio: number;
  hasHoldings: boolean;
}) {
  const radius = 64;
  const arcLength = Math.PI * radius;
  const normalized = hasHoldings
    ? Math.max(0.15, Math.min(1, (ratio - 0.5) / 1.0))
    : 0.68;
  const dashOffset = arcLength * (1 - normalized);

  return (
    <div className="relative w-[176px] h-[108px] flex items-end justify-center shrink-0 mx-auto sm:mx-0">
      <svg
        viewBox="0 0 176 108"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <path
          d="M 24 92 A 64 64 0 0 1 152 92"
          fill="none"
          stroke="var(--border-hair)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 24 92 A 64 64 0 0 1 152 92"
          fill="none"
          stroke={hasHoldings ? "var(--glow-warm)" : "var(--accent)"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={arcLength}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute bottom-2 inset-x-0 flex flex-col items-center text-center">
        <span className="text-2xl font-bold tracking-tight text-ink tabular-nums leading-none">
          {hasHoldings ? `${ratio.toFixed(2)}×` : "Spot"}
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-ink-muted mt-1">
          {hasHoldings ? "Value Multiple" : "Benchmark"}
        </span>
      </div>
    </div>
  );
}

/** Hybrid capsule-column + area-spline chart for market rate snapshots. */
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
  const width = 420;
  const height = 152;
  const padX = 34;
  const padTop = 18;
  const baseY = 122;
  const plotH = baseY - padTop;

  const coords = safePts.map((pt, idx) => {
    const x =
      padX + (idx / Math.max(1, safePts.length - 1)) * (width - padX * 2);
    const ratio = span === 0 ? 0.55 : (pt.value - min) / span;
    const y = baseY - 14 - ratio * (plotH - 22);
    const isSynthetic =
      pt.date.endsWith("-prev") || pt.date.startsWith("baseline-");
    return { ...pt, x, y, isSynthetic };
  });

  const realCoords = coords.filter((pt) => !pt.isSynthetic);
  const barWidth = Math.min(28, Math.max(10, Math.round(130 / Math.max(2, realCoords.length))));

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
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-40 overflow-visible select-none"
      role="img"
      aria-label="Gold market rate history chart"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--glow-warm)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--glow-warm)" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {[padTop, padTop + plotH * 0.5, baseY].map((yPos, idx) => (
        <line
          key={idx}
          x1={10}
          y1={yPos}
          x2={width - 10}
          y2={yPos}
          stroke="var(--border-hair)"
          strokeWidth="1"
          strokeDasharray={idx === 2 ? undefined : "3 4"}
        />
      ))}

      <path d={areaPath} fill={`url(#${gradId})`} />

      {/* Subtle vertical capsule stems under each recorded snapshot */}
      {realCoords.map((pt, idx) => {
        const isSelected = activeDate
          ? pt.date === activeDate
          : idx === realCoords.length - 1;
        const barHeight = Math.max(10, baseY - pt.y);
        return (
          <rect
            key={`bar-${pt.date}`}
            x={pt.x - barWidth / 2}
            y={pt.y}
            width={barWidth}
            height={barHeight}
            rx={Math.min(8, barWidth / 2)}
            fill={isSelected ? "var(--accent-tint)" : "var(--accent-pale)"}
            opacity={isSelected ? 0.9 : 0.7}
            className="transition-all duration-300 cursor-pointer"
            onClick={() => onSelectDate?.(pt.date)}
            onMouseEnter={() => onSelectDate?.(pt.date)}
          />
        );
      })}

      <path
        d={linePath}
        fill="none"
        stroke="var(--glow-warm)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {realCoords.map((pt, idx) => {
        const isSelected = activeDate
          ? pt.date === activeDate
          : idx === realCoords.length - 1;
        const showLabel =
          realCoords.length <= 6 ||
          idx === 0 ||
          idx === realCoords.length - 1 ||
          isSelected;
        return (
          <g
            key={pt.date}
            className="cursor-pointer"
            onClick={() => onSelectDate?.(pt.date)}
            onMouseEnter={() => onSelectDate?.(pt.date)}
          >
            <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={isSelected ? 5.5 : 4}
              fill={isSelected ? "var(--ink-primary)" : "var(--glow-warm)"}
              stroke="var(--bg-surface)"
              strokeWidth="2.2"
            />
            {showLabel && (
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isSelected ? "600" : "500"}
                fill={isSelected ? "var(--ink-primary)" : "var(--ink-muted)"}
              >
                {formatShortChartDate(pt.date)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export interface PieCategorySlice {
  name: string;
  amount: number;
  pct: number;
  fill: string;
  textColor: string;
}

/** Monochrome Pie Chart with Radial Callout Leader Lines */
export function CategoryBreakdownPie({
  slices,
  selectedCategory,
  onSelectCategory,
}: {
  slices: PieCategorySlice[];
  selectedCategory: string | null;
  onSelectCategory?: (name: string) => void;
}) {
  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  if (slices.length === 0 || total <= 0) return null;

  const width = 440;
  const height = 250;
  const cx = width / 2;
  const cy = height / 2;
  const r = 84;

  let currentAngle = -Math.PI / 2;
  const computed = slices.map((slice) => {
    const fraction = slice.amount / total;
    const sweep = fraction * Math.PI * 2;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    const midAngle = slices.length === 1 ? 0 : (startAngle + endAngle) / 2;
    currentAngle = endAngle;

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = sweep > Math.PI ? 1 : 0;
    const pathD = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(
      2
    )} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;

    const isRight = Math.cos(midAngle) >= 0;
    const edgeX = cx + r * Math.cos(midAngle);
    const edgeY = cy + r * Math.sin(midAngle);
    const outX = cx + (r + 18) * Math.cos(midAngle);
    const outY = cy + (r + 18) * Math.sin(midAngle);

    return {
      ...slice,
      midAngle,
      isRight,
      pathD,
      edgeX,
      edgeY,
      outX,
      outY,
    };
  });

  // Resolve vertical collisions independently on left and right callout columns
  const spreadColumn = (items: typeof computed) => {
    const sorted = [...items].sort((a, b) => a.outY - b.outY);
    const minGap = 34;
    const minY = 28;
    const maxY = height - 24;
    const placed: { name: string; labelY: number }[] = [];

    for (let i = 0; i < sorted.length; i++) {
      let y = Math.max(minY, Math.min(maxY, sorted[i].outY));
      if (i > 0 && y - placed[i - 1].labelY < minGap) {
        y = placed[i - 1].labelY + minGap;
      }
      placed.push({ name: sorted[i].name, labelY: y });
    }
    if (placed.length > 0 && placed[placed.length - 1].labelY > maxY) {
      placed[placed.length - 1].labelY = maxY;
      for (let i = placed.length - 2; i >= 0; i--) {
        if (placed[i + 1].labelY - placed[i].labelY < minGap) {
          placed[i].labelY = Math.max(minY, placed[i + 1].labelY - minGap);
        }
      }
    }
    return new Map(placed.map((p) => [p.name, p.labelY]));
  };

  const visibleCallouts = computed.filter((c) => c.pct >= 2.5).slice(0, 6);
  const rightMap = spreadColumn(visibleCallouts.filter((c) => c.isRight));
  const leftMap = spreadColumn(visibleCallouts.filter((c) => !c.isRight));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[440px] h-auto mx-auto select-none overflow-visible"
      role="img"
      aria-label="Category breakdown pie chart"
    >
      {/* Pie Slices */}
      {computed.length === 1 ? (
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={computed[0].fill}
          stroke="var(--bg-surface)"
          strokeWidth="2"
          className="cursor-pointer transition-opacity"
          onClick={() => onSelectCategory?.(computed[0].name)}
        />
      ) : (
        computed.map((s) => {
          const isSelected = selectedCategory === s.name;
          const dimmed = Boolean(selectedCategory && !isSelected);
          const offset = isSelected ? 5 : 0;
          const dx = offset * Math.cos(s.midAngle);
          const dy = offset * Math.sin(s.midAngle);
          return (
            <path
              key={s.name}
              d={s.pathD}
              fill={s.fill}
              stroke="var(--bg-surface)"
              strokeWidth="2"
              transform={`translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`}
              className="cursor-pointer transition-all duration-200"
              style={{ opacity: dimmed ? 0.45 : 1 }}
              onClick={() => onSelectCategory?.(s.name)}
            >
              <title>{`${s.name}: ${s.pct.toFixed(1)}%`}</title>
            </path>
          );
        })
      )}

      {/* Radial Leader Lines & Category Callout Labels */}
      {visibleCallouts.map((c) => {
        const labelY = c.isRight
          ? rightMap.get(c.name) ?? c.outY
          : leftMap.get(c.name) ?? c.outY;
        const elbowX = c.isRight ? cx + r + 26 : cx - r - 26;
        const textX = c.isRight ? elbowX + 6 : elbowX - 6;
        const isSelected = selectedCategory === c.name;
        return (
          <g
            key={`callout-${c.name}`}
            className="cursor-pointer"
            onClick={() => onSelectCategory?.(c.name)}
            style={{
              opacity: selectedCategory && !isSelected ? 0.45 : 1,
            }}
          >
            <polyline
              points={`${c.edgeX.toFixed(1)},${c.edgeY.toFixed(1)} ${c.outX.toFixed(
                1
              )},${labelY.toFixed(1)} ${elbowX.toFixed(1)},${labelY.toFixed(1)}`}
              fill="none"
              stroke={isSelected ? "var(--ink-primary)" : "var(--ink-muted)"}
              strokeWidth={isSelected ? "1.6" : "1.1"}
            />
            <text
              x={textX}
              y={labelY - 3}
              textAnchor={c.isRight ? "start" : "end"}
              fontSize="11.5"
              fontWeight="600"
              fill="var(--ink-primary)"
            >
              {c.name.length > 14 ? `${c.name.slice(0, 13)}…` : c.name}
            </text>
            <text
              x={textX}
              y={labelY + 11}
              textAnchor={c.isRight ? "start" : "end"}
              fontSize="10.5"
              fontWeight="500"
              fill="var(--ink-muted)"
            >
              {c.pct.toFixed(1)} %
            </text>
          </g>
        );
      })}
    </svg>
  );
}
