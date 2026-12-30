"use client";

import { useActionState, useMemo, useState } from "react";
import { ArrowRight, ArrowRightLeft, Pencil, Trash2 } from "lucide-react";
import type { AccountRow, Currency, TransferRow } from "@/db/types";
import {
  deleteAccountAction,
  deleteTransferAction,
} from "@/lib/actions/accounts";
import { formatDisplayDate } from "@/lib/dates";
import { emptyFormState } from "@/lib/form-types";
import { formatMoney } from "@/lib/money";
import { ALL_ACCOUNTS } from "@/lib/view";
import { AccountForm, FieldError } from "@/components/accounts/account-form";
import { TransferForm } from "@/components/accounts/transfer-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewFilters } from "@/components/view/view-filters";
import { useActiveView } from "@/components/view/view-provider";

function AccountItem({
  account,
  currency,
}: {
  account: AccountRow;
  currency: Currency;
}) {
  const [editing, setEditing] = useState(false);
  const [state, deleteAction, deleting] = useActionState(
    deleteAccountAction,
    emptyFormState,
  );

  if (editing) {
    return (
      <li className="py-4">
        <AccountForm
          account={account}
          currency={currency}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: account.color }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {account.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {account.entry_count}{" "}
            {account.entry_count === 1 ? "entry" : "entries"} · started at{" "}
            {formatMoney(account.opening_balance_minor, currency)}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
          {formatMoney(account.balance_minor, currency)}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setEditing(true)}
          aria-label={`Edit ${account.name}`}
          title="Edit account"
        >
          <Pencil aria-hidden="true" />
        </Button>
        {/* The first account catches entries saved without one, so it stays. */}
        {!account.is_default ? (
          <form
            action={deleteAction}
            onSubmit={(event) => {
              if (!window.confirm(`Remove the account “${account.name}”?`)) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={account.id} />
            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              disabled={deleting}
              aria-label={`Remove ${account.name}`}
              title="Remove account"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </form>
        ) : null}
      </div>
      <FieldError message={state.formError} />
    </li>
  );
}

function TransferItem({
  transfer,
  names,
  accountId,
  currency,
}: {
  transfer: TransferRow;
  names: Map<string, string>;
  accountId: string;
  currency: Currency;
}) {
  const [state, deleteAction, deleting] = useActionState(
    deleteTransferAction,
    emptyFormState,
  );
  // Signed only when looking at one account; in total nothing came or went.
  const sign =
    accountId === ALL_ACCOUNTS
      ? ""
      : transfer.to_account_id === accountId
        ? "+"
        : "−";

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
            {names.get(transfer.from_account_id)}
            <ArrowRight
              className="size-3.5 text-muted-foreground"
              aria-label="to"
            />
            {names.get(transfer.to_account_id)}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {formatDisplayDate(transfer.transfer_date)}
            {transfer.note ? ` · ${transfer.note}` : ""}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
          {sign}
          {formatMoney(transfer.amount_minor, currency)}
        </span>
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (
              !window.confirm(
                "Delete this transfer? Both balances go back to what they were.",
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="id" value={transfer.id} />
          <Button
            type="submit"
            variant="ghost"
            size="icon-sm"
            disabled={deleting}
            aria-label="Delete transfer"
            title="Delete transfer"
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </form>
      </div>
      <FieldError message={state.formError} />
    </li>
  );
}

export function AccountsView({
  accounts,
  transfers,
  currency,
  today,
}: {
  accounts: AccountRow[];
  transfers: TransferRow[];
  currency: Currency;
  today: string;
}) {
  const view = useActiveView(accounts, today, "all-time");
  const { accountId, window } = view;
  const names = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.name])),
    [accounts],
  );
  const visibleTransfers = transfers.filter(
    (transfer) =>
      transfer.transfer_date >= window.start &&
      transfer.transfer_date <= window.end &&
      (accountId === ALL_ACCOUNTS ||
        transfer.from_account_id === accountId ||
        transfer.to_account_id === accountId),
  );
  const totalMinor = accounts.reduce(
    (total, account) => total + account.balance_minor,
    0,
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>Your accounts</CardTitle>
          <p className="text-sm text-muted-foreground">
            Total{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {formatMoney(totalMinor, currency)}
            </span>
          </p>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {accounts.map((account) => (
              <AccountItem
                key={account.id}
                account={account}
                currency={currency}
              />
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add account</CardTitle>
          <CardDescription>
            For example your second bank, a card, or cash.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AccountForm currency={currency} />
        </CardContent>
      </Card>

      {accounts.length > 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>Transfer between accounts</CardTitle>
            <CardDescription>
              Changes both balances. Your total, income, and expenses stay the
              same.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TransferForm
              accounts={accounts}
              currency={currency}
              today={today}
            />
          </CardContent>
        </Card>
      ) : null}

      {transfers.length > 0 ? (
        <section className="space-y-4" aria-labelledby="transfers-heading">
          <h2
            id="transfers-heading"
            className="text-lg font-semibold tracking-[-0.02em] text-foreground"
          >
            Transfers
          </h2>
          <ViewFilters accounts={accounts} currency={currency} view={view} />
          {visibleTransfers.length > 0 ? (
            <Card className="px-5 py-2">
              <ul className="divide-y divide-border">
                {visibleTransfers.map((transfer) => (
                  <TransferItem
                    key={transfer.id}
                    transfer={transfer}
                    names={names}
                    accountId={accountId}
                    currency={currency}
                  />
                ))}
              </ul>
            </Card>
          ) : (
            <EmptyState
              icon={ArrowRightLeft}
              title="No transfers in this view"
              description="Pick another account or a different date range to see more."
            />
          )}
        </section>
      ) : null}
    </div>
  );
}
