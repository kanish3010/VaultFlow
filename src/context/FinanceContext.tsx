"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import type {
  Account,
  AuthProviderKind,
  Category,
  CurrencyCode,
  FDStatus,
  FinanceState,
  FixedDeposit,
  GoldHolding,
  GoldNativeRegion,
  GoldRateSnapshot,
  GoldRateSourceMode,
  Transaction,
  UserPreferences,
  UserProfile,
} from "@/types/finance";
import { createEmptyState, createSeedState } from "@/lib/seed-data";
import { getLocalDateIso } from "@/lib/finance-math";
import {
  fetchLiveGoldRates,
  resolveNativeMarketPreset,
} from "@/lib/gold-api";
import {
  type ProfilesRegistry,
  upsertAuthenticatedProfile,
} from "@/lib/profiles";
import {
  clearRuntimeSupabaseConfig,
  getSupabaseClient,
  getSupabaseConfig,
  pullStateFromCloud,
  pushStateToCloud,
  saveRuntimeSupabaseConfig,
} from "@/lib/supabase";

const STORAGE_KEY = "vaultflow_state_v2";
const LEGACY_STORAGE_KEY = "vaultflow_state_v1";
const PROFILES_REGISTRY_KEY = "vaultflow_profiles_v1";

function profileStateStorageKey(profileId: string): string {
  return `vaultflow_state_profile_${profileId}`;
}

function normalizeLoadedState(parsed: Partial<FinanceState> | null): FinanceState {
  const base = createEmptyState();
  if (!parsed || !parsed.preferences || !Array.isArray(parsed.transactions)) {
    return base;
  }
  return {
    ...base,
    ...parsed,
    preferences: {
      ...base.preferences,
      ...parsed.preferences,
      goldRate18kPerGram:
        parsed.preferences.goldRate18kPerGram ??
        Math.round((parsed.preferences.goldRate24kPerGram || 7920) * 0.75),
    },
    goldRateHistory: Array.isArray(parsed.goldRateHistory)
      ? parsed.goldRateHistory
      : [],
  };
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export type CloudSyncStatus = "local" | "syncing" | "synced" | "error";

interface FinanceContextValue {
  state: FinanceState;
  hydrated: boolean;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  user: User | null;
  hasCloudConfig: boolean;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  goldFetching: boolean;
  goldFetchError: string | null;
  addUserProfile: (input: {
    displayName: string;
    email?: string;
    provider?: AuthProviderKind;
  }) => void;
  switchUserProfile: (profileId: string) => void;
  removeUserProfile: (profileId: string) => void;
  refreshLiveGoldRates: (overrides?: {
    mode?: GoldRateSourceMode;
    region?: GoldNativeRegion;
    currency?: CurrencyCode;
    dutyPremiumPercent?: number;
    customEndpointUrl?: string;
    goldApiKey?: string;
  }) => Promise<void>;
  recordGoldSnapshot: (snapshot: Omit<GoldRateSnapshot, "date"> & { date?: string }) => void;
  addTransaction: (tx: Omit<Transaction, "id" | "createdAt">) => void;
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, "id" | "createdAt">>) => void;
  deleteTransaction: (id: string) => void;
  addFixedDeposit: (fd: Omit<FixedDeposit, "id">) => void;
  updateFixedDeposit: (id: string, patch: Partial<Omit<FixedDeposit, "id">>) => void;
  updateFixedDepositStatus: (id: string, status: FDStatus) => void;
  deleteFixedDeposit: (id: string) => void;
  addGoldHolding: (holding: Omit<GoldHolding, "id">) => void;
  updateGoldHolding: (id: string, patch: Partial<Omit<GoldHolding, "id">>) => void;
  deleteGoldHolding: (id: string) => void;
  addCategory: (category: Omit<Category, "id">) => void;
  updateCategory: (id: string, patch: Partial<Omit<Category, "id">>) => void;
  deleteCategory: (id: string) => void;
  addAccount: (account: Omit<Account, "id">) => void;
  updateAccount: (id: string, patch: Partial<Omit<Account, "id">>) => void;
  deleteAccount: (id: string) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetToSampleData: () => void;
  clearAllData: () => void;
  configureCloud: (url: string, anonKey: string) => void;
  disconnectCloudConfig: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string) => Promise<string>;
  signOutCloud: () => Promise<void>;
  syncNow: (direction?: "push" | "pull") => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

