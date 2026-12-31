import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AnalyticsRow } from "@/lib/analytics";
import type {
  Currency,
  Theme,
  CategoryType,
  TransactionType,
  CategoryRow,
  TransactionRow,
  TransactionTemplateRow,
  DebtDirection,
  DebtStatus,
  DebtRow,
  SavingsGoalRow,
  AccountRow,
  TransferRow,
} from "@/db/types";

export type CategoryWithCount = CategoryRow & { transaction_count: number };
export type TransactionListItem = TransactionRow & {
  account_name: string;
  account_color: string;
  category_name: string;
  category_color: string;
  category_icon: string;
};
export type TemplateListItem = TransactionTemplateRow & {
  category_name: string;
  category_color: string;
  category_icon: string;
};

type JoinedCategory = {
  name?: string | null;
  color?: string | null;
  icon?: string | null;
};

function extractJoinedCategory(rel: unknown): {
  name: string;
  color: string;
  icon: string;
} {
  const entry = Array.isArray(rel)
    ? (rel[0] as JoinedCategory | undefined)
    : (rel as JoinedCategory | null | undefined);
  return {
    name: entry?.name ?? "",
    color: entry?.color ?? "",
    icon: entry?.icon ?? "",
  };
}

function extractTransactionCount(rel: unknown): number {
  if (!Array.isArray(rel) || rel.length === 0) return 0;
  const first = rel[0];
  if (first && typeof first === "object" && "count" in first) {
    const count = (first as { count?: unknown }).count;
    return typeof count === "number" ? count : Number(count) || 0;
  }
  return rel.length;
}

const CATEGORY_COLUMNS = "id, name, type, color, icon, is_default";
const TRANSACTION_COLUMNS =
  "id, amount_minor, type, category_id, account_id, description, merchant, date";
const TEMPLATE_COLUMNS =
  "id, name, amount_minor, type, category_id, account_id, description, merchant";
const DEBT_COLUMNS =
  "id, direction, person_name, amount_minor, note, transaction_id, account_id, status, settled_at, created_at";
const SAVINGS_GOAL_COLUMNS =
  "id, name, target_amount_minor, current_amount_minor, color, created_at";

function mapCategoryRow(row: {
  id: string;
  name: string;
  type: CategoryType;
  color: string | null;
  icon: string | null;
  is_default: boolean | number;
}): CategoryRow {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color ?? "#6B7A99",
    icon: row.icon ?? "circle-ellipsis",
    is_default: row.is_default ? 1 : 0,
  };
}

function mapTransactionListItem(
  row: {
    id: string;
    amount_minor: number;
    type: TransactionType;
    category_id: string;
    description: string | null;
    merchant: string | null;
    date: string;
    account_id: string;
    accounts?: unknown;
    categories?: unknown;
  },
  updatedAt?: string,
): TransactionListItem {
  const category = extractJoinedCategory(row.categories);
  const account = extractJoinedCategory(row.accounts);
  return {
    id: row.id,
    amount_minor: row.amount_minor,
    type: row.type,
    category_id: row.category_id,
    description: row.description ?? null,
    merchant: row.merchant,
    transaction_date: row.date,
    account_id: row.account_id,
    account_name: account.name,
    account_color: account.color,
    ...(updatedAt !== undefined ? { updated_at: updatedAt } : {}),
    category_name: category.name,
    category_color: category.color,
    category_icon: category.icon,
  };
}

