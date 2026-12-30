-- Multiple accounts, transfers between them, and a custom month start day.
--
-- Run once in the Supabase SQL editor, after schema.sql. It only adds things:
-- no table, column, or transaction is deleted, and every existing transaction
-- is placed in an account called "Main account". It runs as one unit, so if
-- any step fails nothing is changed. It is safe to run again.

BEGIN;

-- Accounts -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  color TEXT NOT NULL DEFAULT '#4C7DF0',
  -- May be negative: an overdrawn account can start below zero.
  opening_balance_minor BIGINT NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Target for the (account_id, user_id) foreign keys below, which stop a row
  -- from ever pointing at another user's account.
  UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_user_name
  ON public.accounts (user_id, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_one_default
  ON public.accounts (user_id) WHERE is_default;

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Accounts are personal" ON public.accounts;
CREATE POLICY "Accounts are personal" ON public.accounts
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.accounts TO authenticated;

-- Everyone who already has a login gets a first account.
INSERT INTO public.accounts (user_id, name, is_default)
SELECT u.id, 'Main account', TRUE
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.accounts a WHERE a.user_id = u.id AND a.is_default
);

-- So does everyone who signs up from now on.
CREATE OR REPLACE FUNCTION public.create_first_account()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.accounts (user_id, name, is_default)
  VALUES (NEW.id, 'Main account', TRUE)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_account ON auth.users;
CREATE TRIGGER on_auth_user_created_account
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_first_account();

-- Transactions and templates belong to an account ---------------------------
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS account_id UUID;
ALTER TABLE public.transaction_templates ADD COLUMN IF NOT EXISTS account_id UUID;

UPDATE public.transactions t
SET account_id = a.id
FROM public.accounts a
WHERE t.account_id IS NULL AND a.user_id = t.user_id AND a.is_default;

UPDATE public.transaction_templates t
SET account_id = a.id
FROM public.accounts a
WHERE t.account_id IS NULL AND a.user_id = t.user_id AND a.is_default;

ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_account_fkey,
  ADD CONSTRAINT transactions_account_fkey
    FOREIGN KEY (account_id, user_id) REFERENCES public.accounts (id, user_id);

-- Removing an account keeps its templates; they fall back to the first account.
ALTER TABLE public.transaction_templates
  DROP CONSTRAINT IF EXISTS transaction_templates_account_fkey,
  ADD CONSTRAINT transaction_templates_account_fkey
    FOREIGN KEY (account_id, user_id) REFERENCES public.accounts (id, user_id)
    ON DELETE SET NULL (account_id);

CREATE INDEX IF NOT EXISTS idx_transactions_account
  ON public.transactions (account_id);

-- A transaction saved without an account goes to the first account. This also
-- keeps the previous version of the app working until the new one is deployed.
CREATE OR REPLACE FUNCTION public.fill_transaction_account()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.account_id IS NULL AND NEW.user_id IS NOT NULL THEN
    SELECT id INTO NEW.account_id
    FROM public.accounts
    WHERE user_id = NEW.user_id AND is_default;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS transactions_fill_account ON public.transactions;
CREATE TRIGGER transactions_fill_account
BEFORE INSERT OR UPDATE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.fill_transaction_account();

ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_account_required,
  ADD CONSTRAINT transactions_account_required
    CHECK (user_id IS NULL OR account_id IS NOT NULL);

-- Transfers: money moved between accounts, neither income nor expense --------
CREATE TABLE IF NOT EXISTS public.transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_account_id UUID NOT NULL,
  to_account_id UUID NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  date TEXT NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT transfers_two_accounts CHECK (from_account_id <> to_account_id),
  CONSTRAINT transfers_from_fkey
    FOREIGN KEY (from_account_id, user_id) REFERENCES public.accounts (id, user_id),
  CONSTRAINT transfers_to_fkey
    FOREIGN KEY (to_account_id, user_id) REFERENCES public.accounts (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_transfers_user_date
  ON public.transfers (user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_from ON public.transfers (from_account_id);
CREATE INDEX IF NOT EXISTS idx_transfers_to ON public.transfers (to_account_id);

ALTER TABLE public.transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Transfers are personal" ON public.transfers;
CREATE POLICY "Transfers are personal" ON public.transfers
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transfers TO authenticated;

-- Balances are always calculated from the entries, never stored --------------
-- `security_invoker` makes the view obey the row level security above.
CREATE OR REPLACE VIEW public.account_balances
WITH (security_invoker = true) AS
SELECT
  a.id,
  a.user_id,
  a.name,
  a.color,
  a.is_default,
  a.opening_balance_minor,
  a.created_at,
  (a.opening_balance_minor + tx.net + incoming.total - outgoing.total)::BIGINT
    AS balance_minor,
  (tx.entries + incoming.entries + outgoing.entries)::BIGINT AS entry_count
FROM public.accounts a
CROSS JOIN LATERAL (
  SELECT
    COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor ELSE -t.amount_minor END), 0) AS net,
    COUNT(*) AS entries
  FROM public.transactions t WHERE t.account_id = a.id
) tx
CROSS JOIN LATERAL (
  SELECT COALESCE(SUM(f.amount_minor), 0) AS total, COUNT(*) AS entries
  FROM public.transfers f WHERE f.to_account_id = a.id
) incoming
CROSS JOIN LATERAL (
  SELECT COALESCE(SUM(f.amount_minor), 0) AS total, COUNT(*) AS entries
  FROM public.transfers f WHERE f.from_account_id = a.id
) outgoing;

REVOKE ALL ON public.account_balances FROM anon;
GRANT SELECT ON public.account_balances TO authenticated;

-- The day of the month on which the user's month starts ----------------------
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS month_start_day SMALLINT NOT NULL DEFAULT 1
  CHECK (month_start_day BETWEEN 1 AND 31);

COMMIT;

-- Make the new tables visible to the app straight away.
NOTIFY pgrst, 'reload schema';
