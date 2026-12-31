export type TransactionType = "income" | "expense";
export type CategoryType = TransactionType;

export type Currency = "JOD" | "USD" | "EUR" | "GBP" | "SAR";
export type Theme = "light" | "dark";

export type CategoryRow = {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  is_default: 0 | 1;
  created_at?: string;
  updated_at?: string;
};

export type TransactionRow = {
  id: string;
  amount_minor: number;
  type: TransactionType;
  category_id: string;
  account_id: string;
  description: string | null;
  merchant: string | null;
  transaction_date: string;
  created_at?: string;
  updated_at?: string;
};

export type SettingsRow = {
  id: 1;
  user_id: string;
  currency: Currency;
  theme: Theme;
  month_start_day: number;
  created_at: string;
  updated_at: string;
};

export type TransactionTemplateRow = {
  id: string;
  name: string;
  amount_minor: number;
  type: TransactionType;
  category_id: string;
  /** Null means the first account. */
  account_id: string | null;
  description: string | null;
  merchant: string | null;
  created_at?: string;
};

export type AccountRow = {
  id: string;
  name: string;
  color: string;
  is_default: boolean;
  opening_balance_minor: number;
  /** Opening balance plus every transaction, transfer, and debt. */
  balance_minor: number;
  /** Transactions, transfers, and debts recorded on this account. */
  entry_count: number;
};

export type TransferRow = {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount_minor: number;
  transfer_date: string;
  note: string | null;
};

export type DebtDirection = "owed_to_me" | "i_owe";
export type DebtStatus = "open" | "settled";

export type DebtRow = {
  id: string;
  direction: DebtDirection;
  person_name: string;
  amount_minor: number;
  note: string | null;
  transaction_id: string | null;
  /** Null means the debt doesn't change a balance. */
  account_id: string | null;
  status: DebtStatus;
  settled_at: string | null;
  created_at: string;
};

export type SavingsGoalRow = {
  id: string;
  name: string;
  target_amount_minor: number;
  current_amount_minor: number;
  color: string | null;
  created_at: string;
};