function mapTemplateListItem(row: {
  id: string;
  name: string;
  amount_minor: number;
  type: TransactionType;
  category_id: string;
  description: string | null;
  merchant: string | null;
  account_id: string | null;
  categories?: unknown;
}): TemplateListItem {
  const category = extractJoinedCategory(row.categories);
  return {
    id: row.id,
    name: row.name,
    amount_minor: row.amount_minor,
    type: row.type,
    category_id: row.category_id,
    account_id: row.account_id ?? null,
    description: row.description ?? null,
    merchant: row.merchant,
    category_name: category.name,
    category_color: category.color,
    category_icon: category.icon,
  };
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export type Settings = {
  currency: Currency;
  theme: Theme;
  /** Day of the month (1–31) on which the user's month starts. */
  month_start_day: number;
};

export const getSettings = cache(async (userId: string): Promise<Settings> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("settings")
    .select("currency, theme, month_start_day")
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    return { currency: "JOD", theme: "dark", month_start_day: 1 };
  }
  return data as Settings;
});

export async function updateSettings(
  userId: string,
  input: {
    currency?: Currency;
    theme?: Theme;
    month_start_day?: number;
  },
): Promise<boolean> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("settings")
    .update(input)
    .eq("user_id", userId);

  return !error;
}

export async function clearAllData(userId: string): Promise<{
  transactionsDeleted: number;
  transfersDeleted: number;
  debtsDeleted: number;
  categoriesDeleted: number;
}> {
  const supabase = await createClient();

  // Before the transactions: deleting those also deletes their unpaid debts,
  // which would leave them out of the count.
  const { count: debtsDeleted, error: dError } = await supabase
    .from("debts")
    .delete({ count: "exact" })
    .eq("user_id", userId);

  // Note: Transactions have a foreign key to categories (ON DELETE RESTRICT),
  // so we must delete transactions first.
  const { count: transactionsDeleted, error: tError } = await supabase
    .from("transactions")
    .delete({ count: "exact" })
    .eq("user_id", userId);

  const { count: transfersDeleted, error: fError } = await supabase
    .from("transfers")
    .delete({ count: "exact" })
    .eq("user_id", userId);

  const { count: categoriesDeleted, error: cError } = await supabase
    .from("categories")
    .delete({ count: "exact" })
    .eq("user_id", userId)
    .eq("is_default", false);

  if (dError || tError || fError || cError) {
    console.error(
      "Error clearing data",
      dError || tError || fError || cError,
    );
  }

  return {
    transactionsDeleted: transactionsDeleted || 0,
    transfersDeleted: transfersDeleted || 0,
    debtsDeleted: debtsDeleted || 0,
    categoriesDeleted: categoriesDeleted || 0,
  };
}

/* ------------------------------------------------------------------ */
/* Accounts and transfers                                              */
/* ------------------------------------------------------------------ */

/** Every account with its live balance, the first account leading. */
export async function listAccounts(userId: string): Promise<AccountRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("account_balances")
    .select(
      "id, name, color, is_default, opening_balance_minor, balance_minor, entry_count",
    )
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (error || !data) {
    console.error("Could not load accounts", error?.code, error?.message);
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    is_default: Boolean(row.is_default),
    opening_balance_minor: Number(row.opening_balance_minor),
    balance_minor: Number(row.balance_minor),
    entry_count: Number(row.entry_count),
  }));
}

export async function accountExists(
  userId: string,
  id: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("accounts")
    .select("id")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  return Boolean(data);
}

type AccountInput = {
  name: string;
  color: string;
  openingBalanceMinor: number;
};

export async function createAccount(
  userId: string,
  input: AccountInput,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("accounts").insert({
    user_id: userId,
    name: input.name,
    color: input.color,
    opening_balance_minor: input.openingBalanceMinor,
  });
  if (error) throw error;
}

export async function updateAccount(
  userId: string,
  id: string,
  input: AccountInput,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("accounts")
    .update({
      name: input.name,
      color: input.color,
      opening_balance_minor: input.openingBalanceMinor,
    })
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** The first account can't be removed: entries saved without one go there. */
export async function deleteAccount(
  userId: string,
  id: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("accounts")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .eq("is_default", false)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function listTransfers(userId: string): Promise<TransferRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transfers")
    .select("id, from_account_id, to_account_id, amount_minor, date, note")
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    from_account_id: row.from_account_id,
    to_account_id: row.to_account_id,
    amount_minor: Number(row.amount_minor),
    transfer_date: row.date,
    note: row.note ?? null,
  }));
}

