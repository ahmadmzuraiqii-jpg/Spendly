"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { AccountRow, Currency } from "@/db/types";
import { saveAccountAction } from "@/lib/actions/accounts";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { formatMinorForInput } from "@/lib/money";
import { GOAL_PRESET_COLORS } from "@/components/savings/create-goal-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

/** Adds an account, or edits the one passed in. */
export function AccountForm({
  account,
  currency,
  onDone,
}: {
  account?: AccountRow;
  currency: Currency;
  onDone?: () => void;
}) {
  const [name, setName] = useState(account?.name ?? "");
  const [balance, setBalance] = useState(
    account ? formatMinorForInput(account.opening_balance_minor) : "",
  );
  const [color, setColor] = useState(account?.color ?? GOAL_PRESET_COLORS[0]);

  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const result = await saveAccountAction(previous, formData);
      if (result.savedAt) {
        if (!account) {
          setName("");
          setBalance("");
        }
        onDone?.();
      }
      return result;
    },
    emptyFormState,
  );

  const idPrefix = account ? `account-${account.id}` : "account-new";

  return (
    <form action={formAction} className="space-y-4">
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <input type="hidden" name="color" value={color} />

      {state.formError ? <Alert variant="error">{state.formError}</Alert> : null}
      {state.success ? <Alert variant="success">{state.success}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-name`}>Account name</Label>
          <Input
            id={`${idPrefix}-name`}
            name="name"
            placeholder="e.g. Salary bank"
            maxLength={40}
            autoComplete="off"
            value={name}
            aria-invalid={Boolean(state.errors?.name)}
            onChange={(event) => setName(event.target.value)}
          />
          <FieldError message={state.errors?.name} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-balance`}>Starting balance</Label>
          <div className="relative">
            <Input
              id={`${idPrefix}-balance`}
              name="opening_balance"
              placeholder="0.000"
              autoComplete="off"
              className="pr-16 tabular-nums"
              value={balance}
              aria-invalid={Boolean(state.errors?.opening_balance)}
              onChange={(event) => setBalance(event.target.value)}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
              {currency}
            </span>
          </div>
          <FieldError message={state.errors?.opening_balance} />
          {!state.errors?.opening_balance ? (
            <p className="text-xs text-muted-foreground">
              What was in it before the first entry you record here.
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Color">
          {GOAL_PRESET_COLORS.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-label={`Use color ${preset}`}
              aria-pressed={color === preset}
              onClick={() => setColor(preset)}
              className={cn(
                "size-6 rounded-full ring-1 ring-inset ring-black/10 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring",
                color === preset &&
                  "ring-2 ring-ring ring-offset-2 ring-offset-background",
              )}
              style={{ backgroundColor: preset }}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {onDone ? (
            <Button type="button" variant="outline" onClick={onDone}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : null}
            {account ? "Save changes" : "Add account"}
          </Button>
        </div>
      </div>
    </form>
  );
}
