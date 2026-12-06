# VaultFlow — Personal Money Tracker & Wealth Management

A cross-platform personal finance, cash-flow, Bank FD, and Gold savings tracker built with **Next.js 15**, **TypeScript**, **Tailwind CSS**, **Supabase**, **PWA**, and **Capacitor**.

## Strict Color Palette
- **Canvas:** `#F3F3F1`
- **Card Surface:** `#FFFFFF` (with `#EAEAE7` borders and `#F7F7F5` subtle surfaces)
- **Ink:** `#141414` (muted `#7E7E7C`)
- **Single Brand Accent:** `#DD5B3E` (coral-terracotta and its tonal tints — zero extra colors)

## Features
- **Money Flow Bento Dashboard**: Liquid balance, Income vs Expense cards, Dark Savings Rate ring gauge, Concentric Wealth / Expense layers, 10-day cash-flow pulse, Year-over-Year comparison, and Total Wealth sparkline.
- **Categorized Transactions Ledger**: Log incomes, expenses, and savings transfers across multiple accounts and currencies (`INR`, `USD`, `EUR`, `GBP`, `AED`), create custom categories, search/filter, and export CSV.
- **Bank Fixed Deposits (FDs)**: Track principal, interest rate (% p.a.), compounding (`monthly`, `quarterly`, `annually`), maturity countdown, accrued interest, and status (`active`, `matured`, `closed`).
- **Gold Savings Vault**: Track `24K Coin/Bar`, `22K Jewellery`, `Digital Gold`, and `Sovereign Gold Bonds` with editable live 24K/22K per-gram rates and unrealized P&L.
- **Local-First + Supabase Cloud Sync**: Works offline immediately via `localStorage`, and syncs cleanly to Supabase Postgres (`supabase/schema.sql`) with Row Level Security once configured.
- **Web, PWA & Mobile App**: Static export (`out/`) works on Vercel/Cloudflare/Netlify, as an installable PWA (`public/manifest.webmanifest` + `public/sw.js`), and inside native Android/iOS apps via Capacitor (`capacitor.config.ts`).

## Quick Start

```bash
npm install
npm run dev
```

### Enable Supabase Cloud Sync
1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Copy `.env.example` to `.env.local` and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or paste them inside the **Cloud** tab in the app).

### Build for Web & Mobile (Capacitor)
```bash
npm run test
npm run build
# Optional native wrappers:
npx cap add android
npx cap add ios
npm run cap:sync
```
