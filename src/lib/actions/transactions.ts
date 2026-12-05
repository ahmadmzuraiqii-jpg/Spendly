"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as queries from "@/lib/supabase/queries";
import { getVerifiedUserId } from "@/lib/auth";
import type { FormState } from "@/lib/form-types";
import { isValidUuid, parseTransactionForm } from "@/lib/validation";

type SupabaseErrorLike = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

function logTransactionError(action: string, error: unknown): void {
  const err = error as SupabaseErrorLike | null;
  console.error(`[transactions:${action}] failed`, {
    code: err?.code,
    message: err?.message ?? (error instanceof Error ? error.message : String(error)),
    details: err?.details,
    hint: err?.hint,
  });
}

/**
 * Defense in depth: server actions are POSTs that can be invoked directly,
 * so each one re-verifies the session cookie even though `src/proxy.ts`
 * already gates the request path.
 */
async function requireUser(): Promise<{ formError: string } | string> {
  const userId = await getVerifiedUserId();
  if (userId) return userId;
  return { formError: "Your session expired — sign in again to continue." };
}

async function requireMatchingCategory(
  userId: string,
  categoryId: string,
  type: "income" | "expense",
): Promise<FormState | null> {
  const category = await queries.getCategory(userId, categoryId);

  if (!category) {
    return { errors: { category_id: "Choose a category." } };
  }

  if (category.type !== type) {
    return {
      errors: {
        category_id: "Pick a category that matches the transaction type.",
      },
    };
  }

  return null;
}

function toFormId(formData: FormData): string | null {
  const raw = formData.get("id");
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return isValidUuid(trimmed) ? trimmed : null;
}

export async function createTransactionAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const parsed = parseTransactionForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors };
  }

  const categoryError = await requireMatchingCategory(
    userId,
    parsed.value.categoryId,
    parsed.value.type,
  );
  if (categoryError) {
    return categoryError;
  }

  try {
    const transactionId = await queries.createTransaction(userId, parsed.value);
    if (!transactionId) {
      console.error("[transactions:create] insert returned no id");
      return {
        formError: "Could not save the transaction. Please try again.",
      };
    }
  } catch (error) {
    logTransactionError("create", error);
    return {
      formError: "Could not save the transaction. Please try again.",
    };
  }

  revalidatePath("/transactions");

  return {
    success:
      parsed.value.type === "income"
        ? "Income saved successfully."
        : "Expense saved successfully.",
    savedAt: Date.now(),
  };
}

export async function updateTransactionAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This transaction no longer exists." };
  }

  const parsed = parseTransactionForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors };
  }

  const categoryError = await requireMatchingCategory(
    userId,
    parsed.value.categoryId,
    parsed.value.type,
  );
  if (categoryError) {
    return categoryError;
  }

  try {
    const updated = await queries.updateTransaction(userId, id, parsed.value);
    if (!updated) {
      return { formError: "This transaction no longer exists." };
    }
  } catch (error) {
    logTransactionError("update", error);
    return {
      formError: "Could not save your changes. Please try again.",
    };
  }

  revalidatePath("/transactions");
  redirect("/transactions?saved=edit");
}

export async function deleteTransactionAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This transaction no longer exists." };
  }

  try {
    const deleted = await queries.deleteTransaction(userId, id);
    if (!deleted) {
      return { formError: "This transaction no longer exists." };
    }
  } catch (error) {
    logTransactionError("delete", error);
    return { formError: "Could not delete the transaction. Please try again." };
  }

  // Redirect with a banner param: the deleted row unmounts with the
  // revalidation, so an inline success message would never be seen.
  revalidatePath("/transactions");
  redirect("/transactions?saved=delete");
}
