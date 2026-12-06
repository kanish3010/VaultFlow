"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { getLocalDateIso } from "@/lib/finance-math";
import type {
  AccountType,
  CompoundingFrequency,
  CurrencyCode,
  FixedDeposit,
  FlowType,
  GoldForm,
  GoldHolding,
  GoldKarat,
  Transaction,
} from "@/types/finance";

export type EntryMode = "transaction" | "fd" | "gold";

export type EditEntryTarget =
  | { type: "transaction"; item: Transaction }
  | { type: "fd"; item: FixedDeposit }
  | { type: "gold"; item: GoldHolding };

interface QuickEntryModalProps {
  open: boolean;
  initialMode?: EntryMode;
  initialFlowType?: FlowType;
  editTarget?: EditEntryTarget | null;
  onClose: () => void;
}

export function QuickEntryModal({
  open,
  initialMode = "transaction",
  initialFlowType = "expense",
  editTarget = null,
  onClose,
}: QuickEntryModalProps) {
  const {
    state,
    addTransaction,
    updateTransaction,
    addFixedDeposit,
    updateFixedDeposit,
    addGoldHolding,
    updateGoldHolding,
    addCategory,
    addAccount,
  } = useFinance();

  const [mode, setMode] = useState<EntryMode>(initialMode);
  const [flowType, setFlowType] = useState<FlowType>(initialFlowType);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(
    state.preferences.primaryCurrency
  );
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? "");
  const [categoryName, setCategoryName] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [txBankName, setTxBankName] = useState("");
  const [showAddVaultInline, setShowAddVaultInline] = useState(false);
  const [newVaultBank, setNewVaultBank] = useState("");
  const [newVaultLabel, setNewVaultLabel] = useState("");
  const [newVaultType, setNewVaultType] = useState<AccountType>("bank");
  const [newVaultLast4, setNewVaultLast4] = useState("");
  const [occurredOn, setOccurredOn] = useState(() => getLocalDateIso());
  const [notes, setNotes] = useState("");

  // FD state
  const [bankName, setBankName] = useState("");
  const [fdNumber, setFdNumber] = useState("");
  const [fdPrincipal, setFdPrincipal] = useState("");
  const [fdRate, setFdRate] = useState("7.25");
  const [fdCompounding, setFdCompounding] =
    useState<CompoundingFrequency>("quarterly");
  const [fdStartDate, setFdStartDate] = useState(() => getLocalDateIso());
  const [fdMaturityDate, setFdMaturityDate] = useState("2027-11-28");

  // Gold state
  const [goldLabel, setGoldLabel] = useState("");
  const [goldForm, setGoldForm] = useState<GoldForm>("24k_coin");
  const [goldPurity, setGoldPurity] = useState<GoldKarat>(24);
  const [goldGrams, setGoldGrams] = useState("");
  const [goldRatePerGram, setGoldRatePerGram] = useState(
    String(state.preferences.goldRate24kPerGram)
  );
  const [goldTotalCost, setGoldTotalCost] = useState("");
  const [goldSeller, setGoldSeller] = useState("");
  const [goldDate, setGoldDate] = useState(() => getLocalDateIso());

  const isEditing = Boolean(editTarget);

  useEffect(() => {
    if (!open) return;

    if (editTarget?.type === "transaction") {
      const tx = editTarget.item;
      setMode("transaction");
      setFlowType(tx.flowType);
      setTitle(tx.title);
      setAmount(String(tx.amount));
      setCurrency(tx.currency);
      setAccountId(tx.accountId || state.accounts[0]?.id || "");
      setCategoryName(tx.categoryName);
      setCustomCategory("");
      setTxBankName(tx.bankName ?? "");
      setShowAddVaultInline(false);
      setOccurredOn(tx.occurredOn);
      setNotes(tx.notes ?? "");
      return;
    }

    if (editTarget?.type === "fd") {
      const fd = editTarget.item;
      setMode("fd");
      setBankName(fd.bankName);
      setFdNumber(fd.fdNumber ?? "");
      setFdPrincipal(String(fd.principal));
      setFdRate(String(fd.interestRate));
      setFdCompounding(fd.compounding);
      setFdStartDate(fd.startDate);
      setFdMaturityDate(fd.maturityDate);
      setCurrency(fd.currency);
      setNotes(fd.notes ?? "");
      return;
    }

    if (editTarget?.type === "gold") {
      const g = editTarget.item;
      setMode("gold");
      setGoldLabel(g.label);
      setGoldForm(g.form);
      setGoldPurity(g.purityKarat);
      setGoldGrams(String(g.grams));
      setGoldRatePerGram(String(g.purchasePricePerGram));
      setGoldTotalCost(String(g.totalCost));
      setGoldSeller(g.seller ?? "");
      setGoldDate(g.purchasedOn);
      setNotes(g.notes ?? "");
      return;
    }

    // Create mode reset
    setMode(initialMode);
    setFlowType(initialFlowType);
    setTitle("");
    setAmount("");
    setCustomCategory("");
    setTxBankName(state.accounts[0]?.bankName ?? "");
    setShowAddVaultInline(false);
    setNotes("");
    setOccurredOn(getLocalDateIso());
    setCurrency(state.preferences.primaryCurrency);
    setAccountId(state.accounts[0]?.id ?? "");
    const matchingCats = state.categories.filter(
      (c) => c.flowType === initialFlowType
    );
    setCategoryName(matchingCats[0]?.name ?? "");

    setBankName("");
    setFdNumber("");
    setFdPrincipal("");
    setFdRate("7.25");
    setFdCompounding("quarterly");
    setFdStartDate(getLocalDateIso());

    setGoldLabel("");
    setGoldForm("24k_coin");
    setGoldPurity(24);
    setGoldGrams("");
    setGoldRatePerGram(String(state.preferences.goldRate24kPerGram));
    setGoldTotalCost("");
    setGoldSeller("");
    setGoldDate(getLocalDateIso());
  }, [
    open,
    editTarget,
    initialMode,
    initialFlowType,
    state.accounts,
    state.categories,
    state.preferences.primaryCurrency,
    state.preferences.goldRate24kPerGram,
  ]);

  useEffect(() => {
    if (editTarget?.type === "transaction") return;
    const matchingCats = state.categories.filter((c) => c.flowType === flowType);
    if (!matchingCats.some((c) => c.name === categoryName)) {
      setCategoryName(matchingCats[0]?.name ?? "");
    }
  }, [flowType, state.categories, categoryName, editTarget]);

  if (!open) return null;

  const availableCategories = state.categories.filter(
    (c) => c.flowType === flowType
  );

  const handleSaveTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return;
    }

    let finalCategory = categoryName;
    if (customCategory.trim()) {
      finalCategory = customCategory.trim();
      addCategory({
        name: finalCategory,
        flowType,
        bankName: txBankName.trim() || undefined,
        defaultAccountId: accountId || undefined,
      });
    }

    const payload = {
      accountId: accountId || state.accounts[0]?.id || "",
      categoryName: finalCategory || "General",
      flowType,
      amount: numericAmount,
      currency,
      title: title.trim(),
      bankName: txBankName.trim() || undefined,
      notes: notes.trim() || undefined,
      occurredOn,
    };

    if (editTarget?.type === "transaction") {
      updateTransaction(editTarget.item.id, payload);
    } else {
      addTransaction(payload);
    }

    onClose();
  };

  const handleSaveFD = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = Number(fdPrincipal);
    const rate = Number(fdRate);
    if (!bankName.trim() || !Number.isFinite(principal) || principal <= 0) {
      return;
    }

    const payload = {
      bankName: bankName.trim(),
      fdNumber: fdNumber.trim() || undefined,
      principal,
      interestRate: Number.isFinite(rate) ? rate : 7.0,
      compounding: fdCompounding,
      startDate: fdStartDate,
      maturityDate: fdMaturityDate,
      currency,
      notes: notes.trim() || undefined,
    };

    if (editTarget?.type === "fd") {
      updateFixedDeposit(editTarget.item.id, payload);
    } else {
      addFixedDeposit({ ...payload, status: "active" });
    }
    onClose();
  };

  const handleSaveGold = (e: React.FormEvent) => {
    e.preventDefault();
    const grams = Number(goldGrams);
    const rate = Number(goldRatePerGram);
    const explicitCost = Number(goldTotalCost);
    const totalCost =
      Number.isFinite(explicitCost) && explicitCost > 0
        ? explicitCost
        : Math.round(grams * rate);

    if (
      !goldLabel.trim() ||
      !Number.isFinite(grams) ||
      grams <= 0 ||
      !Number.isFinite(rate) ||
      rate <= 0
    ) {
      return;
    }

    const payload = {
      label: goldLabel.trim(),
      form: goldForm,
      purityKarat: goldPurity,
      grams,
      purchasePricePerGram: rate,
      totalCost,
      purchasedOn: goldDate,
      seller: goldSeller.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    if (editTarget?.type === "gold") {
      updateGoldHolding(editTarget.item.id, payload);
    } else {
      addGoldHolding(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/35 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit entry" : "Record money flow"}
    >
      <div className="bg-surface w-full sm:max-w-lg rounded-t-3xl sm:rounded-bento border border-border shadow-soft p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {editTarget?.type === "transaction"
                ? "Edit Transaction"
                : editTarget?.type === "fd"
                ? "Edit Fixed Deposit"
                : editTarget?.type === "gold"
                ? "Edit Gold Purchase"
                : "Record Money Flow"}
            </h2>
            <p className="text-xs text-ink-muted">
              {isEditing
                ? "Update amount, dates, or category anytime"
                : "Log income, expenses, Bank FDs, or Gold purchases"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-subtle border border-border flex items-center justify-center text-ink hover:bg-border/60 transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher (only shown when creating a new record) */}
        {!isEditing && (
          <div className="grid grid-cols-3 gap-1.5 bg-subtle p-1 rounded-full border border-border mb-5">
            {(
              [
                { id: "transaction", label: "Transaction" },
                { id: "fd", label: "Bank FD" },
                { id: "gold", label: "Gold Buy" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`py-2 px-3 rounded-full text-xs font-medium transition ${
                  mode === tab.id
                    ? "bg-ink text-white shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {mode === "transaction" && (
          <form onSubmit={handleSaveTransaction} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              {(["income", "expense", "saving"] as const).map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => setFlowType(ft)}
                  className={`py-2 rounded-full text-xs font-medium capitalize border transition ${
                    flowType === ft
                      ? "bg-accent text-white border-accent"
                      : "bg-surface text-ink-muted border-border hover:text-ink"
                  }`}
                >
                  {ft}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-ink-muted mb-1">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Monthly Salary, Groceries, Mutual Fund"
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs text-ink-muted mb-1">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs text-ink-muted">Vault / Account</label>
                  <button
                    type="button"
                    onClick={() => setShowAddVaultInline((v) => !v)}
                    className="text-[10px] font-semibold text-accent hover:underline"
                  >
                    {showAddVaultInline ? "Close" : "+ Add Bank"}
                  </button>
                </div>
                <select
                  value={accountId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAccountId(nextId);
                    const acc = state.accounts.find((a) => a.id === nextId);
                    if (acc?.bankName && !txBankName) {
                      setTxBankName(acc.bankName);
                    }
                  }}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  {state.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bankName ? `${acc.bankName} — ${acc.name}` : acc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={occurredOn}
                  onChange={(e) => setOccurredOn(e.target.value)}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            {showAddVaultInline && (
              <div className="rounded-2xl bg-subtle border border-border p-3 space-y-2">
                <p className="text-[11px] font-semibold text-ink">
                  Quick Add Bank / Vault
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newVaultBank}
                    onChange={(e) => setNewVaultBank(e.target.value)}
                    placeholder="Bank name (e.g. HDFC Bank)"
                    className="rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    value={newVaultLabel}
                    onChange={(e) => setNewVaultLabel(e.target.value)}
                    placeholder="Label (e.g. Salary Acct)"
                    className="rounded-xl bg-surface border border-border px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newVaultType}
                    onChange={(e) => setNewVaultType(e.target.value as AccountType)}
                    className="rounded-xl bg-surface border border-border px-2.5 py-1.5 text-xs text-ink focus:outline-none"
                  >
                    <option value="bank">Bank</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="wallet">Wallet</option>
                  </select>
                  <input
                    type="text"
                    maxLength={8}
                    value={newVaultLast4}
                    onChange={(e) => setNewVaultLast4(e.target.value)}
                    placeholder="Last 4 digits"
                    className="rounded-xl bg-surface border border-border px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newVaultBank.trim() && !newVaultLabel.trim()) return;
                      addAccount({
                        name: newVaultLabel.trim() || newVaultBank.trim(),
                        bankName: newVaultBank.trim() || undefined,
                        accountType: newVaultType,
                        lastFour: newVaultLast4.trim() || undefined,
                        openingBalance: 0,
                        currency,
                      });
                      if (newVaultBank.trim()) setTxBankName(newVaultBank.trim());
                      setNewVaultBank("");
                      setNewVaultLabel("");
                      setNewVaultLast4("");
                      setShowAddVaultInline(false);
                    }}
                    className="rounded-full bg-ink text-white text-xs font-semibold px-3 py-1.5"
                  >
                    Save Bank
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Category</label>
                <select
                  value={categoryName}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setCategoryName(nextCat);
                    const catObj = availableCategories.find(
                      (c) => c.name === nextCat
                    );
                    if (catObj?.defaultAccountId) {
                      setAccountId(catObj.defaultAccountId);
                    }
                    if (catObj?.bankName) {
                      setTxBankName(catObj.bankName);
                    }
                  }}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.bankName ? `${cat.name} (${cat.bankName})` : cat.name}
                    </option>
                  ))}
                  {categoryName &&
                    !availableCategories.some((c) => c.name === categoryName) && (
                      <option value={categoryName}>{categoryName}</option>
                    )}
                </select>
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">
                  Or New Category
                </label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Optional custom label"
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">
                  Bank / Institution Name
                </label>
                <input
                  type="text"
                  value={txBankName}
                  onChange={(e) => setTxBankName(e.target.value)}
                  placeholder="e.g., HDFC Bank, SBI, ICICI"
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">
                  Category / Entry Details
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    availableCategories.find((c) => c.name === categoryName)
                      ?.details || "Merchant, reference, or note"
                  }
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-medium bg-subtle text-ink-muted hover:text-ink transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full text-xs font-semibold bg-accent text-white hover:opacity-95 transition"
              >
                {isEditing ? "Save Changes" : "Save Transaction"}
              </button>
            </div>
          </form>
        )}

        {mode === "fd" && (
          <form onSubmit={handleSaveFD} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Bank Name</label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g., HDFC Bank, SBI"
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">
                  FD Number (optional)
                </label>
                <input
                  type="text"
                  value={fdNumber}
                  onChange={(e) => setFdNumber(e.target.value)}
                  placeholder="FD-88201"
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Principal</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={fdPrincipal}
                  onChange={(e) => setFdPrincipal(e.target.value)}
                  placeholder="100000"
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Rate (% p.a.)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  required
                  value={fdRate}
                  onChange={(e) => setFdRate(e.target.value)}
                  className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Compounding</label>
                <select
                  value={fdCompounding}
                  onChange={(e) =>
                    setFdCompounding(e.target.value as CompoundingFrequency)
                  }
                  className="w-full rounded-2xl bg-subtle border border-border px-2.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  <option value="quarterly">Quarterly</option>
                  <option value="monthly">Monthly</option>
                  <option value="annually">Annually</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={fdStartDate}
                  onChange={(e) => setFdStartDate(e.target.value)}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Maturity Date</label>
                <input
                  type="date"
                  required
                  value={fdMaturityDate}
                  onChange={(e) => setFdMaturityDate(e.target.value)}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-medium bg-subtle text-ink-muted hover:text-ink transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full text-xs font-semibold bg-accent text-white hover:opacity-95 transition"
              >
                {isEditing ? "Save Changes" : "Save Fixed Deposit"}
              </button>
            </div>
          </form>
        )}

        {mode === "gold" && (
          <form onSubmit={handleSaveGold} className="space-y-3.5">
            <div>
              <label className="block text-xs text-ink-muted mb-1">Gold Purchase Label</label>
              <input
                type="text"
                required
                value={goldLabel}
                onChange={(e) => setGoldLabel(e.target.value)}
                placeholder="e.g., 24K Coin 5g, Digital Gold, SGB"
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Form</label>
                <select
                  value={goldForm}
                  onChange={(e) => {
                    const nextForm = e.target.value as GoldForm;
                    setGoldForm(nextForm);
                    if (nextForm === "22k_jewellery") {
                      setGoldPurity(22);
                      setGoldRatePerGram(String(state.preferences.goldRate22kPerGram));
                    } else if (nextForm === "18k_jewellery") {
                      setGoldPurity(18);
                      setGoldRatePerGram(String(state.preferences.goldRate18kPerGram));
                    } else {
                      setGoldPurity(24);
                      setGoldRatePerGram(String(state.preferences.goldRate24kPerGram));
                    }
                  }}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  <option value="24k_coin">24K Coin / Bar</option>
                  <option value="22k_jewellery">22K Jewellery</option>
                  <option value="18k_jewellery">18K Jewellery</option>
                  <option value="digital_gold">Digital Gold</option>
                  <option value="sgb">Sovereign Gold Bond</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Purity</label>
                <select
                  value={goldPurity}
                  onChange={(e) => {
                    const karat = Number(e.target.value) as GoldKarat;
                    setGoldPurity(karat);
                    if (karat === 24) {
                      setGoldRatePerGram(String(state.preferences.goldRate24kPerGram));
                    } else if (karat === 22) {
                      setGoldRatePerGram(String(state.preferences.goldRate22kPerGram));
                    } else {
                      setGoldRatePerGram(String(state.preferences.goldRate18kPerGram));
                    }
                  }}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  <option value={24}>24K (999)</option>
                  <option value={22}>22K (916)</option>
                  <option value={18}>18K (750)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Weight (g)</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={goldGrams}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGoldGrams(val);
                    const gNum = Number(val);
                    const rNum = Number(goldRatePerGram);
                    if (Number.isFinite(gNum) && Number.isFinite(rNum) && gNum > 0 && rNum > 0) {
                      setGoldTotalCost(String(Math.round(gNum * rNum)));
                    }
                  }}
                  placeholder="5.0"
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Buy Rate / g</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={goldRatePerGram}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGoldRatePerGram(val);
                    const gNum = Number(goldGrams);
                    const rNum = Number(val);
                    if (Number.isFinite(gNum) && Number.isFinite(rNum) && gNum > 0 && rNum > 0) {
                      setGoldTotalCost(String(Math.round(gNum * rNum)));
                    }
                  }}
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Total Cost (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={goldTotalCost}
                  onChange={(e) => setGoldTotalCost(e.target.value)}
                  placeholder="Auto"
                  className="w-full rounded-2xl bg-subtle border border-border px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={goldDate}
                  onChange={(e) => setGoldDate(e.target.value)}
                  className="w-full rounded-2xl bg-subtle border border-border px-2.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-ink-muted mb-1">Seller / Platform (optional)</label>
              <input
                type="text"
                value={goldSeller}
                onChange={(e) => setGoldSeller(e.target.value)}
                placeholder="e.g., Tanishq, MMTC-PAMP, Zerodha SGB"
                className="w-full rounded-2xl bg-subtle border border-border px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-medium bg-subtle text-ink-muted hover:text-ink transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full text-xs font-semibold bg-accent text-white hover:opacity-95 transition"
              >
                {isEditing ? "Save Changes" : "Save Gold Purchase"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
