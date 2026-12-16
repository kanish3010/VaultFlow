import type {
  CurrencyCode,
  GoldNativeRegion,
  GoldRateSourceMode,
} from "@/types/finance";

const TROY_OUNCE_IN_GRAMS = 31.1034768;

export interface NativeGoldMarketPreset {
  id: Exclude<GoldNativeRegion, "auto">;
  label: string;
  shortLabel: string;
  currency: CurrencyCode;
  defaultDutyPercent: number;
}

export const NATIVE_GOLD_MARKETS: NativeGoldMarketPreset[] = [
  {
    id: "in_tn",
    label: "India · Tamil Nadu (Chennai)",
    shortLabel: "Chennai (TN)",
    currency: "INR",
    defaultDutyPercent: 9,
  },
  {
    id: "in_national",
    label: "India · National Bullion",
    shortLabel: "India (IN)",
    currency: "INR",
    defaultDutyPercent: 9,
  },
  {
    id: "ae_dubai",
    label: "UAE · Dubai Gold Market",
    shortLabel: "Dubai (AED)",
    currency: "AED",
    defaultDutyPercent: 2,
  },
  {
    id: "us_spot",
    label: "United States · Spot",
    shortLabel: "USA (USD)",
    currency: "USD",
    defaultDutyPercent: 0,
  },
  {
    id: "uk_gbp",
    label: "United Kingdom · London Spot",
    shortLabel: "UK (GBP)",
    currency: "GBP",
    defaultDutyPercent: 0,
  },
  {
    id: "eu_eur",
    label: "Europe · Eurozone Spot",
    shortLabel: "Europe (EUR)",
    currency: "EUR",
    defaultDutyPercent: 0,
  },
];

export interface LiveGoldQuote {
  rate24kPerGram: number;
  rate22kPerGram: number;
  rate18kPerGram: number;
  pavan22k8g: number;
  currency: CurrencyCode;
  regionId: Exclude<GoldNativeRegion, "auto">;
  marketLabel: string;
  sourceLabel?: string;
  spotUsdPerOz?: number;
  usdToInr?: number;
  fxRate?: number;
  fetchedAt: string;
}

export interface FetchGoldOptions {
  mode?: GoldRateSourceMode;
  region?: GoldNativeRegion;
  currency?: CurrencyCode;
  dutyPremiumPercent?: number;
  customEndpointUrl?: string;
  goldApiKey?: string;
}

/** Detects the best matching gold market from the user's primary currency, locale, and timezone. */
export function detectUserNativeMarketId(
  primaryCurrency: CurrencyCode = "INR",
  locale?: string,
  timeZone?: string
): Exclude<GoldNativeRegion, "auto"> {
  const browserLocale =
    locale ??
    (typeof navigator !== "undefined" ? navigator.language : undefined) ??
    "";
  const browserTz =
    timeZone ??
    (typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : undefined) ??
    "";

  const normLocale = browserLocale.toLowerCase();
  const normTz = browserTz.toLowerCase();

  if (primaryCurrency === "AED" || normTz.includes("dubai")) {
    return "ae_dubai";
  }
  if (primaryCurrency === "GBP" || normTz.includes("london")) {
    return "uk_gbp";
  }
  if (primaryCurrency === "EUR") {
    return "eu_eur";
  }
  if (primaryCurrency === "USD") {
    return "us_spot";
  }
  if (
    primaryCurrency === "INR" ||
    normTz.includes("kolkata") ||
    normTz.includes("calcutta") ||
    normLocale.endsWith("-in")
  ) {
    return normLocale.startsWith("ta") ? "in_tn" : "in_national";
  }

  return "us_spot";
}

export function resolveNativeMarketPreset(
  region: GoldNativeRegion = "auto",
  primaryCurrency: CurrencyCode = "INR",
  locale?: string,
  timeZone?: string
): NativeGoldMarketPreset {
  const resolvedId =
    region === "auto"
      ? detectUserNativeMarketId(primaryCurrency, locale, timeZone)
      : region;
  return (
    NATIVE_GOLD_MARKETS.find((m) => m.id === resolvedId) ??
    NATIVE_GOLD_MARKETS[1]
  );
}

function roundForRateScale(value: number): number {
  if (value >= 500) return Math.round(value);
  return Math.round(value * 100) / 100;
}

/** Derives 24K, 22K, and 18K per-gram rates from XAU/USD spot price and USD->Currency FX. */
export function computeKaratRatesFromSpot(
  spotUsdPerOz: number,
  usdToTargetCurrency: number,
  dutyPremiumPercent: number = 0
): { rate24k: number; rate22k: number; rate18k: number; pavan22k8g: number } {
  const base24k = (spotUsdPerOz / TROY_OUNCE_IN_GRAMS) * usdToTargetCurrency;
  const multiplier = 1 + Math.max(0, dutyPremiumPercent) / 100;
  const rate24k = roundForRateScale(base24k * multiplier);
  const rate22k = roundForRateScale(rate24k * (22 / 24));
  const rate18k = roundForRateScale(rate24k * (18 / 24));
  return {
    rate24k,
    rate22k,
    rate18k,
    pavan22k8g: roundForRateScale(rate22k * 8),
  };
}

