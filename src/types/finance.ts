export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "AED";

export type FlowType = "income" | "expense" | "saving";

export type AccountType = "bank" | "cash" | "upi" | "card" | "wallet";

export type CompoundingFrequency = "monthly" | "quarterly" | "annually";

export type FDStatus = "active" | "matured" | "closed";

export type GoldForm =
  | "24k_coin"
  | "22k_jewellery"
  | "18k_jewellery"
  | "digital_gold"
  | "sgb";

export type GoldKarat = 18 | 22 | 24;

export type GoldRateSourceMode =
  | "native_market"
  | "tn_market"
  | "spot"
  | "custom_api";

export type GoldNativeRegion =
  | "auto"
  | "in_tn"
  | "in_national"
  | "ae_dubai"
  | "us_spot"
  | "uk_gbp"
  | "eu_eur";

export type TimeframeFilter = "daily" | "weekly" | "monthly" | "yearly" | "all";

export type PeriodGranularity = "daily" | "weekly" | "monthly" | "yearly";

export type AppView = "dashboard" | "transactions" | "savings" | "analytics" | "cloud";

export interface Account {
  id: string;
  name: string;
  bankName?: string;
  accountType: AccountType;
  lastFour?: string;
  openingBalance: number;
  currency: CurrencyCode;
  details?: string;
}

export interface Category {
  id: string;
  name: string;
  flowType: FlowType;
  monthlyBudget?: number;
  bankName?: string;
  defaultAccountId?: string;
  details?: string;
}

export interface Transaction {
  id: string;
  accountId: string;
  categoryName: string;
  flowType: FlowType;
  amount: number;
  currency: CurrencyCode;
  title: string;
  bankName?: string;
  notes?: string;
  occurredOn: string; // YYYY-MM-DD
  createdAt: string;
}

export interface FixedDeposit {
  id: string;
  bankName: string;
  fdNumber?: string;
  principal: number;
  interestRate: number; // % p.a.
  compounding: CompoundingFrequency;
  startDate: string; // YYYY-MM-DD
  maturityDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  status: FDStatus;
  notes?: string;
}

export interface GoldHolding {
  id: string;
  label: string;
  form: GoldForm;
  purityKarat: GoldKarat;
  grams: number;
  purchasePricePerGram: number;
  totalCost: number;
  purchasedOn: string; // YYYY-MM-DD
  seller?: string;
  notes?: string;
}

export interface GoldRateSnapshot {
  date: string; // YYYY-MM-DD
  rate24k: number;
  rate22k: number;
  rate18k: number;
  spotUsdPerOz?: number;
  usdToInr?: number;
  marketLabel?: string;
  source: "live" | "manual";
}

export interface UserPreferences {
  displayName: string;
  subtitle: string;
  primaryCurrency: CurrencyCode;
  goldRate24kPerGram: number;
  goldRate22kPerGram: number;
  goldRate18kPerGram: number;
  goldRateSourceMode?: GoldRateSourceMode;
  goldNativeRegion?: GoldNativeRegion;
  goldRateCurrency?: CurrencyCode;
  goldDutyPremiumPercent?: number;
  goldCustomApiUrl?: string;
  goldApiKey?: string;
  goldMarketLabel?: string;
  goldSpotUsdPerOz?: number;
  usdToInrRate?: number;
  goldLastFetchedAt?: string;
  monthlySavingsGoal: number;
  lastPulseRating?: number; // 1-5
}

export type AuthProviderKind = "local" | "google" | "email";

export interface UserProfile {
  id: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  provider: AuthProviderKind;
  supabaseUserId?: string;
  createdAt: string;
  lastActiveAt: string;
}

export interface FinanceState {
  preferences: UserPreferences;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  fixedDeposits: FixedDeposit[];
  goldHoldings: GoldHolding[];
  goldRateHistory: GoldRateSnapshot[];
}
