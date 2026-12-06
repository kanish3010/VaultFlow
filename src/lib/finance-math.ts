import type {
  CompoundingFrequency,
  CurrencyCode,
  FinanceState,
  FixedDeposit,
  GoldHolding,
  GoldRateSnapshot,
  PeriodGranularity,
  TimeframeFilter,
  Transaction,
} from "@/types/finance";

/** Returns local calendar date formatted as YYYY-MM-DD. */
export function getLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Approximate conversion rates relative to INR for multi-currency display & normalization. */
export const CURRENCY_TO_INR: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 84.5,
  EUR: 91.2,
  GBP: 107.4,
  AED: 23.0,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "AED ",
};

/** Converts an amount from a source currency into the target display currency. */
export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  if (from === to) return amount;
  const inInr = amount * (CURRENCY_TO_INR[from] ?? 1);
  return inInr / (CURRENCY_TO_INR[to] ?? 1);
}

/** Formats a monetary value using locale conventions (Indian numbering for INR). */
export function formatMoney(
  amount: number,
  currency: CurrencyCode = "INR",
  options: { compact?: boolean; decimals?: number } = {}
): string {
  const { compact = false, decimals } = options;
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const resolvedDecimals =
    decimals !== undefined ? decimals : compact ? 1 : Math.abs(amount) >= 1000 ? 0 : 2;

  if (compact) {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: resolvedDecimals,
    }).format(amount);
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: resolvedDecimals,
    maximumFractionDigits: resolvedDecimals,
  }).format(amount);
}

function daysBetween(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

function periodsPerYear(compounding: CompoundingFrequency): number {
  if (compounding === "monthly") return 12;
  if (compounding === "quarterly") return 4;
  return 1;
}

/**
 * Calculates compound value for a Bank Fixed Deposit at maturity and as of a reference date.
 * Uses standard bank compounding formula: A = P * (1 + r/n)^(n*t).
 */
export function calculateFDValuation(
  fd: FixedDeposit,
  asOfDate: string = new Date().toISOString().slice(0, 10)
): {
  currentValue: number;
  maturityValue: number;
  accruedInterest: number;
  totalInterestAtMaturity: number;
  daysRemaining: number;
  progressPercent: number;
} {
  const n = periodsPerYear(fd.compounding);
  const r = fd.interestRate / 100;
  const totalDays = Math.max(1, daysBetween(fd.startDate, fd.maturityDate));
  const elapsedDays = Math.min(totalDays, daysBetween(fd.startDate, asOfDate));

  const totalYears = totalDays / 365;
  const elapsedYears = elapsedDays / 365;

  const maturityValue = fd.principal * Math.pow(1 + r / n, n * totalYears);
  const currentValue =
    fd.status === "closed"
      ? fd.principal
      : fd.principal * Math.pow(1 + r / n, n * elapsedYears);

  const daysRemaining =
    fd.status === "active" ? Math.max(0, daysBetween(asOfDate, fd.maturityDate)) : 0;

  return {
    currentValue,
    maturityValue,
    accruedInterest: Math.max(0, currentValue - fd.principal),
    totalInterestAtMaturity: Math.max(0, maturityValue - fd.principal),
    daysRemaining,
    progressPercent: Math.min(100, Math.round((elapsedDays / totalDays) * 100)),
  };
}

/** Evaluates a Gold holding against current 24K/22K/18K per-gram market rates. */
export function calculateGoldValuation(
  holding: GoldHolding,
  rate24k: number,
  rate22k: number,
  rate18k: number = Math.round(rate24k * 0.75)
): {
  currentRatePerGram: number;
  currentValue: number;
  unrealizedGain: number;
  gainPercent: number;
  investmentRatio: number;
} {
  const currentRatePerGram =
    holding.purityKarat === 24
      ? rate24k
      : holding.purityKarat === 22
      ? rate22k
      : rate18k;
  const currentValue = holding.grams * currentRatePerGram;
  const unrealizedGain = currentValue - holding.totalCost;
  const gainPercent =
    holding.totalCost > 0 ? (unrealizedGain / holding.totalCost) * 100 : 0;
  const investmentRatio =
    holding.totalCost > 0 ? currentValue / holding.totalCost : 0;

  return {
    currentRatePerGram,
    currentValue,
    unrealizedGain,
    gainPercent,
    investmentRatio,
  };
}

/** Summarizes gold portfolio investment ratio and daily market ups/downs. */
export function computeGoldPortfolioMetrics(
  holdings: GoldHolding[],
  rate24k: number,
  rate22k: number,
  rate18k: number,
  history: GoldRateSnapshot[] = []
) {
  let totalGrams = 0;
  let totalCost = 0;
  let currentValue = 0;
  let grams24k = 0;
  let grams22k = 0;
  let grams18k = 0;

  for (const g of holdings) {
    const val = calculateGoldValuation(g, rate24k, rate22k, rate18k);
    totalGrams += g.grams;
    totalCost += g.totalCost;
    currentValue += val.currentValue;
    if (g.purityKarat === 24) grams24k += g.grams;
    else if (g.purityKarat === 22) grams22k += g.grams;
    else grams18k += g.grams;
  }

  const unrealizedGain = currentValue - totalCost;
  const gainPercent = totalCost > 0 ? (unrealizedGain / totalCost) * 100 : 0;
  const investmentRatio = totalCost > 0 ? currentValue / totalCost : 0;
  const avgBuyPricePerGram = totalGrams > 0 ? totalCost / totalGrams : 0;
  const weightedCurrentRatePerGram =
    totalGrams > 0 ? currentValue / totalGrams : rate24k;

  const sortedHistory = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sortedHistory[sortedHistory.length - 1];
  const previous = sortedHistory[sortedHistory.length - 2];

  const dailyChange24k =
    latest && previous ? latest.rate24k - previous.rate24k : 0;
  const dailyChangePercent =
    latest && previous && previous.rate24k > 0
      ? (dailyChange24k / previous.rate24k) * 100
      : 0;

  return {
    totalGrams,
    grams24k,
    grams22k,
    grams18k,
    totalCost,
    currentValue,
    unrealizedGain,
    gainPercent,
    investmentRatio,
    avgBuyPricePerGram,
    weightedCurrentRatePerGram,
    dailyChange24k,
    dailyChangePercent,
    sortedHistory,
  };
}

/** Returns the Monday (YYYY-MM-DD) of the ISO calendar week containing isoDate. */
export function getWeekStartIso(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMon = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMon);
  return d.toISOString().slice(0, 10);
}