export async function createTransfer(
  userId: string,
  input: {
    fromAccountId: string;
    toAccountId: string;
    amountMinor: number;
    date: string;
    note: string | null;
  },
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("transfers").insert({
    user_id: userId,
    from_account_id: input.fromAccountId,
    to_account_id: input.toAccountId,
    amount_minor: input.amountMinor,
    date: input.date,
    note: input.note,
  });
  if (error) throw error;
}

export async function deleteTransfer(
  userId: string,
  id: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transfers")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export async function listCategories(
  userId: string,
): Promise<CategoryWithCount[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(`${CATEGORY_COLUMNS}, transactions(count)`)
    .eq("user_id", userId);

  if (error || !data) return [];

  return data.map((c) => ({
    ...mapCategoryRow(c),
    transaction_count: extractTransactionCount(c.transactions),
  }));
}

export async function listCategoryOptions(
  userId: string,
): Promise<CategoryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(CATEGORY_COLUMNS)
    .eq("user_id", userId);

  if (error || !data) return [];

  return data.map((c) => mapCategoryRow(c));
}

export async function countCustomCategories(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("categories")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_default", false);

  return error ? 0 : count || 0;
}

export async function listCategoriesByType(
  userId: string,
  type: CategoryType,
): Promise<CategoryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(CATEGORY_COLUMNS)
    .eq("user_id", userId)
    .eq("type", type);

  if (error || !data) return [];

  return data.map((c) => mapCategoryRow(c));
}

export async function getCategory(
  userId: string,
  id: string,
): Promise<CategoryWithCount | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(`${CATEGORY_COLUMNS}, transactions(count)`)
    .eq("user_id", userId)
    .eq("id", id)
    .single();

  if (error || !data) return undefined;

  return {
    ...mapCategoryRow(data),
    transaction_count: extractTransactionCount(data.transactions),
  };
}

export async function createCategory(
  userId: string,
  input: {
    name: string;
    type: CategoryType;
    color: string;
    icon: string;
  },
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .insert({
      name: input.name,
      type: input.type,
      color: input.color,
      icon: input.icon,
      user_id: userId,
      is_default: false,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }
  return data?.id ?? null;
}

export async function updateCategory(
  userId: string,
  id: string,
  input: { name: string; color: string; icon: string },
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update({
      name: input.name,
      color: input.color,
      icon: input.icon,
    })
    .eq("user_id", userId)
    .eq("id", id);

  if (error) {
    throw error;
  }
  return true;
}

export async function deleteCategory(
  userId: string,
  id: string,
): Promise<{ ok: boolean; usedBy?: number }> {
  const count = await countTransactionsInCategory(userId, id);
  if (count > 0) {
    return { ok: false, usedBy: count };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);

  if (error) {
    throw error;
  }
  return { ok: true };
}

export async function countTransactionsInCategory(
  userId: string,
  id: string,
): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("category_id", id);

  return error ? 0 : count || 0;
}

/* ------------------------------------------------------------------ */
/* Transactions                                                        */
/* ------------------------------------------------------------------ */

export async function listTransactions(
  userId: string,
): Promise<TransactionListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(
      `${TRANSACTION_COLUMNS}, categories(name, color, icon), accounts(name, color)`,
    )
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((t) => mapTransactionListItem(t));
}

export async function listTransactionsForAnalytics(
  userId: string,
): Promise<AnalyticsRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(
      "amount_minor, type, category_id, account_id, date, categories(name, color, icon)",
    )
    .eq("user_id", userId)
    .order("date", { ascending: false });

  if (error || !data) return [];

  return data.map((t) => {
    const category = extractJoinedCategory(t.categories);
    return {
      transaction_date: t.date,
      type: t.type,
      amount_minor: t.amount_minor,
      category_id: t.category_id,
      account_id: t.account_id,
      category_name: category.name,
      category_color: category.color,
      category_icon: category.icon,
    };
  });
}

