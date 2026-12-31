-- Debts change account balances.
--
-- Run once in the Supabase SQL editor, after accounts.sql. No entry is
-- deleted and no current balance changes when it runs. It runs as one unit, so
-- if any step fails nothing is changed. It is safe to run again.

BEGIN;

-- The account the money left or came into. Empty means the debt doesn't change
-- a balance, which is how debts recorded before this update stay.
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS account_id UUID;

ALTER TABLE public.debts
  DROP CONSTRAINT IF EXISTS debts_account_fkey,
  ADD CONSTRAINT debts_account_fkey
    FOREIGN KEY (account_id, user_id) REFERENCES public.accounts (id, user_id);

CREATE INDEX IF NOT EXISTS idx_debts_account ON public.debts (account_id);
CREATE INDEX IF NOT EXISTS idx_debts_transaction ON public.debts (transaction_id);

-- Unpaid debts that came from an expense: the expense already lowered the
-- balance, so this only decides where the money goes when it is paid back.
UPDATE public.debts d
SET account_id = t.account_id
FROM public.transactions t
WHERE d.transaction_id = t.id
  AND d.user_id = t.user_id
  AND d.account_id IS NULL
  AND d.status = 'open';

-- Deleting an expense deletes its unpaid debt. A paid one stays as history.
CREATE OR REPLACE FUNCTION public.delete_unpaid_debts()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.debts
  WHERE transaction_id = OLD.id AND status = 'open';
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS transactions_delete_unpaid_debts ON public.transactions;
CREATE TRIGGER transactions_delete_unpaid_debts
BEFORE DELETE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.delete_unpaid_debts();

-- Moving an expense to another account moves its debt too.
CREATE OR REPLACE FUNCTION public.move_linked_debts()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.debts
  SET account_id = NEW.account_id
  WHERE transaction_id = NEW.id AND account_id = OLD.account_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS transactions_move_linked_debts ON public.transactions;
CREATE TRIGGER transactions_move_linked_debts
AFTER UPDATE ON public.transactions
FOR EACH ROW
WHEN (OLD.account_id IS DISTINCT FROM NEW.account_id)
EXECUTE FUNCTION public.move_linked_debts();

-- Balances, now with debts:
--   lent, not paid back             money left the account
--   lent, paid back                 it left and returned, so no change
--   from an expense, not paid back  the expense already lowered the balance
--   from an expense, paid back      the money came in
--   borrowed, not paid back         the money came in
--   borrowed, paid back             it came in and left, so no change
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
  (a.opening_balance_minor + tx.net + incoming.total - outgoing.total + owed.net)::BIGINT
    AS balance_minor,
  (tx.entries + incoming.entries + outgoing.entries + owed.entries)::BIGINT AS entry_count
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
) outgoing
CROSS JOIN LATERAL (
  SELECT
    COALESCE(SUM(CASE
      WHEN d.direction = 'i_owe' AND d.status = 'open' THEN d.amount_minor
      WHEN d.direction = 'owed_to_me' AND d.status = 'open' AND d.transaction_id IS NULL THEN -d.amount_minor
      WHEN d.direction = 'owed_to_me' AND d.status = 'settled' AND d.transaction_id IS NOT NULL THEN d.amount_minor
      ELSE 0
    END), 0) AS net,
    COUNT(*) AS entries
  FROM public.debts d WHERE d.account_id = a.id
) owed;

REVOKE ALL ON public.account_balances FROM anon;
GRANT SELECT ON public.account_balances TO authenticated;

COMMIT;

-- Make the new column visible to the app straight away.
NOTIFY pgrst, 'reload schema';