/** Filters transactions by the selected calendar period relative to referenceDate. */
export function filterTransactionsByTimeframe(
  transactions: Transaction[],
  timeframe: TimeframeFilter,
  referenceDate: string = getLocalDateIso()
): Transaction[] {
  if (timeframe === "all") return transactions;
  if (timeframe === "daily") {
    return transactions.filter((tx) => tx.occurredOn === referenceDate);
  }
  if (timeframe === "weekly") {
    const weekStart = getWeekStartIso(referenceDate);
    const endDate = new Date(`${weekStart}T00:00:00Z`);
    endDate.setUTCDate(endDate.getUTCDate() + 6);
    const weekEnd = endDate.toISOString().slice(0, 10);
    return transactions.filter(
      (tx) => tx.occurredOn >= weekStart && tx.occurredOn <= weekEnd
    );
  }
  if (timeframe === "monthly") {
    const monthPrefix = referenceDate.slice(0, 7);
    return transactions.filter((tx) => tx.occurredOn.slice(0, 7) === monthPrefix);
  }
  const yearPrefix = referenceDate.slice(0, 4);
  return transactions.filter((tx) => tx.occurredOn.slice(0, 4) === yearPrefix);
}

export interface PeriodSummaryItem {
  period: PeriodGranularity;
  label: string;
  income: number;
  expense: number;
  saving: number;
  net: number;
  count: number;
}

/** Computes simultaneous income/expense/net summaries for Today, This Week, This Month, and This Year. */
export function computeAllPeriodSummaries(
  state: FinanceState,
  accountFilter: string = "all",
  referenceDate: string = getLocalDateIso()
): PeriodSummaryItem[] {
  const targetCurrency = state.preferences.primaryCurrency;
  const scoped =
    accountFilter === "all"
      ? state.transactions
      : state.transactions.filter((tx) => tx.accountId === accountFilter);

  const periods: { period: PeriodGranularity; label: string }[] = [
    { period: "daily", label: "Today" },
    { period: "weekly", label: "This Week" },
    { period: "monthly", label: "This Month" },
    { period: "yearly", label: "This Year" },
  ];

  return periods.map(({ period, label }) => {
    const txs = filterTransactionsByTimeframe(scoped, period, referenceDate);
    let income = 0;
    let expense = 0;
    let saving = 0;
    for (const tx of txs) {
      const amt = convertCurrency(tx.amount, tx.currency, targetCurrency);
      if (tx.flowType === "income") income += amt;
      else if (tx.flowType === "expense") expense += amt;
      else saving += amt;
    }
    return {
      period,
      label,
      income,
      expense,
      saving,
      net: income - expense,
      count: txs.length,
    };
  });
}

