import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Account,
  Category,
  CurrencyCode,
  FinanceState,
  FixedDeposit,
  GoldHolding,
  Transaction,
  UserPreferences,
} from "@/types/finance";

const RUNTIME_CFG_KEY = "vaultflow_supabase_cfg_v1";

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(RUNTIME_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
        if (parsed.url?.trim() && parsed.anonKey?.trim()) {
          return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function saveRuntimeSupabaseConfig(config: SupabaseRuntimeConfig) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RUNTIME_CFG_KEY, JSON.stringify(config));
}

export function clearRuntimeSupabaseConfig() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(RUNTIME_CFG_KEY);
}

let cachedClient: { key: string; client: SupabaseClient } | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const cacheKey = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedClient.key === cacheKey) {
    return cachedClient.client;
  }
  const client = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedClient = { key: cacheKey, client };
  return client;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ensureUuid(id: string): string {
  if (UUID_REGEX.test(id)) return id;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return id;
}

/** Pulls the authenticated user's complete financial snapshot from Supabase. */
export async function pullStateFromCloud(
  client: SupabaseClient,
  userId: string
): Promise<Partial<FinanceState> | null> {
  const [prefRes, accRes, catRes, txRes, fdRes, goldRes] = await Promise.all([
    client.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
    client.from("accounts").select("*").eq("user_id", userId),
    client.from("categories").select("*").eq("user_id", userId),
    client.from("transactions").select("*").eq("user_id", userId).order("occurred_on", { ascending: false }),
    client.from("fixed_deposits").select("*").eq("user_id", userId).order("maturity_date", { ascending: true }),
    client.from("gold_holdings").select("*").eq("user_id", userId).order("purchased_on", { ascending: false }),
  ]);

  if (prefRes.error || accRes.error || catRes.error || txRes.error || fdRes.error || goldRes.error) {
    throw new Error(
      prefRes.error?.message ||
        accRes.error?.message ||
        txRes.error?.message ||
        "Failed to pull financial data from Supabase."
    );
  }

  const hasAnyCloudRows =
    Boolean(prefRes.data) ||
    (accRes.data?.length ?? 0) > 0 ||
    (txRes.data?.length ?? 0) > 0 ||
    (fdRes.data?.length ?? 0) > 0 ||
    (goldRes.data?.length ?? 0) > 0;

  if (!hasAnyCloudRows) return null;

  const preferences: UserPreferences | undefined = prefRes.data
    ? {
        displayName: prefRes.data.display_name ?? "Personal Vault",
        subtitle: "Cloud Synced",
        primaryCurrency: (prefRes.data.primary_currency ?? "INR") as CurrencyCode,
        goldRate24kPerGram: Number(prefRes.data.gold_rate_24k_per_gram ?? 7920),
        goldRate22kPerGram: Number(prefRes.data.gold_rate_22k_per_gram ?? 7260),
        goldRate18kPerGram: Number(
          prefRes.data.gold_rate_18k_per_gram ??
            Math.round(Number(prefRes.data.gold_rate_24k_per_gram ?? 7920) * 0.75)
        ),
        monthlySavingsGoal: Number(prefRes.data.monthly_savings_goal ?? 0),
      }
    : undefined;

  const accounts: Account[] = (accRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    bankName: row.bank_name ?? undefined,
    accountType: row.account_type,
    lastFour: row.last_four ?? undefined,
    openingBalance: Number(row.opening_balance),
    currency: row.currency as CurrencyCode,
    details: row.details ?? undefined,
  }));

  const categories: Category[] = (catRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    flowType: row.flow_type,
    monthlyBudget: row.monthly_budget !== null ? Number(row.monthly_budget) : undefined,
    bankName: row.bank_name ?? undefined,
    defaultAccountId: row.default_account_id ?? undefined,
    details: row.details ?? undefined,
  }));

  const transactions: Transaction[] = (txRes.data ?? []).map((row) => ({
    id: row.id,
    accountId: row.account_id ?? accounts[0]?.id ?? "",
    categoryName: row.category_name,
    flowType: row.flow_type,
    amount: Number(row.amount),
    currency: row.currency as CurrencyCode,
    title: row.title,
    bankName: row.bank_name ?? undefined,
    notes: row.notes ?? undefined,
    occurredOn: row.occurred_on,
    createdAt: row.created_at,
  }));

  const fixedDeposits: FixedDeposit[] = (fdRes.data ?? []).map((row) => ({
    id: row.id,
    bankName: row.bank_name,
    fdNumber: row.fd_number ?? undefined,
    principal: Number(row.principal),
    interestRate: Number(row.interest_rate),
    compounding: row.compounding,
    startDate: row.start_date,
    maturityDate: row.maturity_date,
    currency: row.currency as CurrencyCode,
    status: row.status,
    notes: row.notes ?? undefined,
  }));

  const goldHoldings: GoldHolding[] = (goldRes.data ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    form: row.form,
    purityKarat: Number(row.purity_karat) as 18 | 22 | 24,
    grams: Number(row.grams),
    purchasePricePerGram: Number(row.purchase_price_per_gram),
    totalCost: Number(row.total_cost),
    purchasedOn: row.purchased_on,
    seller: row.seller ?? undefined,
    notes: row.notes ?? undefined,
  }));

  return {
    preferences,
    accounts,
    categories,
    transactions,
    fixedDeposits,
    goldHoldings,
  };
}

