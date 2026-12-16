import { describe, expect, it } from "vitest";
import {
  calculateFDValuation,
  calculateGoldValuation,
  computeAllPeriodSummaries,
  computeDashboardMetrics,
  computeGoldPortfolioMetrics,
  computePeriodSeries,
  computeSpecificMonthMetrics,
  convertCurrency,
  filterTransactionsByTimeframe,
  getAvailableMonthKeys,
} from "../finance-math";
import {
  computeKaratRatesFromSpot,
  detectUserNativeMarketId,
  parseCustomGoldPayload,
  resolveNativeMarketPreset,
} from "../gold-api";
import { createEmptyState, createSeedState } from "../seed-data";
import { upsertAuthenticatedProfile } from "../profiles";

describe("finance-math", () => {
  it("converts USD to INR and preserves identical currency", () => {
    expect(convertCurrency(1000, "INR", "INR")).toBe(1000);
    expect(convertCurrency(100, "USD", "INR")).toBe(8450);
  });

  it("calculates quarterly compounded Bank FD maturity and accrued value", () => {
    const result = calculateFDValuation(
      {
        id: "fd-test",
        bankName: "HDFC Bank",
        principal: 100000,
        interestRate: 8,
        compounding: "quarterly",
        startDate: "2026-01-01",
        maturityDate: "2027-01-01",
        currency: "INR",
        status: "active",
      },
      "2026-07-02"
    );

    expect(result.maturityValue).toBeGreaterThan(108200);
    expect(result.maturityValue).toBeLessThan(108300);
    expect(result.currentValue).toBeGreaterThan(104000);
    expect(result.accruedInterest).toBeGreaterThan(4000);
    expect(result.daysRemaining).toBe(183);
  });

  it("evaluates 24K and 22K gold holdings against current rates", () => {
    const val = calculateGoldValuation(
      {
        id: "g-1",
        label: "24K Bar",
        form: "24k_coin",
        purityKarat: 24,
        grams: 10,
        purchasePricePerGram: 7000,
        totalCost: 70000,
        purchasedOn: "2025-01-01",
      },
      7900,
      7200
    );

    expect(val.currentValue).toBe(79000);
    expect(val.unrealizedGain).toBe(9000);
    expect(Math.round(val.gainPercent)).toBe(13);
  });

  it("aggregates dashboard metrics including net worth, savings rate, and categories", () => {
    const seed = createSeedState("2026-11-28");
    const metrics = computeDashboardMetrics(seed, "monthly", "all", "2026-11-28");

    expect(metrics.totalIncome).toBeGreaterThan(128000);
    expect(metrics.totalExpense).toBeGreaterThan(30000);
    expect(metrics.savingsRate).toBeGreaterThan(50);
    expect(metrics.fdCurrentValue).toBeGreaterThan(400000);
    expect(metrics.goldTotalGrams).toBe(30.5);
    expect(metrics.netWorth).toBeGreaterThan(
      metrics.liquidBalance + metrics.fdCurrentValue
    );
    expect(metrics.topExpenseCategories[0]?.name).toBe("Housing & Rent");
  });

  it("returns zeroed metrics for a clean empty pilot state", () => {
    const empty = createEmptyState();
    const metrics = computeDashboardMetrics(empty, "monthly", "all", "2026-11-28");

    expect(metrics.totalIncome).toBe(0);
    expect(metrics.totalExpense).toBe(0);
    expect(metrics.liquidBalance).toBe(0);
    expect(metrics.fdCurrentValue).toBe(0);
    expect(metrics.goldCurrentValue).toBe(0);
    expect(metrics.netWorth).toBe(0);
    expect(metrics.savingsRate).toBe(0);
    expect(metrics.activeDaysCount).toBe(0);
  });

  it("tracks incomes and expenses separately across daily, weekly, monthly, and yearly windows", () => {
    const base = createEmptyState();
    base.transactions = [
      {
        id: "t-day",
        accountId: "acc-bank",
        categoryName: "Food & Dining",
        flowType: "expense",
        amount: 500,
        currency: "INR",
        title: "Today Lunch",
        occurredOn: "2026-11-28",
        createdAt: "2026-11-28T08:00:00Z",
      },
      {
        id: "t-week",
        accountId: "acc-bank",
        categoryName: "Salary",
        flowType: "income",
        amount: 20000,
        currency: "INR",
        title: "Weekly Payout",
        occurredOn: "2026-11-24",
        createdAt: "2026-11-24T08:00:00Z",
      },
      {
        id: "t-month",
        accountId: "acc-bank",
        categoryName: "Housing & Rent",
        flowType: "expense",
        amount: 10000,
        currency: "INR",
        title: "Early Nov Rent",
        occurredOn: "2026-11-05",
        createdAt: "2026-11-05T08:00:00Z",
      },
      {
        id: "t-year",
        accountId: "acc-bank",
        categoryName: "Consulting",
        flowType: "income",
        amount: 50000,
        currency: "INR",
        title: "March Bonus",
        occurredOn: "2026-03-15",
        createdAt: "2026-03-15T08:00:00Z",
      },
      {
        id: "t-prev-year",
        accountId: "acc-bank",
        categoryName: "Salary",
        flowType: "income",
        amount: 100000,
        currency: "INR",
        title: "2025 Payroll",
        occurredOn: "2025-10-10",
        createdAt: "2025-10-10T08:00:00Z",
      },
    ];

    expect(filterTransactionsByTimeframe(base.transactions, "daily", "2026-11-28")).toHaveLength(1);
    expect(filterTransactionsByTimeframe(base.transactions, "weekly", "2026-11-28")).toHaveLength(2);
    expect(filterTransactionsByTimeframe(base.transactions, "monthly", "2026-11-28")).toHaveLength(3);
    expect(filterTransactionsByTimeframe(base.transactions, "yearly", "2026-11-28")).toHaveLength(4);

    const summaries = computeAllPeriodSummaries(base, "all", "2026-11-28");
    expect(summaries.find((s) => s.period === "daily")?.expense).toBe(500);
    expect(summaries.find((s) => s.period === "weekly")?.income).toBe(20000);
    expect(summaries.find((s) => s.period === "monthly")?.expense).toBe(10500);
    expect(summaries.find((s) => s.period === "yearly")?.income).toBe(70000);

    const yearlyBuckets = computePeriodSeries(base, "yearly", "all", "2026-11-28");
    expect(yearlyBuckets.find((b) => b.key === "2025")?.income).toBe(100000);
    expect(yearlyBuckets.find((b) => b.key === "2026")?.income).toBe(70000);
  });

  it("derives 24K, 22K, 18K gold rates from XAU spot and computes investment ratio + daily deltas", () => {
    const rates = computeKaratRatesFromSpot(3650, 93, 0);
    expect(rates.rate24k).toBeGreaterThan(10800);
    expect(rates.rate22k).toBe(Math.round(rates.rate24k * (22 / 24)));
    expect(rates.rate18k).toBe(Math.round(rates.rate24k * (18 / 24)));

    const g18 = calculateGoldValuation(
      {
        id: "g-18",
        label: "18K Ring",
        form: "18k_jewellery",
        purityKarat: 18,
        grams: 5,
        purchasePricePerGram: 5000,
        totalCost: 25000,
        purchasedOn: "2026-01-10",
      },
      10000,
      9167,
      7500
    );
    expect(g18.currentValue).toBe(37500);
    expect(g18.investmentRatio).toBe(1.5);

    const portfolio = computeGoldPortfolioMetrics(
      [
        {
          id: "g-18",
          label: "18K Ring",
          form: "18k_jewellery",
          purityKarat: 18,
          grams: 5,
          purchasePricePerGram: 5000,
          totalCost: 25000,
          purchasedOn: "2026-01-10",
        },
      ],
      10000,
      9167,
      7500,
      [
        { date: "2026-11-27", rate24k: 9900, rate22k: 9075, rate18k: 7425, source: "live" },
        { date: "2026-11-28", rate24k: 10000, rate22k: 9167, rate18k: 7500, source: "live" },
      ]
    );

    expect(portfolio.grams18k).toBe(5);
    expect(portfolio.investmentRatio).toBe(1.5);
    expect(portfolio.dailyChange24k).toBe(100);
  });

  it("parses Chennai Tamil Nadu custom JSON and GoldAPI melt payloads with 1 Pavan (8g) value", () => {
    const tnSpot = computeKaratRatesFromSpot(3650, 93, 9);
    expect(tnSpot.pavan22k8g).toBe(tnSpot.rate22k * 8);

    const parsedTn = parseCustomGoldPayload({
      city: "Chennai, Tamil Nadu",
      rate24k: 11800,
      rate22k: 10817,
      rate18k: 8850,
    });
    expect(parsedTn.marketLabel).toBe("Chennai, Tamil Nadu");
    expect(parsedTn.pavan22k8g).toBe(10817 * 8);

    const parsedMelt = parseCustomGoldPayload({
      melt_price_per_gram: { "24k": 10900, "22k": 9992, "18k": 8175 },
    });
    expect(parsedMelt.rate24kPerGram).toBe(10900);
    expect(parsedMelt.rate18kPerGram).toBe(8175);
  });

  it("adapts gold market preset and parser to user native locale, currency, and multi-vendor API payloads", () => {
    expect(detectUserNativeMarketId("INR", "ta-IN", "Asia/Kolkata")).toBe("in_tn");
    expect(detectUserNativeMarketId("INR", "en-IN", "Asia/Kolkata")).toBe("in_national");
    expect(detectUserNativeMarketId("AED", "en-AE", "Asia/Dubai")).toBe("ae_dubai");
    expect(detectUserNativeMarketId("USD", "en-US", "America/New_York")).toBe("us_spot");
    expect(detectUserNativeMarketId("GBP", "en-GB", "Europe/London")).toBe("uk_gbp");
    expect(detectUserNativeMarketId("EUR", "de-DE", "Europe/Berlin")).toBe("eu_eur");

    const dubaiPreset = resolveNativeMarketPreset("auto", "AED", "en-AE", "Asia/Dubai");
    expect(dubaiPreset.currency).toBe("AED");
    expect(dubaiPreset.defaultDutyPercent).toBe(2);

    const apiExpressPayload = parseCustomGoldPayload({
      city: "Chennai",
      gold_24k: 11500,
      gold_22k: 10542,
      currency: "INR",
    });
    expect(apiExpressPayload.marketLabel).toBe("Chennai");
    expect(apiExpressPayload.rate24kPerGram).toBe(11500);
    expect(apiExpressPayload.rate22kPerGram).toBe(10542);

    const metalsDevPayload = parseCustomGoldPayload(
      {
        currency: "USD",
        metals: { gold: 3110.34768 },
      },
      "Metals.Dev",
      "USD"
    );
    expect(metalsDevPayload.currency).toBe("USD");
    expect(metalsDevPayload.rate24kPerGram).toBe(100);
  });

  it("monitors individual months (e.g., November vs December) with isolated incomes, expenses, and categories", () => {
    const base = createEmptyState();
    base.transactions = [
      {
        id: "m-nov-1",
        accountId: "acc-bank",
        categoryName: "Salary",
        flowType: "income",
        amount: 60000,
        currency: "INR",
        title: "Nov Salary",
        occurredOn: "2026-11-10",
        createdAt: "2026-11-10T08:00:00Z",
      },
      {
        id: "m-nov-2",
        accountId: "acc-bank",
        categoryName: "Food & Dining",
        flowType: "expense",
        amount: 4500,
        currency: "INR",
        title: "Nov Dining",
        occurredOn: "2026-11-15",
        createdAt: "2026-11-15T08:00:00Z",
      },
      {
        id: "m-dec-1",
        accountId: "acc-bank",
        categoryName: "Housing & Rent",
        flowType: "expense",
        amount: 18000,
        currency: "INR",
        title: "Dec Rent",
        occurredOn: "2025-12-03",
        createdAt: "2025-12-03T08:00:00Z",
      },
    ];

    const keys = getAvailableMonthKeys(base.transactions, "2026-11-29");
    expect(keys).toContain("2026-11");
    expect(keys).toContain("2025-12");

    const nov = computeSpecificMonthMetrics(base, "2026-11");
    expect(nov.label).toBe("November 2026");
    expect(nov.income).toBe(60000);
    expect(nov.expense).toBe(4500);
    expect(nov.net).toBe(55500);
    expect(nov.topExpenseCategories[0]?.name).toBe("Food & Dining");

    const dec = computeSpecificMonthMetrics(base, "2025-12");
    expect(dec.label).toBe("December 2025");
    expect(dec.income).toBe(0);
    expect(dec.expense).toBe(18000);
    expect(dec.transactions).toHaveLength(1);
  });

  it("links and separates multiple Google user accounts in the profile registry", () => {
    const empty = createEmptyState();
    const initialRegistry = {
      activeProfileId: "profile-primary",
      profiles: [
        {
          id: "profile-primary",
          displayName: "Personal",
          provider: "local" as const,
          createdAt: "2026-12-01T00:00:00Z",
          lastActiveAt: "2026-12-01T00:00:00Z",
        },
      ],
    };

    // First Google account links cleanly to empty primary profile
    const first = upsertAuthenticatedProfile(
      initialRegistry,
      empty,
      {
        supabaseUserId: "uid-google-1",
        email: "user1@gmail.com",
        displayName: "User One",
        provider: "google",
      },
      () => "profile-2"
    );
    expect(first.switchedToNewEmptyVault).toBe(false);
    expect(first.registry.profiles).toHaveLength(1);
    expect(first.registry.profiles[0].email).toBe("user1@gmail.com");

    // Second Google account creates a separate isolated profile
    const second = upsertAuthenticatedProfile(
      first.registry,
      empty,
      {
        supabaseUserId: "uid-google-2",
        email: "user2@gmail.com",
        displayName: "User Two",
        provider: "google",
      },
      () => "profile-2"
    );
    expect(second.switchedToNewEmptyVault).toBe(true);
    expect(second.registry.profiles).toHaveLength(2);
    expect(second.registry.activeProfileId).toBe("profile-2");
  });
});