export async function getTransaction(
  userId: string,
  id: string,
): Promise<TransactionListItem | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(
      `${TRANSACTION_COLUMNS}, created_at, categories(name, color, icon), accounts(name, color)`,
    )
    .eq("user_id", userId)
    .eq("id", id)
    .single();

  if (error || !data) return undefined;

  return mapTransactionListItem(data, data.created_at);
}

export async function createTransaction(
  userId: string,
  input: {
    amountMinor: number;
    type: TransactionType;
    categoryId: string;
    accountId: string;
    date: string;
    description: string | null;
    merchant: string | null;
  },
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      amount_minor: input.amountMinor,
      type: input.type,
      category_id: input.categoryId,
      account_id: input.accountId,
      date: input.date,
      description: input.description,
      merchant: input.merchant,
      user_id: userId,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }
  return data?.id ?? null;
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: {
    amountMinor: number;
    type: TransactionType;
    categoryId: string;
    accountId: string;
    date: string;
    description: string | null;
    merchant: string | null;
  },
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .update({
      amount_minor: input.amountMinor,
      type: input.type,
      category_id: input.categoryId,
      account_id: input.accountId,
      date: input.date,
      description: input.description,
      merchant: input.merchant,
    })
    .eq("user_id", userId)
    .eq("id", id);

  if (error) {
    throw error;
  }
  return true;
}

export async function deleteTransaction(
  userId: string,
  id: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);

  if (error) {
    throw error;
  }
  return true;
}

export async function countTransactions(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  return error ? 0 : count || 0;
}

/* ------------------------------------------------------------------ */
/* Quick-add templates                                                 */
/* ------------------------------------------------------------------ */

export async function listTemplates(
  userId: string,
): Promise<TemplateListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transaction_templates")
    .select(`${TEMPLATE_COLUMNS}, categories(name, color, icon)`)
    .eq("user_id", userId)
    .order("name", { ascending: true })
    .order("id", { ascending: true });

  if (error || !data) return [];

  return data.map((t) => mapTemplateListItem(t));
}

export async function getTemplate(
  userId: string,
  id: string,
): Promise<TemplateListItem | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transaction_templates")
    .select(`${TEMPLATE_COLUMNS}, categories(name, color, icon)`)
    .eq("user_id", userId)
    .eq("id", id)
    .single();

  if (error || !data) return undefined;

  return mapTemplateListItem(data);
}

export async function templateNameExists(
  userId: string,
  name: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("transaction_templates")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("name", name);

  return !error && (count || 0) > 0;
}

export async function createTemplate(
  userId: string,
  input: {
    name: string;
    amountMinor: number;
    type: TransactionType;
    categoryId: string;
    accountId: string;
    description: string | null;
    merchant: string | null;
  },
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transaction_templates")
    .insert({
      name: input.name,
      amount_minor: input.amountMinor,
      type: input.type,
      category_id: input.categoryId,
      account_id: input.accountId,
      description: input.description,
      merchant: input.merchant,
      user_id: userId,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }
  return data?.id ?? null;
}

export async function deleteTemplate(
  userId: string,
  id: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("transaction_templates")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);

  if (error) {
    throw error;
  }
  return true;
}

export async function logTemplateForDate(
  userId: string,
  id: string,
  date: string,
): Promise<boolean> {
  const supabase = await createClient();

  // Fetch the template
  const { data: template, error: fetchError } = await supabase
    .from("transaction_templates")
    .select("amount_minor, type, category_id, account_id, description, merchant")
    .eq("user_id", userId)
    .eq("id", id)
    .single();

  if (fetchError) {
    throw fetchError;
  }
  if (!template) return false;

  // Insert transaction
  const { error: insertError } = await supabase.from("transactions").insert({
    amount_minor: template.amount_minor,
    type: template.type,
    category_id: template.category_id,
    account_id: template.account_id,
    description: template.description,
    merchant: template.merchant,
    date,
    user_id: userId,
  });

  if (insertError) {
    throw insertError;
  }
  return true;
}