export interface PeriodBucket {
  key: string;
  label: string;
  income: number;
  expense: number;
  saving: number;
  net: number;
  count: number;
}

const SHORT_MONTHS = [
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

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Formats YYYY-MM into human-readable month label such as "November 2026". */
export function formatMonthKey(monthKey: string, short: boolean = false): string {
  const [y, m] = monthKey.split("-");
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  const name = short ? SHORT_MONTHS[idx] : FULL_MONTHS[idx];
  return `${name ?? m} ${y}`;
}

/** Returns selectable YYYY-MM keys (all 12 months of active years, newest first). */
export function getAvailableMonthKeys(
  transactions: Transaction[],
  referenceDate: string = getLocalDateIso()
): string[] {
  const currentYear = Number(referenceDate.slice(0, 4));
  const years = new Set<number>([currentYear, currentYear - 1]);
  for (const tx of transactions) {
    const yr = Number(tx.occurredOn.slice(0, 4));
    if (!Number.isNaN(yr)) years.add(yr);
  }

  const keys: string[] = [];
  for (const yr of Array.from(years).sort((a, b) => b - a)) {
    for (let m = 12; m >= 1; m--) {
      keys.push(`${yr}-${String(m).padStart(2, "0")}`);
    }
  }
  return keys;
}

/** Computes individual income, expense, saving, category breakdown, and entries for one month (YYYY-MM). */
export function computeSpecificMonthMetrics(
  state: FinanceState,
  monthKey: string,
  accountFilter: string = "all"
) {
  const targetCurrency = state.preferences.primaryCurrency;
  const scoped =
    accountFilter === "all"
      ? state.transactions
      : state.transactions.filter((tx) => tx.accountId === accountFilter);

  const monthTxs = scoped
    .filter((tx) => tx.occurredOn.slice(0, 7) === monthKey)
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));

  let income = 0;
  let expense = 0;
  let saving = 0;
  const expenseMap = new Map<string, number>();
  const incomeMap = new Map<string, number>();

  for (const tx of monthTxs) {
    const amt = convertCurrency(tx.amount, tx.currency, targetCurrency);
    if (tx.flowType === "income") {
      income += amt;
      incomeMap.set(tx.categoryName, (incomeMap.get(tx.categoryName) ?? 0) + amt);
    } else if (tx.flowType === "expense") {
      expense += amt;
      expenseMap.set(tx.categoryName, (expenseMap.get(tx.categoryName) ?? 0) + amt);
    } else {
      saving += amt;
    }
  }

  const net = income - expense;
  const savingsRate =
    income > 0
      ? Math.max(0, Math.min(100, Math.round(((income - expense) / income) * 100)))
      : 0;

  return {
    monthKey,
    label: formatMonthKey(monthKey, false),
    shortLabel: formatMonthKey(monthKey, true),
    targetCurrency,
    income,
    expense,
    saving,
    net,
    savingsRate,
    count: monthTxs.length,
    topExpenseCategories: Array.from(expenseMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
    topIncomeCategories: Array.from(incomeMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
    transactions: monthTxs,
  };
}

/** Builds chronological Income vs Expense buckets for daily, weekly, monthly, or yearly tracking. */
export function computePeriodSeries(
  state: FinanceState,
  granularity: PeriodGranularity,
  accountFilter: string = "all",
  referenceDate: string = getLocalDateIso()
): PeriodBucket[] {
  const targetCurrency = state.preferences.primaryCurrency;
  const scoped =
    accountFilter === "all"
      ? state.transactions
      : state.transactions.filter((tx) => tx.accountId === accountFilter);

  const bucketKeys: { key: string; label: string }[] = [];
  const refMs = new Date(`${referenceDate}T00:00:00Z`).getTime();

  if (granularity === "daily") {
    for (let i = 13; i >= 0; i--) {
      const d = new Date(refMs - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const day = d.getUTCDate();
      const mon = SHORT_MONTHS[d.getUTCMonth()];
      bucketKeys.push({ key: iso, label: `${day} ${mon}` });
    }
  } else if (granularity === "weekly") {
    const thisWeekStartMs = new Date(
      `${getWeekStartIso(referenceDate)}T00:00:00Z`
    ).getTime();
    for (let i = 7; i >= 0; i--) {
      const d = new Date(thisWeekStartMs - i * 7 * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const day = d.getUTCDate();
      const mon = SHORT_MONTHS[d.getUTCMonth()];
      bucketKeys.push({ key: iso, label: `${day} ${mon}` });
    }
  } else if (granularity === "monthly") {
    const refYear = Number(referenceDate.slice(0, 4));
    const refMonth = Number(referenceDate.slice(5, 7)) - 1;
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(refYear, refMonth - i, 1));
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, "0");
      bucketKeys.push({
        key: `${y}-${m}`,
        label: `${SHORT_MONTHS[d.getUTCMonth()]} '${String(y).slice(2)}`,
      });
    }
  } else {
    const currentYear = Number(referenceDate.slice(0, 4));
    const years = new Set<number>([currentYear - 2, currentYear - 1, currentYear]);
    for (const tx of scoped) {
      const yr = Number(tx.occurredOn.slice(0, 4));
      if (!Number.isNaN(yr)) years.add(yr);
    }
    for (const yr of Array.from(years).sort((a, b) => a - b)) {
      bucketKeys.push({ key: String(yr), label: String(yr) });
    }
  }

  const map = new Map<string, PeriodBucket>();
  for (const b of bucketKeys) {
    map.set(b.key, {
      key: b.key,
      label: b.label,
      income: 0,
      expense: 0,
      saving: 0,
      net: 0,
      count: 0,
    });
  }

  for (const tx of scoped) {
    let key = "";
    if (granularity === "daily") key = tx.occurredOn;
    else if (granularity === "weekly") key = getWeekStartIso(tx.occurredOn);
    else if (granularity === "monthly") key = tx.occurredOn.slice(0, 7);
    else key = tx.occurredOn.slice(0, 4);

    const bucket = map.get(key);
    if (!bucket) continue;
    const amt = convertCurrency(tx.amount, tx.currency, targetCurrency);
    if (tx.flowType === "income") bucket.income += amt;
    else if (tx.flowType === "expense") bucket.expense += amt;
    else bucket.saving += amt;
    bucket.net = bucket.income - bucket.expense;
    bucket.count += 1;
  }

  return bucketKeys.map((b) => map.get(b.key)!);
}

