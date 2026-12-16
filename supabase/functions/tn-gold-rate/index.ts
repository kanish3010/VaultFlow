// Supabase Edge Function: Native / Multi-Region Daily Gold Rate API
// Deploy with: supabase functions deploy tn-gold-rate --no-verify-jwt

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TROY_OUNCE_IN_GRAMS = 31.1034768;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const currency = (url.searchParams.get("currency") || "INR").toUpperCase();
    const dutyParam = url.searchParams.get("duty");
    const defaultDuty = currency === "INR" ? 9 : currency === "AED" ? 2 : 0;
    const duty =
      dutyParam !== null && Number.isFinite(Number(dutyParam))
        ? Math.max(0, Number(dutyParam))
        : defaultDuty;
    const cityLabel =
      url.searchParams.get("city") ||
      (currency === "INR"
        ? "Chennai, Tamil Nadu"
        : currency === "AED"
        ? "Dubai, UAE"
        : `Spot (${currency})`);

    // 1. Optional GoldAPI.io feed when GOLDAPI_KEY secret is configured
    const goldApiKey = Deno.env.get("GOLDAPI_KEY");
    if (goldApiKey) {
      const res = await fetch(`https://www.goldapi.io/api/XAU/${currency}`, {
        headers: { "x-access-token": goldApiKey },
      });
      if (res.ok) {
        const data = await res.json();
        const multiplier = 1 + duty / 100;
        const rate24k = Math.round(Number(data.price_gram_24k) * multiplier);
        const rate22k = Math.round(rate24k * (22 / 24));
        const rate18k = Math.round(rate24k * (18 / 24));
        return new Response(
          JSON.stringify({
            city: cityLabel,
            currency,
            unit: "1 gram",
            rate24k,
            rate22k,
            rate18k,
            pavan22k8g: rate22k * 8,
            source: "goldapi.io+native-spread",
            fetchedAt: new Date().toISOString(),
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 2. Multi-source keyless bullion spot + live FX conversion
    const [goldRes, fxRes] = await Promise.all([
      fetch("https://api.gold-api.com/price/XAU"),
      currency === "USD"
        ? Promise.resolve(null)
        : fetch("https://open.er-api.com/v6/latest/USD"),
    ]);

    let spotUsdPerOz = 0;
    let fxRate = 1;
    let source = "xau-fx+native";

    if (goldRes.ok && (currency === "USD" || fxRes?.ok)) {
      const goldJson = await goldRes.json();
      spotUsdPerOz = Number(goldJson.price);
      if (currency !== "USD" && fxRes) {
        const fxJson = await fxRes.json();
        fxRate = Number(fxJson.rates?.[currency]);
      }
    }

    if (!Number.isFinite(spotUsdPerOz) || spotUsdPerOz <= 0 || !Number.isFinite(fxRate) || fxRate <= 0) {
      // Secondary fallback: goldprice.org native feed
      const gpRes = await fetch(`https://data-asg.goldprice.org/dbXRates/${currency}`);
      if (!gpRes.ok) {
        throw new Error("Upstream bullion or FX feed unavailable");
      }
      const gpJson = await gpRes.json();
      const ozNative = Number(gpJson.items?.[0]?.xauPrice);
      if (!Number.isFinite(ozNative) || ozNative <= 0) {
        throw new Error("Upstream native bullion feed invalid");
      }
      spotUsdPerOz = ozNative;
      fxRate = 1;
      source = "goldprice.org+native";
    }

    const base24k = (spotUsdPerOz / TROY_OUNCE_IN_GRAMS) * fxRate;
    const raw24k = base24k * (1 + duty / 100);
    const roundRate = (v: number) => (v >= 500 ? Math.round(v) : Math.round(v * 100) / 100);
    const rate24k = roundRate(raw24k);
    const rate22k = roundRate(rate24k * (22 / 24));
    const rate18k = roundRate(rate24k * (18 / 24));

    return new Response(
      JSON.stringify({
        city: cityLabel,
        currency,
        unit: "1 gram",
        rate24k,
        rate22k,
        rate18k,
        pavan22k8g: roundRate(rate22k * 8),
        spotUsdPerOz,
        fxRate,
        source,
        fetchedAt: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Failed to compute native gold rate",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