/**
 * Parses Edge Function, API Express (`gold_24k`), GoldAPI.io (`price_gram_24k` / `melt_price_per_gram`),
 * or Metals.Dev (`metals.gold`) payloads into standardized VaultFlow rates.
 */
export function parseCustomGoldPayload(
  payload: Record<string, unknown>,
  fallbackLabel: string = "Custom Gold API",
  fallbackCurrency: CurrencyCode = "INR"
): LiveGoldQuote {
  const melt = (payload.melt_price_per_gram ?? {}) as Record<string, unknown>;
  const metals = (payload.metals ?? {}) as Record<string, unknown>;
  const metalsGoldPerGram =
    typeof metals.gold === "number" && metals.gold > 0
      ? metals.gold / TROY_OUNCE_IN_GRAMS
      : NaN;

  const raw24 = Number(
    payload.rate24k ??
      payload.rate24kPerGram ??
      payload.gold_24k ??
      payload["24k"] ??
      payload.price_gram_24k ??
      melt["24k"] ??
      metalsGoldPerGram
  );
  const raw22 = Number(
    payload.rate22k ??
      payload.rate22kPerGram ??
      payload.gold_22k ??
      payload["22k"] ??
      payload.price_gram_22k ??
      melt["22k"] ??
      (Number.isFinite(raw24) ? raw24 * (22 / 24) : NaN)
  );
  const raw18 = Number(
    payload.rate18k ??
      payload.rate18kPerGram ??
      payload.gold_18k ??
      payload["18k"] ??
      payload.price_gram_18k ??
      melt["18k"] ??
      (Number.isFinite(raw24) ? raw24 * (18 / 24) : NaN)
  );

  if (!Number.isFinite(raw24) || raw24 <= 0) {
    throw new Error("Custom gold API payload missing valid 24K rate.");
  }

  const rate24k = roundForRateScale(raw24);
  const rate22k = roundForRateScale(raw22);
  const rate18k = roundForRateScale(raw18);

  const payloadCurrency =
    typeof payload.currency === "string" &&
    (["INR", "USD", "EUR", "GBP", "AED"] as string[]).includes(
      payload.currency.toUpperCase()
    )
      ? (payload.currency.toUpperCase() as CurrencyCode)
      : fallbackCurrency;

  return {
    rate24kPerGram: rate24k,
    rate22kPerGram: rate22k,
    rate18kPerGram: rate18k,
    pavan22k8g: roundForRateScale(rate22k * 8),
    currency: payloadCurrency,
    regionId: detectUserNativeMarketId(payloadCurrency),
    marketLabel:
      typeof payload.city === "string"
        ? payload.city
        : typeof payload.marketLabel === "string"
        ? payload.marketLabel
        : fallbackLabel,
    sourceLabel: "Custom Endpoint",
    fetchedAt:
      typeof payload.fetchedAt === "string"
        ? payload.fetchedAt
        : typeof payload.updated_at === "string"
        ? payload.updated_at
        : new Date().toISOString(),
  };
}