/** Computes aggregate money flow, liquid cash, asset values, savings rate, and category totals. */
export function computeDashboardMetrics(
  state: FinanceState,
  timeframe: TimeframeFilter,
  accountFilter: string = "all",
  referenceDate: string = getLocalDateIso()
) {
  const targetCurrency = state.preferences.primaryCurrency;

  const filteredByAccount =
    accountFilter === "all"
      ? state.transactions
      : state.transactions.filter((tx) => tx.accountId === accountFilter);

  const periodTxs = filterTransactionsByTimeframe(
    filteredByAccount,
    timeframe,
    referenceDate
  );

  let totalIncome = 0;
  let totalExpense = 0;
  let totalSavedInPeriod = 0;

  const expenseByCategory = new Map<string, number>();
  const incomeByCategory = new Map<string, number>();

  for (const tx of periodTxs) {
    const converted = convertCurrency(tx.amount, tx.currency, targetCurrency);
    if (tx.flowType === "income") {
      totalIncome += converted;
      incomeByCategory.set(
        tx.categoryName,
        (incomeByCategory.get(tx.categoryName) ?? 0) + converted
      );
    } else if (tx.flowType === "expense") {
      totalExpense += converted;
      expenseByCategory.set(
        tx.categoryName,
        (expenseByCategory.get(tx.categoryName) ?? 0) + converted
      );
    } else if (tx.flowType === "saving") {
      totalSavedInPeriod += converted;
    }
  }

  // Account liquid balance = opening balance + all incomes - all expenses - all saving outflows
  const relevantAccounts =
    accountFilter === "all"
      ? state.accounts
      : state.accounts.filter((a) => a.id === accountFilter);

  let liquidBalance = relevantAccounts.reduce(
    (sum, acc) => sum + convertCurrency(acc.openingBalance, acc.currency, targetCurrency),
    0
  );

  for (const tx of filteredByAccount) {
    const converted = convertCurrency(tx.amount, tx.currency, targetCurrency);
    if (tx.flowType === "income") liquidBalance += converted;
    else liquidBalance -= converted;
  }

  // Bank FDs total
  let fdCurrentValue = 0;
  let fdPrincipalTotal = 0;
  let fdMaturityValue = 0;
  let activeFdCount = 0;
  let nextMaturityDays: number | null = null;

  for (const fd of state.fixedDeposits) {
    if (fd.status === "closed") continue;
    const val = calculateFDValuation(fd, referenceDate);
    fdCurrentValue += convertCurrency(val.currentValue, fd.currency, targetCurrency);
    fdPrincipalTotal += convertCurrency(fd.principal, fd.currency, targetCurrency);
    fdMaturityValue += convertCurrency(val.maturityValue, fd.currency, targetCurrency);
    if (fd.status === "active") {
      activeFdCount += 1;
      if (nextMaturityDays === null || val.daysRemaining < nextMaturityDays) {
        nextMaturityDays = val.daysRemaining;
      }
    }
  }

  // Gold Holdings total
  let goldCurrentValue = 0;
  let goldTotalCost = 0;
  let goldTotalGrams = 0;

  for (const g of state.goldHoldings) {
    const val = calculateGoldValuation(
      g,
      state.preferences.goldRate24kPerGram,
      state.preferences.goldRate22kPerGram,
      state.preferences.goldRate18kPerGram
    );
    goldCurrentValue += convertCurrency(val.currentValue, "INR", targetCurrency);
    goldTotalCost += convertCurrency(g.totalCost, "INR", targetCurrency);
    goldTotalGrams += g.grams;
  }

  const goldInvestmentRatio =
    goldTotalCost > 0 ? goldCurrentValue / goldTotalCost : 0;

  const netCashFlow = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpense) / totalIncome) * 100)))
      : 0;

  const netWorth = Math.max(0, liquidBalance) + fdCurrentValue + goldCurrentValue;
  const totalCostBasis = Math.max(0, liquidBalance) + fdPrincipalTotal + goldTotalCost;
  const portfolioGainPercent =
    totalCostBasis > 0 ? ((netWorth - totalCostBasis) / totalCostBasis) * 100 : 0;

  const topExpenseCategories = Array.from(expenseByCategory.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Activity streak (unique days with logged transactions in the last 28 days)
  const loggedDays = new Set<string>();
  const refMs = new Date(`${referenceDate}T00:00:00Z`).getTime();
  for (const tx of state.transactions) {
    const diff = (refMs - new Date(`${tx.occurredOn}T00:00:00Z`).getTime()) / 86400000;
    if (diff >= 0 && diff < 28) {
      loggedDays.add(tx.occurredOn);
    }
  }

  // Last 10 daily cash-flow bars for sparkline/activity pulse
  const dailyBars: { date: string; net: number; inflow: number; outflow: number }[] = [];
  for (let i = 9; i >= 0; i--) {
    const d = new Date(refMs - i * 86400000).toISOString().slice(0, 10);
    let inflow = 0;
    let outflow = 0;
    for (const tx of filteredByAccount) {
      if (tx.occurredOn === d) {
        const amt = convertCurrency(tx.amount, tx.currency, targetCurrency);
        if (tx.flowType === "income") inflow += amt;
        else outflow += amt;
      }
    }
    dailyBars.push({ date: d, net: inflow - outflow, inflow, outflow });
  }

  // Year-over-Year inflow comparison (current year vs previous year)
  const currentYear = Number(referenceDate.slice(0, 4));
  const prevYear = currentYear - 1;
  let currentYearInflow = 0;
  let prevYearInflow = 0;
  for (const tx of filteredByAccount) {
    if (tx.flowType !== "income") continue;
    const yr = Number(tx.occurredOn.slice(0, 4));
    const amt = convertCurrency(tx.amount, tx.currency, targetCurrency);
    if (yr === currentYear) currentYearInflow += amt;
    if (yr === prevYear) prevYearInflow += amt;
  }

  return {
    targetCurrency,
    totalIncome,
    totalExpense,
    totalSavedInPeriod,
    netCashFlow,
    savingsRate,
    liquidBalance,
    fdCurrentValue,
    fdPrincipalTotal,
    fdMaturityValue,
    activeFdCount,
    nextMaturityDays,
    goldCurrentValue,
    goldTotalCost,
    goldTotalGrams,
    goldInvestmentRatio,
    netWorth,
    portfolioGainPercent,
    topExpenseCategories,
    activeDaysCount: loggedDays.size,
    dailyBars,
    currentYear,
    prevYear,
    currentYearInflow,
    prevYearInflow,
  };
}
