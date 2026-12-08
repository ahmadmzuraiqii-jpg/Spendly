"use client";

import { useActionState, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, LoaderCircle } from "lucide-react";
import { createDebtAction } from "@/lib/actions/debts";
import type { Currency, DebtDirection } from "@/db/types";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function AddDebtForm({ currency }: { currency: Currency }) {
  const [direction, setDirection] = useState<DebtDirection>("owed_to_me");
  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const [state, formAction, pending] = useActionState(
    createDebtAction,
    emptyFormState as FormState,
  );

  const [clearedAt, setClearedAt] = useState(0);
  if (state.savedAt && state.savedAt !== clearedAt) {
    setClearedAt(state.savedAt);
    setPersonName("");
    setAmount("");
    setNote("");
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="direction" value={direction} />

      {state.formError ? <Alert variant="error">{state.formError}</Alert> : null}
      {state.success ? <Alert variant="success">{state.success}</Alert> : null}

      <div className="space-y-2">
        <Label>Direction</Label>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {(
            [
              {
                value: "owed_to_me",
                label: "Owed to Me",
                dotClass: "bg-income",
                Icon: ArrowDownLeft,
              },
              {
                value: "i_owe",
                label: "I Owe",
                dotClass: "bg-expense",
                Icon: ArrowUpRight,
              },
            ] as const
          ).map(({ value, label, dotClass, Icon }) => {
            const isActive = direction === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setDirection(value)}
                className={cn(
                  "flex min-h-10 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn("size-2 rounded-full", dotClass)}
                  aria-hidden="true"
                />
                {label}
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <FieldError message={state.errors?.direction} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="debt-person">Person</Label>
          <Input
            id="debt-person"
            name="person_name"
            placeholder={
              direction === "owed_to_me" ? "e.g. Omar" : "e.g. Sara"
            }
            maxLength={80}
            autoComplete="off"
            value={personName}
            aria-invalid={Boolean(state.errors?.person_name)}
            onChange={(event) => setPersonName(event.target.value)}
          />
          <FieldError message={state.errors?.person_name} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="debt-amount">Amount</Label>
          <div className="relative">
            <Input
              id="debt-amount"
              name="amount"
              inputMode="decimal"
              placeholder="0.000"
              autoComplete="off"
              className="pr-16 tabular-nums"
              value={amount}
              aria-invalid={Boolean(state.errors?.amount)}
              onChange={(event) => setAmount(event.target.value)}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
              {currency}
            </span>
          </div>
          <FieldError message={state.errors?.amount} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="debt-note">
          Note
          <span className="font-normal text-muted-foreground"> (optional)</span>
        </Label>
        <Input
          id="debt-note"
          name="note"
          placeholder="e.g. Dinner split, concert ticket"
          maxLength={200}
          autoComplete="off"
          value={note}
          aria-invalid={Boolean(state.errors?.note)}
          onChange={(event) => setNote(event.target.value)}
        />
        <FieldError message={state.errors?.note} />
      </div>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:min-w-36">
          {pending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : null}
          {pending
            ? "Saving…"
            : direction === "owed_to_me"
              ? "Add Owed to Me"
              : "Add I Owe"}
        </Button>
      </div>
    </form>
  );
}
