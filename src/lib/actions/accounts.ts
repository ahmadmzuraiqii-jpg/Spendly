"use server";

import { revalidatePath } from "next/cache";
import * as queries from "@/lib/supabase/queries";
import { getVerifiedUserId } from "@/lib/auth";
import type { FormState } from "@/lib/form-types";
import {
  isValidUuid,
  parseAccountForm,
  parseTransferForm,
} from "@/lib/validation";

const SESSION_EXPIRED: FormState = {
  formError: "Your session expired — sign in again to continue.",
};

function errorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

function logAccountError(action: string, error: unknown): void {
  const err = error as { code?: string; message?: string } | null;
  console.error(`[accounts:${action}] failed`, {
    code: err?.code,
    message: err?.message ?? String(error),
  });
}

function toFormId(formData: FormData): string | null {
  const raw = formData.get("id");
  return typeof raw === "string" && isValidUuid(raw) ? raw.trim() : null;
}

/** Creates an account, or updates it when the form carries an id. */
export async function saveAccountAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await getVerifiedUserId();
  if (!userId) return SESSION_EXPIRED;

  const parsed = parseAccountForm(formData);
  if (!parsed.ok) return { errors: parsed.errors };

  const isEdit = formData.has("id");
  const id = toFormId(formData);
  if (isEdit && !id) return { formError: "This account no longer exists." };

  try {
    if (id) {
      const updated = await queries.updateAccount(userId, id, parsed.value);
      if (!updated) return { formError: "This account no longer exists." };
    } else {
      await queries.createAccount(userId, parsed.value);
    }
  } catch (error) {
    if (errorCode(error) === "23505") {
      return { errors: { name: "You already have an account with that name." } };
    }
    logAccountError("save", error);
    return { formError: "Could not save the account. Please try again." };
  }

  revalidatePath("/", "layout");
  return {
    success: `“${parsed.value.name}” ${isEdit ? "updated" : "added"}.`,
    savedAt: Date.now(),
  };
}

export async function deleteAccountAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await getVerifiedUserId();
  if (!userId) return SESSION_EXPIRED;

  const id = toFormId(formData);
  if (!id) return { formError: "This account no longer exists." };

  try {
    const deleted = await queries.deleteAccount(userId, id);
    if (!deleted) return { formError: "This account can't be removed." };
  } catch (error) {
    // The database refuses to drop an account that entries still point to.
    if (errorCode(error) === "23503") {
      return {
        formError:
          "This account still has transactions, transfers, or debts. Move or delete them first.",
      };
    }
    logAccountError("delete", error);
    return { formError: "Could not remove the account. Please try again." };
  }

  revalidatePath("/", "layout");
  return { success: "Account removed.", savedAt: Date.now() };
}

export async function createTransferAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await getVerifiedUserId();
  if (!userId) return SESSION_EXPIRED;

  const parsed = parseTransferForm(formData);
  if (!parsed.ok) return { errors: parsed.errors };

  try {
    await queries.createTransfer(userId, parsed.value);
  } catch (error) {
    if (errorCode(error) === "23503") {
      return { formError: "One of these accounts no longer exists." };
    }
    logAccountError("transfer", error);
    return { formError: "Could not save the transfer. Please try again." };
  }

  revalidatePath("/", "layout");
  return { success: "Transfer saved.", savedAt: Date.now() };
}

export async function deleteTransferAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await getVerifiedUserId();
  if (!userId) return SESSION_EXPIRED;

  const id = toFormId(formData);
  if (!id) return { formError: "This transfer no longer exists." };

  try {
    const deleted = await queries.deleteTransfer(userId, id);
    if (!deleted) return { formError: "This transfer no longer exists." };
  } catch (error) {
    logAccountError("deleteTransfer", error);
    return { formError: "Could not delete the transfer. Please try again." };
  }

  revalidatePath("/", "layout");
  return { success: "Transfer deleted.", savedAt: Date.now() };
}
