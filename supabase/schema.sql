-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create tables
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('income', 'expense')) NOT NULL,
  color TEXT,
  icon TEXT NOT NULL DEFAULT 'circle-ellipsis',
  is_default BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_minor BIGINT CHECK (amount_minor > 0) NOT NULL,
  type TEXT CHECK (type IN ('income', 'expense')) NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE RESTRICT,
  date TEXT CHECK (date ~ '^\d{4}-\d{2}-\d{2}$') NOT NULL,
  description TEXT,
  merchant TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transaction_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount_minor BIGINT CHECK (amount_minor > 0) NOT NULL,
  type TEXT CHECK (type IN ('income', 'expense')) NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  description TEXT,
  merchant TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  currency TEXT DEFAULT 'JOD',
  theme TEXT DEFAULT 'dark',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for fast per-user reads
CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_category ON transactions (user_id, category_id);
CREATE INDEX IF NOT EXISTS idx_transaction_templates_user_id ON transaction_templates (user_id);

-- Enable Row Level Security
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- Create policies (initplan-friendly `(select auth.uid())` avoids per-row re-evaluation)
DROP POLICY IF EXISTS "Categories are personal" ON categories;
CREATE POLICY "Categories are personal" ON categories
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Transactions are personal" ON transactions;
CREATE POLICY "Transactions are personal" ON transactions
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Transaction templates are personal" ON transaction_templates;
CREATE POLICY "Transaction templates are personal" ON transaction_templates
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Settings are personal" ON settings;
CREATE POLICY "Settings are personal" ON settings
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- Create trigger for new users
CREATE OR REPLACE FUNCTION public.on_auth_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Insert default settings
  INSERT INTO public.settings (user_id, currency, theme)
  VALUES (NEW.id, 'JOD', 'dark');

  -- Insert default categories
  INSERT INTO public.categories (user_id, name, type, color, icon, is_default)
  VALUES
    (NEW.id, 'Salary', 'income', '#3F9D6B', 'banknote', TRUE),
    (NEW.id, 'Freelance', 'income', '#2A9D8F', 'laptop', TRUE),
    (NEW.id, 'Food', 'expense', '#E07A5F', 'utensils', TRUE),
    (NEW.id, 'Transport', 'expense', '#4C7DF0', 'car', TRUE),
    (NEW.id, 'Utilities', 'expense', '#E39B2E', 'receipt-text', TRUE);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.on_auth_user_created();

-- Two-Way Debts ("Owed to Me" & "I Owe")
CREATE TABLE IF NOT EXISTS public.debts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('owed_to_me', 'i_owe')),
  person_name TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  note TEXT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'settled')),
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Savings Goals
CREATE TABLE IF NOT EXISTS public.savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount_minor BIGINT NOT NULL CHECK (target_amount_minor > 0),
  current_amount_minor BIGINT NOT NULL DEFAULT 0 CHECK (current_amount_minor >= 0),
  color TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Composite indexes for fast per-user reads
CREATE INDEX IF NOT EXISTS idx_debts_user_status ON public.debts (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_savings_goals_user_id ON public.savings_goals (user_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;

-- Policies (initplan-friendly `(select auth.uid())` avoids per-row re-evaluation)
DROP POLICY IF EXISTS "Debts are personal" ON public.debts;
CREATE POLICY "Debts are personal" ON public.debts
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Savings goals are personal" ON public.savings_goals;
CREATE POLICY "Savings goals are personal" ON public.savings_goals
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- Grants for authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.debts, public.savings_goals TO authenticated;

-- Next, run accounts.sql (multiple accounts, transfers, and month start day),
-- then debts.sql (debts change account balances).
