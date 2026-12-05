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
} from "@/db/types";

export type CategoryWithCount = CategoryRow & { transaction_count: number };
export type TransactionListItem = TransactionRow & {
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
  "id, amount_minor, type, category_id, description, merchant, transaction_date";
const TEMPLATE_COLUMNS =
  "id, name, amount_minor, type, category_id, description, merchant";

function mapCategoryRow(row: {
  id: number;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  is_default: boolean | number;
}): CategoryRow {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
    icon: row.icon,
    is_default: row.is_default ? 1 : 0,
  };
}

function mapTransactionListItem(
  row: {
    id: number;
    amount_minor: number;
    type: TransactionType;
    category_id: number;
    description: string;
    merchant: string | null;
    transaction_date: string;
    categories?: unknown;
  },
  updatedAt?: string,
): TransactionListItem {
  const category = extractJoinedCategory(row.categories);
  return {
    id: row.id,
    amount_minor: row.amount_minor,
    type: row.type,
    category_id: row.category_id,
    description: row.description,
    merchant: row.merchant,
    transaction_date: row.transaction_date,
    ...(updatedAt !== undefined ? { updated_at: updatedAt } : {}),
    category_name: category.name,
    category_color: category.color,
    category_icon: category.icon,
  };
}

function mapTemplateListItem(row: {
  id: number;
  name: string;
  amount_minor: number;
  type: TransactionType;
  category_id: number;
  description: string;
  merchant: string | null;
  categories?: unknown;
}): TemplateListItem {
  const category = extractJoinedCategory(row.categories);
  return {
    id: row.id,
    name: row.name,
    amount_minor: row.amount_minor,
    type: row.type,
    category_id: row.category_id,
    description: row.description,
    merchant: row.merchant,
    category_name: category.name,
    category_color: category.color,
    category_icon: category.icon,
  };
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export type Settings = { currency: Currency; theme: Theme };

export const getSettings = cache(async (userId: string): Promise<Settings> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("settings")
    .select("currency, theme")
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    return { currency: "JOD", theme: "dark" };
  }
  return data as Settings;
});

export async function updateSettings(
  userId: string,
  input: {
    currency?: Currency;
    theme?: Theme;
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
  categoriesDeleted: number;
}> {
  const supabase = await createClient();

  // Note: Transactions have a foreign key to categories (ON DELETE RESTRICT),
  // so we must delete transactions first.
  const { count: transactionsDeleted, error: tError } = await supabase
    .from("transactions")
    .delete({ count: "exact" })
    .eq("user_id", userId);

  const { count: categoriesDeleted, error: cError } = await supabase
    .from("categories")
    .delete({ count: "exact" })
    .eq("user_id", userId)
    .eq("is_default", false);

  if (tError || cError) {
    console.error("Error clearing data", tError || cError);
  }

  return {
    transactionsDeleted: transactionsDeleted || 0,
    categoriesDeleted: categoriesDeleted || 0,
  };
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
  id: number,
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
): Promise<number | null> {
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
  id: number,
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
  id: number,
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
  id: number,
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
    .select(`${TRANSACTION_COLUMNS}, categories(name, color, icon)`)
    .eq("user_id", userId)
    .order("transaction_date", { ascending: false })
    .order("id", { ascending: false });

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
      "amount_minor, type, category_id, transaction_date, categories(name, color, icon)",
    )
    .eq("user_id", userId)
    .order("transaction_date", { ascending: false });

  if (error || !data) return [];

  return data.map((t) => {
    const category = extractJoinedCategory(t.categories);
    return {
      transaction_date: t.transaction_date,
      type: t.type,
      amount_minor: t.amount_minor,
      category_id: t.category_id,
      category_name: category.name,
      category_color: category.color,
      category_icon: category.icon,
    };
  });
}

export async function getTransaction(
  userId: string,
  id: number,
): Promise<TransactionListItem | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(`${TRANSACTION_COLUMNS}, updated_at, categories(name, color, icon)`)
    .eq("user_id", userId)
    .eq("id", id)
    .single();

  if (error?.code === "42703") {
    const { data: fallbackData, error: fallbackError } = await supabase
      .from("transactions")
      .select(
        `${TRANSACTION_COLUMNS}, created_at, categories(name, color, icon)`,
      )
      .eq("user_id", userId)
      .eq("id", id)
      .single();

    if (fallbackError || !fallbackData) return undefined;
    return mapTransactionListItem(fallbackData, fallbackData.created_at);
  }

  if (error || !data) return undefined;

  return mapTransactionListItem(data, data.updated_at);
}

export async function createTransaction(
  userId: string,
  input: {
    amountMinor: number;
    type: TransactionType;
    categoryId: number;
    date: string;
    description: string;
    merchant: string | null;
  },
): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      amount_minor: input.amountMinor,
      type: input.type,
      category_id: input.categoryId,
      transaction_date: input.date,
      description: input.description,
      merchant: input.merchant,
      user_id: userId,
    })
    .select("id")
    .single();

  if (error || !data) return null;
  return data.id;
}

export async function updateTransaction(
  userId: string,
  id: number,
  input: {
    amountMinor: number;
    type: TransactionType;
    categoryId: number;
    date: string;
    description: string;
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
      transaction_date: input.date,
      description: input.description,
      merchant: input.merchant,
    })
    .eq("user_id", userId)
    .eq("id", id);

  return !error;
}

export async function deleteTransaction(
  userId: string,
  id: number,
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);

  return !error;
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
  id: number,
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
    categoryId: number;
    description: string;
    merchant: string | null;
  },
): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transaction_templates")
    .insert({
      name: input.name,
      amount_minor: input.amountMinor,
      type: input.type,
      category_id: input.categoryId,
      description: input.description,
      merchant: input.merchant,
      user_id: userId,
    })
    .select("id")
    .single();

  if (error || !data) return null;
  return data.id;
}

export async function deleteTemplate(
  userId: string,
  id: number,
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("transaction_templates")
    .delete()
    .eq("user_id", userId)
    .eq("id", id);

  return !error;
}

export async function logTemplateForDate(
  userId: string,
  id: number,
  date: string,
): Promise<boolean> {
  const supabase = await createClient();

  // Fetch the template
  const { data: template, error: fetchError } = await supabase
    .from("transaction_templates")
    .select("amount_minor, type, category_id, description, merchant")
    .eq("user_id", userId)
    .eq("id", id)
    .single();

  if (fetchError || !template) return false;

  // Insert transaction
  const { error: insertError } = await supabase.from("transactions").insert({
    amount_minor: template.amount_minor,
    type: template.type,
    category_id: template.category_id,
    description: template.description,
    merchant: template.merchant,
    transaction_date: date,
    user_id: userId,
  });

  return !insertError;
}

export async function logAllTemplatesForDate(
  userId: string,
  date: string,
): Promise<number> {
  const supabase = await createClient();

  // Fetch all templates
  const { data: templates, error: fetchError } = await supabase
    .from("transaction_templates")
    .select("amount_minor, type, category_id, description, merchant")
    .eq("user_id", userId);

  if (fetchError || !templates || templates.length === 0) return 0;

  // Insert transactions
  const { error: insertError } = await supabase.from("transactions").insert(
    templates.map((t) => ({
      amount_minor: t.amount_minor,
      type: t.type,
      category_id: t.category_id,
      description: t.description,
      merchant: t.merchant,
      transaction_date: date,
      user_id: userId,
    })),
  );

  return insertError ? 0 : templates.length;
}
