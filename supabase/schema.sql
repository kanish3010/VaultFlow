-- VaultFlow Personal Money Tracker & Asset History Schema
-- Run this in your Supabase SQL Editor to enable cloud auth & sync.

create extension if not exists "pgcrypto";

-- 1. User settings & display preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Personal Vault',
  primary_currency text not null default 'INR',
  gold_rate_24k_per_gram numeric(12, 2) not null default 7920.00,
  gold_rate_22k_per_gram numeric(12, 2) not null default 7260.00,
  gold_rate_18k_per_gram numeric(12, 2) not null default 5940.00,
  monthly_savings_goal numeric(14, 2) not null default 0.00,
  updated_at timestamptz not null default now()
);

-- 2. Accounts (Bank, Cash, UPI, Credit Card, Brokerage)
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  bank_name text,
  account_type text not null check (account_type in ('bank', 'cash', 'upi', 'card', 'wallet')),
  last_four text,
  opening_balance numeric(14, 2) not null default 0,
  currency text not null default 'INR',
  details text,
  created_at timestamptz not null default now()
);

-- 3. Categories (Income, Expense, Transfer, Investment)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  flow_type text not null check (flow_type in ('income', 'expense', 'saving')),
  monthly_budget numeric(14, 2),
  bank_name text,
  default_account_id uuid references public.accounts(id) on delete set null,
  details text,
  created_at timestamptz not null default now()
);

-- 4. Transactions (Incomes, Expenses, Transfers)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  category_name text not null,
  flow_type text not null check (flow_type in ('income', 'expense', 'saving')),
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null default 'INR',
  exchange_rate_to_inr numeric(12, 4) not null default 1.0000,
  title text not null,
  bank_name text,
  notes text,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- 5. Bank Fixed Deposits (FD)
create table if not exists public.fixed_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bank_name text not null,
  fd_number text,
  principal numeric(14, 2) not null check (principal > 0),
  interest_rate numeric(6, 3) not null check (interest_rate >= 0),
  compounding text not null default 'quarterly' check (compounding in ('monthly', 'quarterly', 'annually')),
  start_date date not null,
  maturity_date date not null,
  currency text not null default 'INR',
  status text not null default 'active' check (status in ('active', 'matured', 'closed')),
  notes text,
  created_at timestamptz not null default now()
);

-- 6. Gold Purchase & Holding History
create table if not exists public.gold_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  form text not null check (form in ('24k_coin', '22k_jewellery', '18k_jewellery', 'digital_gold', 'sgb')),
  purity_karat int not null default 24 check (purity_karat in (18, 22, 24)),
  grams numeric(10, 3) not null check (grams > 0),
  purchase_price_per_gram numeric(12, 2) not null check (purchase_price_per_gram > 0),
  total_cost numeric(14, 2) not null check (total_cost > 0),
  purchased_on date not null,
  seller text,
  notes text,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.user_preferences enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.fixed_deposits enable row level security;
alter table public.gold_holdings enable row level security;

-- Policies: Users can only read/write their own financial records
create policy "own_preferences" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_accounts" on public.accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_categories" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_transactions" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_fds" on public.fixed_deposits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_gold" on public.gold_holdings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Useful indexes
create index if not exists idx_tx_user_date on public.transactions (user_id, occurred_on desc);
create index if not exists idx_fd_user_maturity on public.fixed_deposits (user_id, maturity_date asc);
create index if not exists idx_gold_user_date on public.gold_holdings (user_id, purchased_on desc);
