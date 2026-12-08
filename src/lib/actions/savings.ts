"use server";

import { revalidatePath } from "next/cache";
import * as queries from "@/lib/supabase/queries";
import { getVerifiedUserId } from "@/lib/auth";
import type { FormState } from "@/lib/form-types";
import { formatMoney } from "@/lib/money";
import {
  isValidUuid,
  parseSavingsGoalAdjustForm,
  parseSavingsGoalCreateForm,
  parseSavingsGoalUpdateForm,
} from "@/lib/validation";

type SupabaseErrorLike = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

function logSavingsError(action: string, error: unknown): void {
  const err = error as SupabaseErrorLike | null;
  console.error(`[savings:${action}] failed`, {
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

export async function createSavingsGoalAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const parsed = parseSavingsGoalCreateForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors };
  }

  try {
    const goalId = await queries.createSavingsGoal(userId, parsed.value);
    if (!goalId) {
      console.error("[savings:create] insert returned no id");
      return {
        formError: "Could not create the savings goal. Please try again.",
      };
    }
  } catch (error) {
    logSavingsError("create", error);
    return {
      formError: "Could not create the savings goal. Please try again.",
    };
  }

  revalidatePath("/savings");
  revalidatePath("/");

  return {
    success: `Goal "${parsed.value.name}" created.`,
    savedAt: Date.now(),
  };
}

export async function updateSavingsGoalAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This savings goal no longer exists." };
  }

  const parsed = parseSavingsGoalUpdateForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors };
  }

  try {
    const updated = await queries.updateSavingsGoal(userId, id, parsed.value);
    if (!updated) {
      return { formError: "This savings goal no longer exists." };
    }
  } catch (error) {
    logSavingsError("update", error);
    return { formError: "Could not save your changes. Please try again." };
  }

  revalidatePath("/savings");
  revalidatePath("/");

  return {
    success: `Goal "${parsed.value.name}" updated.`,
    savedAt: Date.now(),
  };
}

export async function adjustSavingsGoalAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This savings goal no longer exists." };
  }

  const parsed = parseSavingsGoalAdjustForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors };
  }

  const deltaMinor =
    parsed.value.mode === "withdraw"
      ? -parsed.value.amountMinor
      : parsed.value.amountMinor;

  try {
    const result = await queries.adjustSavingsGoalAmount(
      userId,
      id,
      deltaMinor,
    );

    if (!result.ok) {
      if (result.reason === "not_found") {
        return { formError: "This savings goal no longer exists." };
      }
      if (result.reason === "insufficient_funds") {
        const { currency } = await queries.getSettings(userId);
        return {
          errors: {
            amount: `Cannot withdraw more than the current saved balance (${formatMoney(result.currentAmountMinor ?? 0, currency)}).`,
          },
        };
      }
      if (result.reason === "overflow") {
        return {
          errors: { amount: "That amount would make the total too large." },
        };
      }
      return {
        formError: "This goal was updated elsewhere. Please try again.",
      };
    }
  } catch (error) {
    logSavingsError("adjust", error);
    return {
      formError: "Could not update the savings balance. Please try again.",
    };
  }

  revalidatePath("/savings");
  revalidatePath("/");

  return {
    success:
      parsed.value.mode === "deposit"
        ? "Deposit added to goal."
        : "Withdrawal recorded from goal.",
    savedAt: Date.now(),
  };
}

export async function deleteSavingsGoalAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  if (typeof userId !== "string") return userId;

  const id = toFormId(formData);
  if (!id) {
    return { formError: "This savings goal no longer exists." };
  }

  try {
    const deleted = await queries.deleteSavingsGoal(userId, id);
    if (!deleted) {
      return { formError: "This savings goal no longer exists." };
    }
  } catch (error) {
    logSavingsError("delete", error);
    return {
      formError: "Could not delete this savings goal. Please try again.",
    };
  }

  revalidatePath("/savings");
  revalidatePath("/");

  return {
    success: "Savings goal deleted.",
    savedAt: Date.now(),
  };
}