async function fetchSpotUsdAndFx(
  targetCurrency: CurrencyCode,
  signal?: AbortSignal
): Promise<{
  spotUsdPerOz: number;
  fxRate: number;
  sourceLabel: string;
  updatedAt: string;
}> {
  // Primary: api.gold-api.com (XAU/USD) + open.er-api.com (USD -> Native Currency)
  try {
    const [goldRes, fxRes] = await Promise.all([
      fetch("https://api.gold-api.com/price/XAU", { signal, cache: "no-store" }),
      targetCurrency === "USD"
        ? Promise.resolve(null)
        : fetch("https://open.er-api.com/v6/latest/USD", {
            signal,
            cache: "no-store",
          }),
    ]);

    if (goldRes.ok) {
      const goldJson = (await goldRes.json()) as {
        price?: number;
        updatedAt?: string;
      };
      const spotUsdPerOz = Number(goldJson.price);

      let fxRate = 1;
      if (targetCurrency !== "USD") {
        if (fxRes?.ok) {
          const fxJson = (await fxRes.json()) as {
            rates?: Record<string, number>;
          };
          fxRate = Number(fxJson.rates?.[targetCurrency]);
        } else {
          // Secondary FX fallback: Frankfurter (ECB) for supported currencies
          const fallbackFx = await fetch(
            `https://api.frankfurter.app/latest?from=USD&to=${targetCurrency}`,
            { signal, cache: "no-store" }
          );
          if (fallbackFx.ok) {
            const fbJson = (await fallbackFx.json()) as {
              rates?: Record<string, number>;
            };
            fxRate = Number(fbJson.rates?.[targetCurrency]);
          }
        }
      }

      if (
        Number.isFinite(spotUsdPerOz) &&
        spotUsdPerOz > 0 &&
        Number.isFinite(fxRate) &&
        fxRate > 0
      ) {
        return {
          spotUsdPerOz,
          fxRate,
          sourceLabel: "gold-api.com + er-api",
          updatedAt: goldJson.updatedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall through to secondary direct native currency feed
  }

  // Secondary Multi-API Fallback: goldprice.org direct native currency feed
  const [gpNativeRes, gpUsdRes] = await Promise.all([
    fetch(`https://data-asg.goldprice.org/dbXRates/${targetCurrency}`, {
      signal,
      cache: "no-store",
    }),
    targetCurrency === "USD"
      ? Promise.resolve(null)
      : fetch("https://data-asg.goldprice.org/dbXRates/USD", {
          signal,
          cache: "no-store",
        }),
  ]);

  if (!gpNativeRes.ok) {
    throw new Error(`Gold market feeds unavailable (HTTP ${gpNativeRes.status}).`);
  }

  const nativeJson = (await gpNativeRes.json()) as {
    items?: Array<{ xauPrice?: number }>;
    date?: string;
  };
  const nativeOzPrice = Number(nativeJson.items?.[0]?.xauPrice);
  if (!Number.isFinite(nativeOzPrice) || nativeOzPrice <= 0) {
    throw new Error("Invalid XAU quote received from secondary bullion feed.");
  }

  let spotUsdPerOz = nativeOzPrice;
  if (targetCurrency !== "USD" && gpUsdRes?.ok) {
    const usdJson = (await gpUsdRes.json()) as {
      items?: Array<{ xauPrice?: number }>;
    };
    const usdOz = Number(usdJson.items?.[0]?.xauPrice);
    if (Number.isFinite(usdOz) && usdOz > 0) {
      spotUsdPerOz = usdOz;
    }
  }

  const fxRate =
    targetCurrency === "USD"
      ? 1
      : spotUsdPerOz > 0
      ? nativeOzPrice / spotUsdPerOz
      : 1;

  return {
    spotUsdPerOz,
    fxRate,
    sourceLabel: "goldprice.org",
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Fetches live gold rates adapted to the user's native region and currency:
 * - `native_market` / `tn_market`: Resolves user's native region (auto or selected) + local spread, with multi-API fallback.
 * - `spot`: Pure bullion spot in the active currency (0% local duty/VAT spread).
 * - `custom_api`: Calls a custom endpoint (Edge Function / API Express / Metals.Dev) or GoldAPI.io.
 */
export async function fetchLiveGoldRates(
  optionsOrDuty: FetchGoldOptions | number = {}
): Promise<LiveGoldQuote> {
  const options: FetchGoldOptions =
    typeof optionsOrDuty === "number"
      ? {
          mode: optionsOrDuty > 0 ? "native_market" : "spot",
          dutyPremiumPercent: optionsOrDuty,
        }
      : optionsOrDuty;

  const mode: GoldRateSourceMode = options.mode ?? "native_market";
  const targetCurrency: CurrencyCode = options.currency ?? "INR";
  const preset = resolveNativeMarketPreset(
    options.region ?? "auto",
    targetCurrency
  );

  const signal =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(8000)
      : undefined;

  if (mode === "custom_api") {
    const endpoint = options.customEndpointUrl?.trim();
    const apiKey = options.goldApiKey?.trim();

    if (endpoint) {
      const res = await fetch(endpoint, {
        signal,
        cache: "no-store",
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
      });
      if (!res.ok) {
        throw new Error(`Custom gold endpoint returned HTTP ${res.status}`);
      }
      const json = (await res.json()) as Record<string, unknown>;
      return parseCustomGoldPayload(
        json,
        `${preset.label} (Custom API)`,
        targetCurrency
      );
    }

    if (apiKey) {
      const res = await fetch(`https://www.goldapi.io/api/XAU/${targetCurrency}`, {
        signal,
        cache: "no-store",
        headers: { "x-access-token": apiKey },
      });
      if (!res.ok) {
        throw new Error(`GoldAPI.io returned HTTP ${res.status}`);
      }
      const json = (await res.json()) as Record<string, unknown>;
      return parseCustomGoldPayload(
        json,
        `${preset.shortLabel} ${targetCurrency} (GoldAPI.io)`,
        targetCurrency
      );
    }

    throw new Error(
      "Provide a Custom Gold JSON URL or GoldAPI.io key, or switch to Native Market."
    );
  }

  const effectiveDuty =
    mode === "spot"
      ? 0
      : options.dutyPremiumPercent ?? preset.defaultDutyPercent;

  const { spotUsdPerOz, fxRate, sourceLabel, updatedAt } = await fetchSpotUsdAndFx(
    targetCurrency,
    signal
  );

  const { rate24k, rate22k, rate18k, pavan22k8g } = computeKaratRatesFromSpot(
    spotUsdPerOz,
    fxRate,
    effectiveDuty
  );

  return {
    rate24kPerGram: rate24k,
    rate22kPerGram: rate22k,
    rate18kPerGram: rate18k,
    pavan22k8g,
    currency: targetCurrency,
    regionId: preset.id,
    marketLabel:
      mode === "spot"
        ? `International Spot (${targetCurrency})`
        : `${preset.label} (+${effectiveDuty}%)`,
    sourceLabel,
    spotUsdPerOz,
    usdToInr: fxRate,
    fxRate,
    fetchedAt: updatedAt,
  };
}
