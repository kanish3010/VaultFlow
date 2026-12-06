import type { GoldRateSourceMode } from "@/types/finance";

const TROY_OUNCE_IN_GRAMS = 31.1034768;

export interface LiveGoldQuote {
  rate24kPerGram: number;
  rate22kPerGram: number;
  rate18kPerGram: number;
  pavan22k8g: number;
  marketLabel: string;
  spotUsdPerOz?: number;
  usdToInr?: number;
  fetchedAt: string;
}

export interface FetchGoldOptions {
  mode?: GoldRateSourceMode;
  dutyPremiumPercent?: number;
  customEndpointUrl?: string;
  goldApiKey?: string;
}

/** Derives 24K, 22K, and 18K per-gram INR rates from XAU/USD spot price and USD/INR FX. */
export function computeKaratRatesFromSpot(
  spotUsdPerOz: number,
  usdToInr: number,
  dutyPremiumPercent: number = 0
): { rate24k: number; rate22k: number; rate18k: number; pavan22k8g: number } {
  const base24kInr = (spotUsdPerOz / TROY_OUNCE_IN_GRAMS) * usdToInr;
  const multiplier = 1 + Math.max(0, dutyPremiumPercent) / 100;
  const rate24k = Math.round(base24kInr * multiplier);
  const rate22k = Math.round(rate24k * (22 / 24));
  const rate18k = Math.round(rate24k * (18 / 24));
  return {
    rate24k,
    rate22k,
    rate18k,
    pavan22k8g: rate22k * 8,
  };
}

/** Parses custom Tamil Nadu JSON endpoint or GoldAPI.io payload into standardized rates. */
export function parseCustomGoldPayload(
  payload: Record<string, unknown>,
  fallbackLabel: string = "Tamil Nadu API"
): LiveGoldQuote {
  const melt = (payload.melt_price_per_gram ?? {}) as Record<string, unknown>;
  const raw24 = Number(
    payload.rate24k ??
      payload.rate24kPerGram ??
      payload["24k"] ??
      payload.price_gram_24k ??
      melt["24k"]
  );
  const raw22 = Number(
    payload.rate22k ??
      payload.rate22kPerGram ??
      payload["22k"] ??
      payload.price_gram_22k ??
      melt["22k"] ??
      (Number.isFinite(raw24) ? Math.round(raw24 * (22 / 24)) : NaN)
  );
  const raw18 = Number(
    payload.rate18k ??
      payload.rate18kPerGram ??
      payload["18k"] ??
      payload.price_gram_18k ??
      melt["18k"] ??
      (Number.isFinite(raw24) ? Math.round(raw24 * (18 / 24)) : NaN)
  );

  if (!Number.isFinite(raw24) || raw24 <= 0) {
    throw new Error("Custom Tamil Nadu gold payload missing valid 24K rate.");
  }

  const rate24k = Math.round(raw24);
  const rate22k = Math.round(raw22);
  const rate18k = Math.round(raw18);

  return {
    rate24kPerGram: rate24k,
    rate22kPerGram: rate22k,
    rate18kPerGram: rate18k,
    pavan22k8g: rate22k * 8,
    marketLabel:
      typeof payload.city === "string"
        ? payload.city
        : typeof payload.marketLabel === "string"
        ? payload.marketLabel
        : fallbackLabel,
    fetchedAt:
      typeof payload.fetchedAt === "string"
        ? payload.fetchedAt
        : new Date().toISOString(),
  };
}

/**
 * Fetches live gold rates for Tamil Nadu (Chennai) market:
 * - `tn_market`: Real-time XAU/USD + USD/INR with India Customs Duty + GST spread (default 9%).
 * - `spot`: Pure international XAU/USD + USD/INR bullion spot (0%).
 * - `custom_api`: Calls a custom Tamil Nadu endpoint (e.g. Supabase Edge Function) or GoldAPI.io.
 */
export async function fetchLiveGoldRates(
  optionsOrDuty: FetchGoldOptions | number = {}
): Promise<LiveGoldQuote> {
  const options: FetchGoldOptions =
    typeof optionsOrDuty === "number"
      ? { mode: optionsOrDuty > 0 ? "tn_market" : "spot", dutyPremiumPercent: optionsOrDuty }
      : optionsOrDuty;

  const mode: GoldRateSourceMode = options.mode ?? "tn_market";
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
        throw new Error(`Tamil Nadu gold endpoint returned HTTP ${res.status}`);
      }
      const json = (await res.json()) as Record<string, unknown>;
      return parseCustomGoldPayload(json, "Chennai, TN (Custom API)");
    }

    if (apiKey) {
      const res = await fetch("https://www.goldapi.io/api/XAU/INR", {
        signal,
        cache: "no-store",
        headers: { "x-access-token": apiKey },
      });
      if (!res.ok) {
        throw new Error(`GoldAPI.io returned HTTP ${res.status}`);
      }
      const json = (await res.json()) as Record<string, unknown>;
      return parseCustomGoldPayload(json, "India INR (GoldAPI.io)");
    }

    throw new Error(
      "Provide a Tamil Nadu Gold JSON URL or GoldAPI.io key, or switch to TN Market."
    );
  }

  const effectiveDuty =
    mode === "spot" ? 0 : options.dutyPremiumPercent ?? 9;

  const [goldRes, fxRes] = await Promise.all([
    fetch("https://api.gold-api.com/price/XAU", { signal, cache: "no-store" }),
    fetch("https://open.er-api.com/v6/latest/USD", { signal, cache: "no-store" }),
  ]);

  if (!goldRes.ok) {
    throw new Error(`Gold feed returned HTTP ${goldRes.status}`);
  }
  if (!fxRes.ok) {
    throw new Error(`FX feed returned HTTP ${fxRes.status}`);
  }

  const goldJson = (await goldRes.json()) as {
    price?: number;
    updatedAt?: string;
  };
  const fxJson = (await fxRes.json()) as {
    rates?: Record<string, number>;
  };

  const spotUsdPerOz = Number(goldJson.price);
  const usdToInr = Number(fxJson.rates?.INR);

  if (!Number.isFinite(spotUsdPerOz) || spotUsdPerOz <= 0) {
    throw new Error("Invalid XAU spot price received from live feed.");
  }
  if (!Number.isFinite(usdToInr) || usdToInr <= 0) {
    throw new Error("Invalid USD/INR rate received from FX feed.");
  }

  const { rate24k, rate22k, rate18k, pavan22k8g } = computeKaratRatesFromSpot(
    spotUsdPerOz,
    usdToInr,
    effectiveDuty
  );

  return {
    rate24kPerGram: rate24k,
    rate22kPerGram: rate22k,
    rate18kPerGram: rate18k,
    pavan22k8g,
    marketLabel:
      mode === "spot"
        ? "International Bullion Spot"
        : `Tamil Nadu (Chennai +${effectiveDuty}%)`,
    spotUsdPerOz,
    usdToInr,
    fetchedAt: goldJson.updatedAt ?? new Date().toISOString(),
  };
}
