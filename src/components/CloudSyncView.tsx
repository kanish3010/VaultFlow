"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Download,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { exportFullBackupJson } from "@/lib/export-utils";
import type { AccountType, CurrencyCode } from "@/types/finance";

export function CloudSyncView() {
  const {
    state,
    profiles,
    activeProfile,
    user,
    hasCloudConfig,
    syncStatus,
    syncError,
    lastSyncedAt,
    addUserProfile,
    switchUserProfile,
    removeUserProfile,
    configureCloud,
    disconnectCloudConfig,
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
    signOutCloud,
    syncNow,
    addAccount,
    updateAccount,
    deleteAccount,
    updatePreferences,
    resetToSampleData,
    clearAllData,
  } = useFinance();

  const [sbUrl, setSbUrl] = useState("");
  const [sbKey, setSbKey] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileEmail, setNewProfileEmail] = useState("");

  const [accName, setAccName] = useState("");
  const [accBankName, setAccBankName] = useState("");
  const [accType, setAccType] = useState<AccountType>("bank");
  const [accLastFour, setAccLastFour] = useState("");
  const [accOpening, setAccOpening] = useState("0");

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim() && !accBankName.trim()) return;
    addAccount({
      name: accName.trim() || accBankName.trim(),
      bankName: accBankName.trim() || undefined,
      accountType: accType,
      lastFour: accLastFour.trim() || undefined,
      openingBalance: Number(accOpening) || 0,
      currency: state.preferences.primaryCurrency,
    });
    setAccName("");
    setAccBankName("");
    setAccLastFour("");
    setAccOpening("0");
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrl.trim() || !sbKey.trim()) return;
    configureCloud(sbUrl, sbKey);
    setSbUrl("");
    setSbKey("");
  };

  const handleAuth = async (mode: "signin" | "signup") => {
    setAuthErr(null);
    setAuthMsg(null);
    setBusy(true);
    try {
      if (mode === "signin") {
        await signInWithPassword(email, password);
        setAuthMsg("Signed in and synced from Supabase.");
      } else {
        const msg = await signUpWithPassword(email, password);
        setAuthMsg(msg);
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthErr(null);
    setAuthMsg(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthErr(
        err instanceof Error ? err.message : "Google Sign-In could not start"
      );
      setBusy(false);
    }
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    addUserProfile({
      displayName: newProfileName.trim(),
      email: newProfileEmail.trim() || undefined,
      provider: newProfileEmail.trim() ? "google" : "local",
    });
    setNewProfileName("");
    setNewProfileEmail("");
  };

  return (
    <div className="space-y-4">
      {/* Multi-User & Google Accounts Switcher */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Connected User Accounts &amp; Google Sign-In
            </h2>
            <p className="text-xs text-ink-muted">
              Connect multiple Google or local user vaults — each user keeps separate
              banks, transactions, FDs, and gold
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="px-4 py-2 rounded-full bg-ink text-white text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition disabled:opacity-50"
          >
            <span className="w-4 h-4 rounded-full bg-white text-ink text-[10px] font-bold flex items-center justify-center">
              G
            </span>
            {user ? "Add Another Google Account" : "Continue with Google"}
          </button>
        </div>

        {authErr && <p className="text-xs text-accent font-medium">{authErr}</p>}
        {authMsg && <p className="text-xs text-ink font-medium">{authMsg}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {profiles.map((prof) => {
            const isActive = prof.id === activeProfile.id;
            return (
              <div
                key={prof.id}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 transition ${
                  isActive
                    ? "bg-subtle border-accent"
                    : "bg-subtle/60 border-border"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {prof.avatarUrl ? (
                    <img
                      src={prof.avatarUrl}
                      alt={prof.displayName}
                      className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-accent-pale text-accent flex items-center justify-center text-xs font-bold shrink-0">
                      {prof.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-ink truncate">
                        {prof.displayName}
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[9px] font-medium text-ink-muted capitalize">
                        {prof.provider}
                      </span>
                    </div>
                    <p className="text-[10px] text-ink-muted truncate">
                      {prof.email || "Separate offline/cloud vault"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isActive ? (
                    <span className="px-2.5 py-1 rounded-full bg-ink text-white text-[10px] font-semibold">
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchUserProfile(prof.id)}
                      className="px-2.5 py-1 rounded-full bg-surface border border-border text-[10px] font-semibold text-ink hover:border-accent transition"
                    >
                      Switch
                    </button>
                  )}
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeUserProfile(prof.id)}
                      className="w-7 h-7 rounded-full hover:bg-surface flex items-center justify-center text-ink-muted hover:text-accent transition"
                      aria-label={`Remove ${prof.displayName}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Additional User Account / Google Email Profile Locally */}
        <form
          onSubmit={handleCreateProfile}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-border/70"
        >
          <input
            type="text"
            required
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            placeholder="User / Profile name (e.g. Family, Work)"
            className="rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
          />
          <input
            type="email"
            value={newProfileEmail}
            onChange={(e) => setNewProfileEmail(e.target.value)}
            placeholder="Google / Gmail address (optional)"
            className="sm:col-span-2 rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="rounded-full bg-accent text-white text-xs font-semibold px-4 py-2 inline-flex items-center justify-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add User Account
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cloud Sync & Supabase Auth */}
        <div className="lg:col-span-7 bg-surface rounded-bento border border-border shadow-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent-pale flex items-center justify-center text-accent">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Supabase Cloud Sync
                </h2>
                <p className="text-xs text-ink-muted">
                  Sync transactions, Bank FDs, and Gold across browser & mobile
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-subtle border border-border text-[11px] font-medium text-ink capitalize">
              {syncStatus}
              {lastSyncedAt ? ` · ${lastSyncedAt}` : ""}
            </span>
          </div>

          {!hasCloudConfig ? (
            <form onSubmit={handleSaveConfig} className="space-y-3 pt-2">
              <p className="text-xs text-ink-muted leading-relaxed">
                Currently running in <strong>Local-First Mode</strong> (all data is
                safely persisted in device storage). To enable live{" "}
                <strong>Google Sign-In</strong> &amp; cloud sync across devices, paste
                your Supabase Project URL &amp; Anon Key below (and enable{" "}
                <strong>Google</strong> under{" "}
                <em>Authentication → Providers</em> in Supabase with redirect URL{" "}
                <code className="px-1.5 py-0.5 rounded bg-subtle border border-border">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}`
                    : "http://localhost:3000"}
                </code>
                ).
              </p>
              <input
                type="url"
                required
                value={sbUrl}
                onChange={(e) => setSbUrl(e.target.value)}
                placeholder="https://your-project.supabase.co"
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-xs text-ink focus:outline-none focus:border-accent"
              />
              <input
                type="text"
                required
                value={sbKey}
                onChange={(e) => setSbKey(e.target.value)}
                placeholder="Supabase anon public key"
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-xs text-ink focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-ink text-white text-xs font-semibold"
              >
                Connect Supabase Project
              </button>
            </form>
          ) : !user ? (
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-xs text-ink focus:outline-none focus:border-accent"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-xs text-ink focus:outline-none focus:border-accent"
                />
              </div>

              {authErr && <p className="text-xs text-accent font-medium">{authErr}</p>}
              {authMsg && <p className="text-xs text-ink font-medium">{authMsg}</p>}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAuth("signin")}
                  className="px-5 py-2.5 rounded-full bg-accent text-white text-xs font-semibold disabled:opacity-50"
                >
                  Sign In &amp; Sync
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAuth("signup")}
                  className="px-5 py-2.5 rounded-full bg-ink text-white text-xs font-semibold disabled:opacity-50"
                >
                  Create Cloud Account
                </button>
                <button
                  type="button"
                  onClick={disconnectCloudConfig}
                  className="px-4 py-2.5 rounded-full bg-subtle border border-border text-xs text-ink-muted hover:text-ink"
                >
                  Reset Cloud Keys
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="rounded-2xl bg-subtle border border-border p-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-accent" />
                  <span className="text-xs font-medium text-ink">
                    Signed in as {user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={signOutCloud}
                  className="text-xs text-ink-muted hover:text-accent"
                >
                  Sign out
                </button>
              </div>

              {syncError && (
                <p className="text-xs text-accent font-medium">{syncError}</p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => syncNow("push")}
                  className="px-4 py-2 rounded-full bg-accent text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Push Local → Cloud
                </button>
                <button
                  type="button"
                  onClick={() => syncNow("pull")}
                  className="px-4 py-2 rounded-full bg-ink text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Pull Cloud → Local
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Preferences & Local Vault Controls */}
        <div className="lg:col-span-5 bg-surface rounded-bento border border-border shadow-card p-5 space-y-4">
          <h3 className="text-base font-semibold text-ink">
            Profile &amp; Vault Preferences
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={state.preferences.displayName}
                onChange={(e) =>
                  updatePreferences({ displayName: e.target.value })
                }
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-[11px] text-ink-muted mb-1">
                Primary Display Currency
              </label>
              <select
                value={state.preferences.primaryCurrency}
                onChange={(e) =>
                  updatePreferences({
                    primaryCurrency: e.target.value as CurrencyCode,
                  })
                }
                className="w-full rounded-2xl bg-subtle border border-border px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="AED">AED</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] text-ink-muted mb-1">
                Monthly Savings Target
              </label>
              <input
                type="number"
                value={state.preferences.monthlySavingsGoal}
                onChange={(e) =>
                  updatePreferences({
                    monthlySavingsGoal: Number(e.target.value) || 0,
                  })
                }
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-border/70">
            <button
              type="button"
              onClick={() => exportFullBackupJson(state)}
              className="px-3.5 py-2 rounded-full bg-subtle border border-border text-xs font-medium text-ink inline-flex items-center gap-1.5 hover:border-ink"
            >
              <Download className="w-3.5 h-3.5" />
              Backup JSON
            </button>
            <button
              type="button"
              onClick={resetToSampleData}
              className="px-3.5 py-2 rounded-full bg-subtle border border-border text-xs font-medium text-ink inline-flex items-center gap-1.5 hover:border-ink"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load Sample Data
            </button>
            <button
              type="button"
              onClick={clearAllData}
              className="px-3.5 py-2 rounded-full bg-subtle border border-border text-xs font-medium text-accent inline-flex items-center gap-1.5 hover:border-accent"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset All to Zero
            </button>
          </div>
        </div>
      </div>

      {/* Accounts Management Card */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-ink">Accounts &amp; Opening Balances</h3>
          <p className="text-xs text-ink-muted">
            Add your own bank accounts, UPI wallets, cards, or cash vaults
          </p>
        </div>

        <form onSubmit={handleAddAccount} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            value={accBankName}
            onChange={(e) => setAccBankName(e.target.value)}
            placeholder="Bank name (e.g. HDFC Bank)"
            className="sm:col-span-2 rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
          />
          <input
            type="text"
            required
            value={accName}
            onChange={(e) => setAccName(e.target.value)}
            placeholder="Vault label (e.g. Primary Bank)"
            className="rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
          />
          <select
            value={accType}
            onChange={(e) => setAccType(e.target.value as AccountType)}
            className="rounded-2xl bg-subtle border border-border px-3 py-2 text-xs text-ink focus:outline-none focus:border-accent"
          >
            <option value="bank">Bank</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="wallet">Wallet</option>
          </select>
          <input
            type="number"
            step="0.01"
            value={accOpening}
            onChange={(e) => setAccOpening(e.target.value)}
            placeholder="Opening balance"
            className="rounded-2xl bg-subtle border border-border px-3.5 py-2 text-xs text-ink focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="rounded-full bg-ink text-white text-xs font-semibold px-4 py-2 hover:opacity-90 transition"
          >
            Add Account
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {state.accounts.map((acc) => (
            <div
              key={acc.id}
              className="flex items-start justify-between gap-2 px-3.5 py-3 rounded-2xl bg-subtle border border-border text-xs"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <input
                  type="text"
                  value={acc.bankName ?? ""}
                  onChange={(e) =>
                    updateAccount(acc.id, { bankName: e.target.value || undefined })
                  }
                  placeholder="Add bank name (e.g. HDFC Bank)"
                  aria-label={`Bank name for ${acc.name}`}
                  className="w-full rounded-xl bg-surface border border-border px-2.5 py-1 text-[11px] font-semibold text-ink focus:outline-none focus:border-accent"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={acc.name}
                    onChange={(e) =>
                      updateAccount(acc.id, { name: e.target.value })
                    }
                    aria-label={`Account name for ${acc.name}`}
                    className="flex-1 bg-transparent font-medium text-ink focus:outline-none focus:text-accent min-w-0"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={acc.lastFour ?? ""}
                    onChange={(e) =>
                      updateAccount(acc.id, { lastFour: e.target.value || undefined })
                    }
                    placeholder="Last 4"
                    aria-label={`Last 4 digits for ${acc.name}`}
                    className="w-16 rounded-full bg-surface border border-border px-2 py-0.5 text-[10px] text-ink text-center focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <span className="capitalize">{acc.accountType}</span>
                  <span>· Opening:</span>
                  <input
                    type="number"
                    step="0.01"
                    value={acc.openingBalance}
                    onChange={(e) =>
                      updateAccount(acc.id, {
                        openingBalance: Number(e.target.value) || 0,
                      })
                    }
                    aria-label={`Opening balance for ${acc.name}`}
                    className="w-24 rounded-full bg-surface border border-border px-2 py-0.5 text-[11px] font-semibold text-ink focus:outline-none focus:border-accent"
                  />
                  <span>{acc.currency}</span>
                </div>
                <input
                  type="text"
                  value={acc.details ?? ""}
                  onChange={(e) =>
                    updateAccount(acc.id, { details: e.target.value || undefined })
                  }
                  placeholder="Details (Branch, IFSC, UPI ID...)"
                  aria-label={`Details for ${acc.name}`}
                  className="w-full rounded-xl bg-surface border border-border px-2.5 py-1 text-[11px] text-ink focus:outline-none focus:border-accent"
                />
              </div>
              {state.accounts.length > 1 && (
                <button
                  type="button"
                  onClick={() => deleteAccount(acc.id)}
                  className="text-ink-muted hover:text-accent shrink-0 pt-1"
                  aria-label={`Remove ${acc.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Mobile App (PWA & Capacitor) Readiness Card */}
      <div className="bg-surface rounded-bento border border-border shadow-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-ink text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Web Browser, Installable PWA &amp; Native Mobile (Capacitor)
            </h3>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              Install directly from Chrome/Safari via &quot;Add to Home Screen&quot;, or wrap the
              static build (<code className="px-1 bg-subtle rounded">out/</code>) for
              Android &amp; iOS using{" "}
              <code className="px-1 bg-subtle rounded">npx cap add android</code> /{" "}
              <code className="px-1 bg-subtle rounded">npm run cap:sync</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
