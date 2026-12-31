"use server";

import { revalidatePath } from "next/cache";
import * as queries from "@/lib/supabase/queries";
import { getVerifiedUserId } from "@/lib/auth";
import type { FormState } from "@/lib/form-types";
import { isValidUuid, parseDebtForm } from "@/lib/validation";

type SupabaseErrorLike = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

function logDebtError(action: string, error: unknown): void {
  const err = error as SupabaseErrorLike | null;
  console.error(`[debts:${action}] failed`, {
    code: err?.code,
    message:
      err?.message ?? (error instanceof Error ? error.message : String(error)),
    details: err?.details,
    hint: err?.hint,
  });
}

async function requireUser(): Promise<{ formError: string } | string> {
  const userId = await getVerifiedUserId();
  if (userId) return userId;
  return { formError: "Your session expired — sign in again to continue." };
}

function toFormId(formData: FormData): string | null {
  const raw = formData.get("id");
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return isValidUuid(trimmed) ? trimmed : null;
}

export async function createDebtAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const parsed = parseDebtForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors };
  }

  const { accountId } = parsed.value;
  if (accountId && !(await queries.accountExists(userId, accountId))) {
    return { errors: { account_id: "Choose an account." } };
  }

  try {
    const debtId = await queries.createDebt(userId, parsed.value);
    if (!debtId) {
      console.error("[debts:create] insert returned no id");
      return { formError: "Could not save the debt. Please try again." };
    }
  } catch (error) {
    logDebtError("create", error);
    return { formError: "Could not save the debt. Please try again." };
  }

  revalidatePath("/debts");
  revalidatePath("/");

  return {
    success:
      parsed.value.direction === "owed_to_me"
        ? `Added debt owed to you by ${parsed.value.personName}.`
        : `Added debt you owe to ${parsed.value.personName}.`,
    savedAt: Date.now(),
  };
}

export async function settleDebtAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This debt no longer exists." };
  }

  try {
    const updated = await queries.settleDebt(userId, id);
    if (!updated) {
      return { formError: "This debt no longer exists." };
    }
  } catch (error) {
    logDebtError("settle", error);
    return { formError: "Could not mark this debt as settled. Please try again." };
  }

  revalidatePath("/debts");
  revalidatePath("/");

  return {
    success: "Debt marked as settled.",
    savedAt: Date.now(),
  };
}

export async function reopenDebtAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This debt no longer exists." };
  }

  try {
    const updated = await queries.reopenDebt(userId, id);
    if (!updated) {
      return { formError: "This debt no longer exists." };
    }
  } catch (error) {
    logDebtError("reopen", error);
    return { formError: "Could not reopen this debt. Please try again." };
  }

  revalidatePath("/debts");
  revalidatePath("/");

  return {
    success: "Debt reopened.",
    savedAt: Date.now(),
  };
}

export async function deleteDebtAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This debt no longer exists." };
  }

  try {
    const deleted = await queries.deleteDebt(userId, id);
    if (!deleted) {
      return { formError: "This debt no longer exists." };
    }
  } catch (error) {
    logDebtError("delete", error);
    return { formError: "Could not delete this debt. Please try again." };
  }

  revalidatePath("/debts");
  revalidatePath("/");

  return {
    success: "Debt deleted.",
    savedAt: Date.now(),
  };
}