export async function logAllTemplatesForDate(
  userId: string,
  date: string,
): Promise<number> {
  const supabase = await createClient();

  // Fetch all templates
  const { data: templates, error: fetchError } = await supabase
    .from("transaction_templates")
    .select("amount_minor, type, category_id, account_id, description, merchant")
    .eq("user_id", userId);

  if (fetchError) {
    throw fetchError;
  }
  if (!templates || templates.length === 0) return 0;

  // Insert transactions
  const { error: insertError } = await supabase.from("transactions").insert(
    templates.map((t) => ({
      amount_minor: t.amount_minor,
      type: t.type,
      category_id: t.category_id,
      account_id: t.account_id,
      description: t.description,
      merchant: t.merchant,
      date,
      user_id: userId,
    })),
  );

  if (insertError) {
    throw insertError;
  }
  return templates.length;
}

/* ------------------------------------------------------------------ */
/* Two-Way Debts                                                       */
/* ------------------------------------------------------------------ */

export type DebtsSummary = {
  owedToMeMinor: number;
  iOweMinor: number;
  openOwedToMeCount: number;
  openIOweCount: number;
};

function mapDebtRow(row: {
  id: string;
  direction: DebtDirection;
  person_name: string;
  amount_minor: number | string;
  note: string | null;
  transaction_id: string | null;
  account_id: string | null;
  status: DebtStatus;
  settled_at: string | null;
  created_at: string;
}): DebtRow {
  return {
    id: row.id,
    direction: row.direction,
    person_name: row.person_name,
    amount_minor: Number(row.amount_minor),
    note: row.note ?? null,
    transaction_id: row.transaction_id ?? null,
    account_id: row.account_id ?? null,
    status: row.status,
    settled_at: row.settled_at ?? null,
    created_at: row.created_at,
  };
}

export async function listDebts(userId: string): Promise<DebtRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("debts")
    .select(DEBT_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapDebtRow(row));
}

export async function getDebtsSummary(userId: string): Promise<DebtsSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("debts")
    .select("direction, amount_minor")
    .eq("user_id", userId)
    .eq("status", "open");

  if (error || !data) {
    return {
      owedToMeMinor: 0,
      iOweMinor: 0,
      openOwedToMeCount: 0,
      openIOweCount: 0,
    };
  }

  let owedToMeMinor = 0;
  let iOweMinor = 0;
  let openOwedToMeCount = 0;
  let openIOweCount = 0;

  for (const row of data) {
    const amount = Number(row.amount_minor) || 0;
    if (row.direction === "owed_to_me") {
      owedToMeMinor += amount;
      openOwedToMeCount += 1;
    } else if (row.direction === "i_owe") {
      iOweMinor += amount;
      openIOweCount += 1;
    }
  }

  return {
    owedToMeMinor,
    iOweMinor,
    openOwedToMeCount,
    openIOweCount,
  };
}

