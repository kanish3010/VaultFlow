// Supabase Edge Function: Tamil Nadu (Chennai) Daily Gold Rate API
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
    // 1. Optional upstream Chennai market feed (if GOLDAPI_KEY secret is set in Supabase)
    const goldApiKey = Deno.env.get("GOLDAPI_KEY");
    if (goldApiKey) {
      const res = await fetch("https://www.goldapi.io/api/XAU/INR", {
        headers: { "x-access-token": goldApiKey },
      });
      if (res.ok) {
        const data = await res.json();
        const dutyMultiplier = 1.09; // India customs duty + GST approximation
        const rate24k = Math.round(Number(data.price_gram_24k) * dutyMultiplier);
        const rate22k = Math.round(rate24k * (22 / 24));
        const rate18k = Math.round(rate24k * (18 / 24));
        return new Response(
          JSON.stringify({
            city: "Chennai, Tamil Nadu",
            currency: "INR",
            unit: "1 gram",
            rate24k,
            rate22k,
            rate18k,
            pavan22k8g: rate22k * 8,
            source: "goldapi.io+tn-retail",
            fetchedAt: new Date().toISOString(),
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 2. Keyless live XAU/USD + USD/INR + Tamil Nadu retail basis (6% duty + 3% GST)
    const [goldRes, fxRes] = await Promise.all([
      fetch("https://api.gold-api.com/price/XAU"),
      fetch("https://open.er-api.com/v6/latest/USD"),
    ]);

    if (!goldRes.ok || !fxRes.ok) {
      throw new Error("Upstream bullion or FX feed unavailable");
    }

    const goldJson = await goldRes.json();
    const fxJson = await fxRes.json();
    const spotUsdPerOz = Number(goldJson.price);
    const usdToInr = Number(fxJson.rates?.INR);

    const base24k = (spotUsdPerOz / TROY_OUNCE_IN_GRAMS) * usdToInr;
    const rate24k = Math.round(base24k * 1.09);
    const rate22k = Math.round(rate24k * (22 / 24));
    const rate18k = Math.round(rate24k * (18 / 24));

    return new Response(
      JSON.stringify({
        city: "Chennai, Tamil Nadu",
        currency: "INR",
        unit: "1 gram",
        rate24k,
        rate22k,
        rate18k,
        pavan22k8g: rate22k * 8,
        spotUsdPerOz,
        usdToInr,
        source: "xau-inr+tn-retail",
        fetchedAt: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Failed to compute TN gold rate",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
