"use client";

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
} from "react";
import { LoaderCircle } from "lucide-react";
import type { AccountRow, Currency } from "@/db/types";
import { createTransferAction } from "@/lib/actions/accounts";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { FieldError } from "@/components/accounts/account-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export function TransferForm({
  accounts,
  currency,
  today,
}: {
  accounts: AccountRow[];
  currency: Currency;
  today: string;
}) {
  const [fromId, setFromId] = useState(accounts[0]?.id ?? "");
  const [toId, setToId] = useState(accounts[1]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");

  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const result = await createTransferAction(previous, formData);
      if (result.savedAt) {
        setAmount("");
        setNote("");
      }
      return result;
    },
    emptyFormState,
  );

  // Submitted by hand rather than through `action`: React resets such a form
  // after saving, which would snap the account pickers back to their first
  // values and send the next entry to the wrong account.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  const options = accounts.map((account) => (
    <option key={account.id} value={account.id}>
      {account.name}
    </option>
  ));

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {state.formError ? <Alert variant="error">{state.formError}</Alert> : null}
      {state.success ? <Alert variant="success">{state.success}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="transfer-from">From</Label>
          <Select
            id="transfer-from"
            name="from_account_id"
            value={fromId}
            aria-invalid={Boolean(state.errors?.from_account_id)}
            onChange={(event) => setFromId(event.target.value)}
          >
            {options}
          </Select>
          <FieldError message={state.errors?.from_account_id} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transfer-to">To</Label>
          <Select
            id="transfer-to"
            name="to_account_id"
            value={toId}
            aria-invalid={Boolean(state.errors?.to_account_id)}
            onChange={(event) => setToId(event.target.value)}
          >
            {options}
          </Select>
          <FieldError message={state.errors?.to_account_id} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transfer-amount">Amount ({currency})</Label>
          <Input
            id="transfer-amount"
            name="amount"
            inputMode="decimal"
            placeholder="0.000"
            autoComplete="off"
            className="tabular-nums"
            value={amount}
            aria-invalid={Boolean(state.errors?.amount)}
            onChange={(event) => setAmount(event.target.value)}
          />
          <FieldError message={state.errors?.amount} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transfer-date">Date</Label>
          <Input
            id="transfer-date"
            name="date"
            type="date"
            value={date}
            aria-invalid={Boolean(state.errors?.date)}
            onChange={(event) => setDate(event.target.value)}
          />
          <FieldError message={state.errors?.date} />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="transfer-note">
            Note
            <span className="font-normal text-muted-foreground"> (optional)</span>
          </Label>
          <Input
            id="transfer-note"
            name="note"
            maxLength={200}
            autoComplete="off"
            value={note}
            aria-invalid={Boolean(state.errors?.note)}
            onChange={(event) => setNote(event.target.value)}
          />
          <FieldError message={state.errors?.note} />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : null}
          Save transfer
        </Button>
      </div>
    </form>
  );
}