/** Pushes the local state snapshot cleanly to Supabase under the signed-in user's RLS scope. */
export async function pushStateToCloud(
  client: SupabaseClient,
  userId: string,
  state: FinanceState
): Promise<FinanceState> {
  const accountIdMap = new Map<string, string>();
  const normalizedAccounts = state.accounts.map((acc) => {
    const id = ensureUuid(acc.id);
    accountIdMap.set(acc.id, id);
    return { ...acc, id };
  });

  const normalizedCategories = state.categories.map((cat) => ({
    ...cat,
    id: ensureUuid(cat.id),
    defaultAccountId: cat.defaultAccountId
      ? accountIdMap.get(cat.defaultAccountId) ?? ensureUuid(cat.defaultAccountId)
      : undefined,
  }));

  const normalizedTransactions = state.transactions.map((tx) => ({
    ...tx,
    id: ensureUuid(tx.id),
    accountId: accountIdMap.get(tx.accountId) ?? ensureUuid(tx.accountId),
  }));

  const normalizedFds = state.fixedDeposits.map((fd) => ({
    ...fd,
    id: ensureUuid(fd.id),
  }));

  const normalizedGold = state.goldHoldings.map((g) => ({
    ...g,
    id: ensureUuid(g.id),
  }));

  const prefRes = await client.from("user_preferences").upsert({
    user_id: userId,
    display_name: state.preferences.displayName,
    primary_currency: state.preferences.primaryCurrency,
    gold_rate_24k_per_gram: state.preferences.goldRate24kPerGram,
    gold_rate_22k_per_gram: state.preferences.goldRate22kPerGram,
    gold_rate_18k_per_gram: state.preferences.goldRate18kPerGram,
    monthly_savings_goal: state.preferences.monthlySavingsGoal,
    updated_at: new Date().toISOString(),
  });
  if (prefRes.error) throw new Error(prefRes.error.message);

  // Replace user's collection snapshots cleanly so deletions also sync
  await Promise.all([
    client.from("transactions").delete().eq("user_id", userId),
    client.from("fixed_deposits").delete().eq("user_id", userId),
    client.from("gold_holdings").delete().eq("user_id", userId),
    client.from("categories").delete().eq("user_id", userId),
    client.from("accounts").delete().eq("user_id", userId),
  ]);

  if (normalizedAccounts.length > 0) {
    const res = await client.from("accounts").insert(
      normalizedAccounts.map((a) => ({
        id: a.id,
        user_id: userId,
        name: a.name,
        bank_name: a.bankName ?? null,
        account_type: a.accountType,
        last_four: a.lastFour ?? null,
        opening_balance: a.openingBalance,
        currency: a.currency,
        details: a.details ?? null,
      }))
    );
    if (res.error) throw new Error(res.error.message);
  }

  if (normalizedCategories.length > 0) {
    const res = await client.from("categories").insert(
      normalizedCategories.map((c) => ({
        id: c.id,
        user_id: userId,
        name: c.name,
        flow_type: c.flowType,
        monthly_budget: c.monthlyBudget ?? null,
        bank_name: c.bankName ?? null,
        default_account_id: c.defaultAccountId ?? null,
        details: c.details ?? null,
      }))
    );
    if (res.error) throw new Error(res.error.message);
  }

  if (normalizedTransactions.length > 0) {
    const res = await client.from("transactions").insert(
      normalizedTransactions.map((t) => ({
        id: t.id,
        user_id: userId,
        account_id: t.accountId || null,
        category_name: t.categoryName,
        flow_type: t.flowType,
        amount: t.amount,
        currency: t.currency,
        title: t.title,
        bank_name: t.bankName ?? null,
        notes: t.notes ?? null,
        occurred_on: t.occurredOn,
      }))
    );
    if (res.error) throw new Error(res.error.message);
  }

  if (normalizedFds.length > 0) {
    const res = await client.from("fixed_deposits").insert(
      normalizedFds.map((fd) => ({
        id: fd.id,
        user_id: userId,
        bank_name: fd.bankName,
        fd_number: fd.fdNumber ?? null,
        principal: fd.principal,
        interest_rate: fd.interestRate,
        compounding: fd.compounding,
        start_date: fd.startDate,
        maturity_date: fd.maturityDate,
        currency: fd.currency,
        status: fd.status,
        notes: fd.notes ?? null,
      }))
    );
    if (res.error) throw new Error(res.error.message);
  }

  if (normalizedGold.length > 0) {
    const res = await client.from("gold_holdings").insert(
      normalizedGold.map((g) => ({
        id: g.id,
        user_id: userId,
        label: g.label,
        form: g.form,
        purity_karat: g.purityKarat,
        grams: g.grams,
        purchase_price_per_gram: g.purchasePricePerGram,
        total_cost: g.totalCost,
        purchased_on: g.purchasedOn,
        seller: g.seller ?? null,
        notes: g.notes ?? null,
      }))
    );
    if (res.error) throw new Error(res.error.message);
  }

  return {
    preferences: state.preferences,
    accounts: normalizedAccounts,
    categories: normalizedCategories,
    transactions: normalizedTransactions,
    fixedDeposits: normalizedFds,
    goldHoldings: normalizedGold,
    goldRateHistory: state.goldRateHistory ?? [],
  };
}
