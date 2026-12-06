import type { AuthProviderKind, FinanceState, UserProfile } from "@/types/finance";

export interface ProfilesRegistry {
  activeProfileId: string;
  profiles: UserProfile[];
}

export function isFinanceStateEmpty(state: FinanceState): boolean {
  return (
    state.transactions.length === 0 &&
    state.fixedDeposits.length === 0 &&
    state.goldHoldings.length === 0
  );
}

/**
 * Links or creates a UserProfile for an authenticated Google / Email Supabase user.
 * Ensures multiple Google accounts each retain their own isolated local vault & metadata.
 */
export function upsertAuthenticatedProfile(
  registry: ProfilesRegistry,
  currentState: FinanceState,
  authInfo: {
    supabaseUserId: string;
    email?: string;
    displayName: string;
    avatarUrl?: string;
    provider: AuthProviderKind;
  },
  generateId: () => string
): { registry: ProfilesRegistry; switchedToNewEmptyVault: boolean } {
  const now = new Date().toISOString();
  const normalizedEmail = authInfo.email?.trim().toLowerCase();

  const existing = registry.profiles.find(
    (p) =>
      p.supabaseUserId === authInfo.supabaseUserId ||
      (normalizedEmail && p.email?.trim().toLowerCase() === normalizedEmail)
  );

  if (existing) {
    const updatedProfiles = registry.profiles.map((p) =>
      p.id === existing.id
        ? {
            ...p,
            displayName: authInfo.displayName || p.displayName,
            email: authInfo.email ?? p.email,
            avatarUrl: authInfo.avatarUrl ?? p.avatarUrl,
            provider: authInfo.provider,
            supabaseUserId: authInfo.supabaseUserId,
            lastActiveAt: now,
          }
        : p
    );
    return {
      registry: { activeProfileId: existing.id, profiles: updatedProfiles },
      switchedToNewEmptyVault: false,
    };
  }

  const currentProfile = registry.profiles.find(
    (p) => p.id === registry.activeProfileId
  );

  // If the current active profile is a fresh unlinked local profile with no data yet, link it cleanly
  if (
    currentProfile &&
    currentProfile.provider === "local" &&
    !currentProfile.supabaseUserId &&
    isFinanceStateEmpty(currentState)
  ) {
    const updatedProfiles = registry.profiles.map((p) =>
      p.id === currentProfile.id
        ? {
            ...p,
            displayName: authInfo.displayName || p.displayName,
            email: authInfo.email,
            avatarUrl: authInfo.avatarUrl,
            provider: authInfo.provider,
            supabaseUserId: authInfo.supabaseUserId,
            lastActiveAt: now,
          }
        : p
    );
    return {
      registry: { activeProfileId: currentProfile.id, profiles: updatedProfiles },
      switchedToNewEmptyVault: false,
    };
  }

  const newProfile: UserProfile = {
    id: generateId(),
    displayName: authInfo.displayName,
    email: authInfo.email,
    avatarUrl: authInfo.avatarUrl,
    provider: authInfo.provider,
    supabaseUserId: authInfo.supabaseUserId,
    createdAt: now,
    lastActiveAt: now,
  };

  return {
    registry: {
      activeProfileId: newProfile.id,
      profiles: [...registry.profiles, newProfile],
    },
    switchedToNewEmptyVault: true,
  };
}