const FALLBACK_PROFILE: UserProfile = {
  id: "profile-primary",
  displayName: "Personal",
  provider: "local",
  createdAt: "2026-11-28T00:00:00.000Z",
  lastActiveAt: "2026-11-28T00:00:00.000Z",
};

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinanceState>(() => createEmptyState());
  const [registry, setRegistry] = useState<ProfilesRegistry>({
    activeProfileId: FALLBACK_PROFILE.id,
    profiles: [FALLBACK_PROFILE],
  });
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [hasCloudConfig, setHasCloudConfig] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>("local");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [goldFetching, setGoldFetching] = useState(false);
  const [goldFetchError, setGoldFetchError] = useState<string | null>(null);
  const stateRef = useRef<FinanceState>(state);
  stateRef.current = state;

  // Hydrate multi-profile registry & active profile state from localStorage
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      const rawRegistry = window.localStorage.getItem(PROFILES_REGISTRY_KEY);
      if (rawRegistry) {
        const parsedReg = JSON.parse(rawRegistry) as ProfilesRegistry;
        if (parsedReg && Array.isArray(parsedReg.profiles) && parsedReg.profiles.length > 0) {
          const activeId = parsedReg.profiles.some(
            (p) => p.id === parsedReg.activeProfileId
          )
            ? parsedReg.activeProfileId
            : parsedReg.profiles[0].id;
          setRegistry({ activeProfileId: activeId, profiles: parsedReg.profiles });
          const rawProfileState = window.localStorage.getItem(
            profileStateStorageKey(activeId)
          );
          if (rawProfileState) {
            setState(normalizeLoadedState(JSON.parse(rawProfileState) as FinanceState));
          }
          setHasCloudConfig(Boolean(getSupabaseConfig()));
          setHydrated(true);
          return;
        }
      }

      // First-time migration from single-vault STORAGE_KEY
      const rawLegacy = window.localStorage.getItem(STORAGE_KEY);
      const initialState = rawLegacy
        ? normalizeLoadedState(JSON.parse(rawLegacy) as FinanceState)
        : createEmptyState();
      const now = new Date().toISOString();
      const primaryProfile: UserProfile = {
        id: "profile-primary",
        displayName: initialState.preferences.displayName || "Personal",
        provider: "local",
        createdAt: now,
        lastActiveAt: now,
      };
      const initialRegistry: ProfilesRegistry = {
        activeProfileId: primaryProfile.id,
        profiles: [primaryProfile],
      };
      window.localStorage.setItem(
        profileStateStorageKey(primaryProfile.id),
        JSON.stringify(initialState)
      );
      window.localStorage.setItem(
        PROFILES_REGISTRY_KEY,
        JSON.stringify(initialRegistry)
      );
      setRegistry(initialRegistry);
      setState(initialState);
    } catch {
      // Fall back to empty pilot state
    }
    setHasCloudConfig(Boolean(getSupabaseConfig()));
    setHydrated(true);
  }, []);

  // Persist active profile state + registry whenever updated after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        profileStateStorageKey(registry.activeProfileId),
        JSON.stringify(state)
      );
      window.localStorage.setItem(PROFILES_REGISTRY_KEY, JSON.stringify(registry));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, registry, hydrated]);

  // Link or switch local profile when Supabase session user changes (e.g., Google OAuth redirect)
  const syncProfileWithAuthUser = useCallback(
    async (authUser: User) => {
      const provider: AuthProviderKind =
        authUser.app_metadata?.provider === "google" ? "google" : "email";
      const displayName =
        (authUser.user_metadata?.full_name as string | undefined) ||
        (authUser.user_metadata?.name as string | undefined) ||
        authUser.email?.split("@")[0] ||
        "Connected User";
      const avatarUrl =
        (authUser.user_metadata?.avatar_url as string | undefined) ||
        (authUser.user_metadata?.picture as string | undefined);

      let targetProfileId = "";
      let switchedToNewVault = false;

      setRegistry((prev) => {
        const res = upsertAuthenticatedProfile(
          prev,
          stateRef.current,
          {
            supabaseUserId: authUser.id,
            email: authUser.email,
            displayName,
            avatarUrl,
            provider,
          },
          newId
        );
        targetProfileId = res.registry.activeProfileId;
        switchedToNewVault = res.switchedToNewEmptyVault;
        return res.registry;
      });

      if (switchedToNewVault && targetProfileId) {
        const emptyVault = createEmptyState();
        emptyVault.preferences.displayName = displayName;
        emptyVault.preferences.subtitle =
          provider === "google" ? "Google Account" : "Cloud Synced";
        setState(emptyVault);
      } else if (targetProfileId) {
        const savedRaw = window.localStorage.getItem(
          profileStateStorageKey(targetProfileId)
        );
        if (savedRaw) {
          setState(normalizeLoadedState(JSON.parse(savedRaw) as FinanceState));
        }
      }

      const client = getSupabaseClient();
      if (client) {
        try {
          const pulled = await pullStateFromCloud(client, authUser.id);
          if (pulled) {
            setState((prev) => ({
              preferences: pulled.preferences ?? prev.preferences,
              accounts:
                pulled.accounts && pulled.accounts.length > 0
                  ? pulled.accounts
                  : prev.accounts,
              categories:
                pulled.categories && pulled.categories.length > 0
                  ? pulled.categories
                  : prev.categories,
              transactions: pulled.transactions ?? prev.transactions,
              fixedDeposits: pulled.fixedDeposits ?? prev.fixedDeposits,
              goldHoldings: pulled.goldHoldings ?? prev.goldHoldings,
              goldRateHistory: prev.goldRateHistory ?? [],
            }));
          }
          setSyncStatus("synced");
          setLastSyncedAt(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
        } catch {
          // Keep local vault if initial cloud pull fails
        }
      }
    },
    []
  );

  // Bind Supabase auth session listener
  const attachAuthListener = useCallback(() => {
    const client = getSupabaseClient();
    setHasCloudConfig(Boolean(client));
    if (!client) {
      setUser(null);
      setSyncStatus("local");
      return () => undefined;
    }

    client.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        syncProfileWithAuthUser(sessionUser);
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (!sessionUser) {
        setSyncStatus("local");
      } else if (event === "SIGNED_IN") {
        syncProfileWithAuthUser(sessionUser);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [syncProfileWithAuthUser]);

  useEffect(() => {
    if (!hydrated) return;
    return attachAuthListener();
  }, [hydrated, attachAuthListener]);

  const addTransaction = useCallback((tx: Omit<Transaction, "id" | "createdAt">) => {
    const entry: Transaction = {
      ...tx,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      transactions: [entry, ...prev.transactions],
    }));
  }, []);

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Omit<Transaction, "id" | "createdAt">>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === id ? { ...tx, ...patch } : tx
        ),
      }));
    },
    []
  );

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
  }, []);

  const addFixedDeposit = useCallback((fd: Omit<FixedDeposit, "id">) => {
    const entry: FixedDeposit = { ...fd, id: newId() };
    setState((prev) => ({
      ...prev,
      fixedDeposits: [entry, ...prev.fixedDeposits],
    }));
  }, []);

  const updateFixedDeposit = useCallback(
    (id: string, patch: Partial<Omit<FixedDeposit, "id">>) => {
      setState((prev) => ({
        ...prev,
        fixedDeposits: prev.fixedDeposits.map((fd) =>
          fd.id === id ? { ...fd, ...patch } : fd
        ),
      }));
    },
    []
  );

  const updateFixedDepositStatus = useCallback((id: string, status: FDStatus) => {
    setState((prev) => ({
      ...prev,
      fixedDeposits: prev.fixedDeposits.map((fd) =>
        fd.id === id ? { ...fd, status } : fd
      ),
    }));
  }, []);

  const deleteFixedDeposit = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fixedDeposits: prev.fixedDeposits.filter((fd) => fd.id !== id),
    }));
  }, []);

  const addGoldHolding = useCallback((holding: Omit<GoldHolding, "id">) => {
    const entry: GoldHolding = { ...holding, id: newId() };
    setState((prev) => ({
      ...prev,
      goldHoldings: [entry, ...prev.goldHoldings],
    }));
  }, []);

  const updateGoldHolding = useCallback(
    (id: string, patch: Partial<Omit<GoldHolding, "id">>) => {
      setState((prev) => ({
        ...prev,
        goldHoldings: prev.goldHoldings.map((g) =>
          g.id === id ? { ...g, ...patch } : g
        ),
      }));
    },
    []
  );

  const deleteGoldHolding = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      goldHoldings: prev.goldHoldings.filter((g) => g.id !== id),
    }));
  }, []);

  const addCategory = useCallback((category: Omit<Category, "id">) => {
    setState((prev) => {
      const exists = prev.categories.some(
        (c) =>
          c.name.toLowerCase() === category.name.trim().toLowerCase() &&
          c.flowType === category.flowType
      );
      if (exists) return prev;
      return {
        ...prev,
        categories: [...prev.categories, { ...category, id: newId(), name: category.name.trim() }],
      };
    });
  }, []);

  const updateCategory = useCallback(
    (id: string, patch: Partial<Omit<Category, "id">>) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      }));
    },
    []
  );

  const deleteCategory = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
    }));
  }, []);

  const addAccount = useCallback((account: Omit<Account, "id">) => {
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, { ...account, id: newId() }],
    }));
  }, []);

  const updateAccount = useCallback(
    (id: string, patch: Partial<Omit<Account, "id">>) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === id ? { ...a, ...patch } : a
        ),
      }));
    },
    []
  );

  const deleteAccount = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const recordGoldSnapshot = useCallback(
    (snapshot: Omit<GoldRateSnapshot, "date"> & { date?: string }) => {
      const date = snapshot.date ?? getLocalDateIso();
      setState((prev) => {
        const nextHistory = [
          ...(prev.goldRateHistory ?? []).filter((h) => h.date !== date),
          { ...snapshot, date },
        ]
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(-60);
        return {
          ...prev,
          goldRateHistory: nextHistory,
        };
      });
    },
    []
  );

  const refreshLiveGoldRates = useCallback(
    async (overrides?: {
      mode?: GoldRateSourceMode;
      region?: GoldNativeRegion;
      currency?: CurrencyCode;
      dutyPremiumPercent?: number;
      customEndpointUrl?: string;
      goldApiKey?: string;
    }) => {
      const mode: GoldRateSourceMode =
        overrides?.mode ??
        state.preferences.goldRateSourceMode ??
        "native_market";
      const region: GoldNativeRegion =
        overrides?.region ?? state.preferences.goldNativeRegion ?? "auto";
      const currency: CurrencyCode =
        overrides?.currency ?? state.preferences.primaryCurrency ?? "INR";
      const preset = resolveNativeMarketPreset(region, currency);
      const duty =
        overrides?.dutyPremiumPercent !== undefined
          ? overrides.dutyPremiumPercent
          : overrides?.region !== undefined
          ? preset.defaultDutyPercent
          : state.preferences.goldDutyPremiumPercent ??
            preset.defaultDutyPercent;
      const customEndpointUrl =
        overrides?.customEndpointUrl ?? state.preferences.goldCustomApiUrl;
      const goldApiKey = overrides?.goldApiKey ?? state.preferences.goldApiKey;

      setGoldFetching(true);
      setGoldFetchError(null);
      try {
        const quote = await fetchLiveGoldRates({
          mode,
          region,
          currency,
          dutyPremiumPercent: duty,
          customEndpointUrl,
          goldApiKey,
        });
        const today = getLocalDateIso();
        setState((prev) => {
          const nextHistory = [
            ...(prev.goldRateHistory ?? []).filter((h) => h.date !== today),
            {
              date: today,
              rate24k: quote.rate24kPerGram,
              rate22k: quote.rate22kPerGram,
              rate18k: quote.rate18kPerGram,
              spotUsdPerOz: quote.spotUsdPerOz,
              usdToInr: quote.fxRate ?? quote.usdToInr,
              marketLabel: quote.marketLabel,
              source: "live" as const,
            },
          ]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(-60);
          return {
            ...prev,
            preferences: {
              ...prev.preferences,
              goldRate24kPerGram: quote.rate24kPerGram,
              goldRate22kPerGram: quote.rate22kPerGram,
              goldRate18kPerGram: quote.rate18kPerGram,
              goldRateSourceMode: mode,
              goldNativeRegion: region,
              goldRateCurrency: quote.currency,
              goldDutyPremiumPercent: duty,
              goldCustomApiUrl: customEndpointUrl,
              goldApiKey,
              goldMarketLabel: quote.marketLabel,
              goldSpotUsdPerOz: quote.spotUsdPerOz,
              usdToInrRate: quote.fxRate ?? quote.usdToInr,
              goldLastFetchedAt: quote.fetchedAt,
            },
            goldRateHistory: nextHistory,
          };
        });
      } catch (err) {
        setGoldFetchError(
          err instanceof Error ? err.message : "Failed to fetch live gold rates"
        );
      } finally {
        setGoldFetching(false);
      }
    },
    [
      state.preferences.goldRateSourceMode,
      state.preferences.goldNativeRegion,
      state.preferences.primaryCurrency,
      state.preferences.goldDutyPremiumPercent,
      state.preferences.goldCustomApiUrl,
      state.preferences.goldApiKey,
    ]
  );

  // Auto-fetch live gold rate on mount (if stale > 30m) or when native currency changes
  useEffect(() => {
    if (!hydrated) return;
    const last = state.preferences.goldLastFetchedAt
      ? new Date(state.preferences.goldLastFetchedAt).getTime()
      : 0;
    const ageMs = Date.now() - last;
    const currencyChanged =
      state.preferences.goldRateCurrency !== undefined &&
      state.preferences.goldRateCurrency !== state.preferences.primaryCurrency;
    if (currencyChanged || !last || Number.isNaN(ageMs) || ageMs > 30 * 60 * 1000) {
      refreshLiveGoldRates({ currency: state.preferences.primaryCurrency });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.preferences.primaryCurrency]);

  const resetToSampleData = useCallback(() => {
    setState(createSeedState());
  }, []);

  const clearAllData = useCallback(() => {
    setState(createEmptyState());
  }, []);

  const configureCloud = useCallback(
    (url: string, anonKey: string) => {
      saveRuntimeSupabaseConfig({ url: url.trim(), anonKey: anonKey.trim() });
      setHasCloudConfig(true);
      setSyncError(null);
      attachAuthListener();
    },
    [attachAuthListener]
  );

  const disconnectCloudConfig = useCallback(() => {
    clearRuntimeSupabaseConfig();
    setUser(null);
    setHasCloudConfig(Boolean(getSupabaseConfig()));
    setSyncStatus("local");
    setSyncError(null);
  }, []);

  const syncNow = useCallback(
    async (direction: "push" | "pull" = "push") => {
      const client = getSupabaseClient();
      if (!client || !user) {
        setSyncStatus("local");
        return;
      }
      setSyncStatus("syncing");
      setSyncError(null);
      try {
        if (direction === "pull") {
          const pulled = await pullStateFromCloud(client, user.id);
          if (pulled) {
            setState((prev) => ({
              preferences: pulled.preferences ?? prev.preferences,
              accounts: pulled.accounts && pulled.accounts.length > 0 ? pulled.accounts : prev.accounts,
              categories:
                pulled.categories && pulled.categories.length > 0
                  ? pulled.categories
                  : prev.categories,
              transactions: pulled.transactions ?? prev.transactions,
              fixedDeposits: pulled.fixedDeposits ?? prev.fixedDeposits,
              goldHoldings: pulled.goldHoldings ?? prev.goldHoldings,
              goldRateHistory: prev.goldRateHistory ?? [],
            }));
          }
        } else {
          const normalized = await pushStateToCloud(client, user.id, state);
          setState(normalized);
        }
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      } catch (err) {
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : "Cloud sync failed");
      }
    },
    [user, state]
  );

  const addUserProfile = useCallback(
    (input: { displayName: string; email?: string; provider?: AuthProviderKind }) => {
      const name = input.displayName.trim() || "Personal Vault";
      const email = input.email?.trim() || undefined;
      const provider: AuthProviderKind =
        input.provider ?? (email ? "google" : "local");
      const now = new Date().toISOString();
      const id = `profile-${newId()}`;

      // Save current active profile before switching
      try {
        window.localStorage.setItem(
          profileStateStorageKey(registry.activeProfileId),
          JSON.stringify(stateRef.current)
        );
      } catch {
        // Ignore quota errors
      }

      const nextState = createEmptyState();
      nextState.preferences.displayName = name;
      nextState.preferences.subtitle =
        provider === "google" ? "Google Account" : "User Vault";

      const newProfile: UserProfile = {
        id,
        displayName: name,
        email,
        provider,
        createdAt: now,
        lastActiveAt: now,
      };

      try {
        window.localStorage.setItem(
          profileStateStorageKey(id),
          JSON.stringify(nextState)
        );
      } catch {
        // Ignore quota errors
      }

      setRegistry((prev) => ({
        activeProfileId: id,
        profiles: [...prev.profiles, newProfile],
      }));
      setState(nextState);
    },
    [registry.activeProfileId]
  );

  const switchUserProfile = useCallback(
    (profileId: string) => {
      if (profileId === registry.activeProfileId) return;
      const target = registry.profiles.find((p) => p.id === profileId);
      if (!target) return;

      // Persist outgoing vault first
      try {
        window.localStorage.setItem(
          profileStateStorageKey(registry.activeProfileId),
          JSON.stringify(stateRef.current)
        );
      } catch {
        // Ignore quota errors
      }

      let nextState = createEmptyState();
      try {
        const raw = window.localStorage.getItem(profileStateStorageKey(profileId));
        if (raw) {
          nextState = normalizeLoadedState(JSON.parse(raw) as FinanceState);
        } else {
          nextState.preferences.displayName = target.displayName;
        }
      } catch {
        nextState.preferences.displayName = target.displayName;
      }

      const now = new Date().toISOString();
      setRegistry((prev) => ({
        activeProfileId: profileId,
        profiles: prev.profiles.map((p) =>
          p.id === profileId ? { ...p, lastActiveAt: now } : p
        ),
      }));
      setState(nextState);
    },
    [registry.activeProfileId, registry.profiles]
  );

  const removeUserProfile = useCallback(
    (profileId: string) => {
      if (registry.profiles.length <= 1) return;
      const remaining = registry.profiles.filter((p) => p.id !== profileId);
      const nextActive =
        registry.activeProfileId === profileId
          ? remaining[0].id
          : registry.activeProfileId;

      try {
        window.localStorage.removeItem(profileStateStorageKey(profileId));
      } catch {
        // Ignore
      }

      if (nextActive !== registry.activeProfileId) {
        try {
          const raw = window.localStorage.getItem(profileStateStorageKey(nextActive));
          if (raw) {
            setState(normalizeLoadedState(JSON.parse(raw) as FinanceState));
          } else {
            setState(createEmptyState());
          }
        } catch {
          setState(createEmptyState());
        }
      }

      setRegistry({
        activeProfileId: nextActive,
        profiles: remaining,
      });
    },
    [registry.activeProfileId, registry.profiles]
  );

  const signInWithGoogle = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error(
        "Configure your Supabase Project URL & Anon Key first to connect live Google OAuth."
      );
    }
    setSyncError(null);
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}${basePath}` : undefined;
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
          access_type: "offline",
        },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      const client = getSupabaseClient();
      if (!client) throw new Error("Supabase URL and Anon Key are not configured.");
      setSyncError(null);
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      setUser(data.user);
      if (data.user) {
        const pulled = await pullStateFromCloud(client, data.user.id);
        if (pulled) {
          setState((prev) => ({
            preferences: pulled.preferences ?? prev.preferences,
            accounts: pulled.accounts && pulled.accounts.length > 0 ? pulled.accounts : prev.accounts,
            categories:
              pulled.categories && pulled.categories.length > 0
                ? pulled.categories
                : prev.categories,
            transactions: pulled.transactions ?? prev.transactions,
            fixedDeposits: pulled.fixedDeposits ?? prev.fixedDeposits,
            goldHoldings: pulled.goldHoldings ?? prev.goldHoldings,
            goldRateHistory: prev.goldRateHistory ?? [],
          }));
        }
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    },
    []
  );

  const signUpWithPassword = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) throw new Error("Supabase URL and Anon Key are not configured.");
    setSyncError(null);
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) throw new Error(error.message);
    if (data.user && data.session) {
      setUser(data.user);
      return "Account created and signed in.";
    }
    return "Verification email sent. Confirm your email, then sign in to sync.";
  }, []);

  const signOutCloud = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setUser(null);
    setSyncStatus("local");
  }, []);

  const activeProfile =
    registry.profiles.find((p) => p.id === registry.activeProfileId) ??
    registry.profiles[0] ??
    FALLBACK_PROFILE;

  return (
    <FinanceContext.Provider
      value={{
        state,
        hydrated,
        profiles: registry.profiles,
        activeProfile,
        user,
        hasCloudConfig,
        syncStatus,
        syncError,
        lastSyncedAt,
        goldFetching,
        goldFetchError,
        addUserProfile,
        switchUserProfile,
        removeUserProfile,
        refreshLiveGoldRates,
        recordGoldSnapshot,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addFixedDeposit,
        updateFixedDeposit,
        updateFixedDepositStatus,
        deleteFixedDeposit,
        addGoldHolding,
        updateGoldHolding,
        deleteGoldHolding,
        addCategory,
        updateCategory,
        deleteCategory,
        addAccount,
        updateAccount,
        deleteAccount,
        updatePreferences,
        resetToSampleData,
        clearAllData,
        configureCloud,
        disconnectCloudConfig,
        signInWithGoogle,
        signInWithPassword,
        signUpWithPassword,
        signOutCloud,
        syncNow,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider");
  }
  return ctx;
}
