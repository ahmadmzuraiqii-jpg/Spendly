"use client";

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
} from "react";
import { ArrowDownLeft, ArrowUpRight, LoaderCircle } from "lucide-react";
import { createDebtAction } from "@/lib/actions/debts";
import type { AccountRow, Currency, DebtDirection } from "@/db/types";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useActiveView } from "@/components/view/view-provider";
import { NO_ACCOUNT } from "@/lib/validation";
import { ALL_ACCOUNTS } from "@/lib/view";
import { cn } from "@/lib/utils";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function AddDebtForm({
  accounts,
  currency,
  today,
}: {
  accounts: AccountRow[];
  currency: Currency;
  today: string;
}) {
  // A new debt goes to the account being viewed, or else the first one.
  const { accountId: viewedAccount } = useActiveView(accounts, today);
  const [accountId, setAccountId] = useState(
    viewedAccount === ALL_ACCOUNTS
      ? (accounts[0]?.id ?? NO_ACCOUNT)
      : viewedAccount,
  );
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

  // Submitted by hand rather than through `action`: React resets such a form
  // after saving, which would snap the account picker back to its first value.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
        <Label htmlFor="debt-account">
          {direction === "owed_to_me" ? "Lent from" : "Borrowed into"}
        </Label>
        <Select
          id="debt-account"
          name="account_id"
          value={accountId}
          aria-invalid={Boolean(state.errors?.account_id)}
          onChange={(event) => setAccountId(event.target.value)}
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
          <option value={NO_ACCOUNT}>Don’t change any balance</option>
        </Select>
        <FieldError message={state.errors?.account_id} />
        {!state.errors?.account_id ? (
          <p className="text-xs text-muted-foreground">
            {accountId === NO_ACCOUNT
              ? "For a debt where no money moved in or out of your accounts."
              : direction === "owed_to_me"
                ? "Taken out of this account now, and put back when you’re paid back."
                : "Added to this account now, and taken out when you pay it back."}
          </p>
        ) : null}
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