export async function createDebt(
  userId: string,
  input: {
    direction: DebtDirection;
    personName: string;
    amountMinor: number;
    note: string | null;
    accountId: string | null;
    transactionId?: string | null;
  },
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("debts")
    .insert({
      user_id: userId,
      direction: input.direction,
      person_name: input.personName,
      amount_minor: input.amountMinor,
      note: input.note,
      transaction_id: input.transactionId ?? null,
      account_id: input.accountId,
      status: "open",
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }
  return data?.id ?? null;
}

export async function countDebts(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("debts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  return error ? 0 : (count ?? 0);
}

export async function settleDebt(userId: string, id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("debts")
    .update({
      status: "settled",
      settled_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data?.id);
}

export async function reopenDebt(userId: string, id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("debts")
    .update({
      status: "open",
      settled_at: null,
    })
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data?.id);
}

export async function deleteDebt(userId: string, id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("debts")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data?.id);
}

/* ------------------------------------------------------------------ */
/* Savings Goals                                                       */
/* ------------------------------------------------------------------ */

export type SavingsSummary = {
  totalSavedMinor: number;
  totalTargetMinor: number;
  goalCount: number;
};

function mapSavingsGoalRow(row: {
  id: string;
  name: string;
  target_amount_minor: number | string;
  current_amount_minor: number | string;
  color: string | null;
  created_at: string;
}): SavingsGoalRow {
  return {
    id: row.id,
    name: row.name,
    target_amount_minor: Number(row.target_amount_minor),
    current_amount_minor: Number(row.current_amount_minor),
    color: row.color ?? null,
    created_at: row.created_at,
  };
}

export async function listSavingsGoals(
  userId: string,
): Promise<SavingsGoalRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .select(SAVINGS_GOAL_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapSavingsGoalRow(row));
}

export async function getSavingsSummary(
  userId: string,
): Promise<SavingsSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .select("current_amount_minor, target_amount_minor")
    .eq("user_id", userId);

  if (error || !data) {
    return {
      totalSavedMinor: 0,
      totalTargetMinor: 0,
      goalCount: 0,
    };
  }

  let totalSavedMinor = 0;
  let totalTargetMinor = 0;

  for (const row of data) {
    totalSavedMinor += Number(row.current_amount_minor) || 0;
    totalTargetMinor += Number(row.target_amount_minor) || 0;
  }

  return {
    totalSavedMinor,
    totalTargetMinor,
    goalCount: data.length,
  };
}

export async function getSavingsGoal(
  userId: string,
  id: string,
): Promise<SavingsGoalRow | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .select(SAVINGS_GOAL_COLUMNS)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return undefined;
  return mapSavingsGoalRow(data);
}

export async function createSavingsGoal(
  userId: string,
  input: {
    name: string;
    targetAmountMinor: number;
    currentAmountMinor: number;
    color: string | null;
  },
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .insert({
      user_id: userId,
      name: input.name,
      target_amount_minor: input.targetAmountMinor,
      current_amount_minor: input.currentAmountMinor,
      color: input.color,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }
  return data?.id ?? null;
}

export async function updateSavingsGoal(
  userId: string,
  id: string,
  input: {
    name: string;
    targetAmountMinor: number;
    color: string | null;
  },
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .update({
      name: input.name,
      target_amount_minor: input.targetAmountMinor,
      color: input.color,
    })
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data?.id);
}

export type AdjustSavingsGoalResult =
  | { ok: true; currentAmountMinor: number }
  | {
      ok: false;
      reason: "not_found" | "insufficient_funds" | "overflow" | "conflict";
      currentAmountMinor?: number;
    };

export async function adjustSavingsGoalAmount(
  userId: string,
  id: string,
  deltaMinor: number,
): Promise<AdjustSavingsGoalResult> {
  const goal = await getSavingsGoal(userId, id);
  if (!goal) {
    return { ok: false, reason: "not_found" };
  }

  const next = goal.current_amount_minor + deltaMinor;
  if (next < 0) {
    return {
      ok: false,
      reason: "insufficient_funds",
      currentAmountMinor: goal.current_amount_minor,
    };
  }
  if (!Number.isSafeInteger(next)) {
    return { ok: false, reason: "overflow" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .update({ current_amount_minor: next })
    .eq("user_id", userId)
    .eq("id", id)
    .eq("current_amount_minor", goal.current_amount_minor)
    .select("current_amount_minor")
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    return { ok: false, reason: "conflict" };
  }

  return {
    ok: true,
    currentAmountMinor: Number(data.current_amount_minor),
  };
}

export async function deleteSavingsGoal(
  userId: string,
  id: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data?.id);
}
