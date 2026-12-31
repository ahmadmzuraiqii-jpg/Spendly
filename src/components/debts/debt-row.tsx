"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  CheckCircle2,
  Link2,
  LoaderCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  deleteDebtAction,
  reopenDebtAction,
  settleDebtAction,
} from "@/lib/actions/debts";
import type { Currency, DebtRow } from "@/db/types";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { formatTimestampDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DebtRowItem({
  debt,
  accountName,
  currency,
}: {
  debt: DebtRow;
  /** Missing when the debt doesn't change a balance. */
  accountName?: string;
  currency: Currency;
}) {
  const [settleState, settleAction, settling] = useActionState(
    settleDebtAction,
    emptyFormState as FormState,
  );
  const [reopenState, reopenAction, reopening] = useActionState(
    reopenDebtAction,
    emptyFormState as FormState,
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteDebtAction,
    emptyFormState as FormState,
  );

  const rowError =
    settleState.formError ?? reopenState.formError ?? deleteState.formError;
  const isOwedToMe = debt.direction === "owed_to_me";
  const isBusy = settling || reopening || deleting;

  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">
              {debt.person_name}
            </span>
            <Badge variant={isOwedToMe ? "income" : "expense"}>
              {isOwedToMe ? "Owed to Me" : "I Owe"}
            </Badge>
            {debt.transaction_id ? (
              <Link
                href={`/transactions/${debt.transaction_id}/edit`}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                title="View linked expense"
              >
                <Link2 className="size-3" aria-hidden="true" />
                Linked expense
              </Link>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>Added {formatTimestampDate(debt.created_at)}</span>
            {debt.status === "settled" && debt.settled_at ? (
              <span>· Settled {formatTimestampDate(debt.settled_at)}</span>
            ) : null}
            <span>· {accountName ?? "Not in any balance"}</span>
            {debt.note ? <span>· {debt.note}</span> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <span
            className={cn(
              "text-base font-semibold tabular-nums",
              debt.status === "settled"
                ? "text-muted-foreground line-through"
                : isOwedToMe
                  ? "text-income"
                  : "text-expense",
            )}
          >
            {formatMoney(debt.amount_minor, currency)}
          </span>

          <div className="flex items-center gap-1.5">
            {debt.status === "open" ? (
              <form action={settleAction}>
                <input type="hidden" name="id" value={debt.id} />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                >
                  {settling ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 aria-hidden="true" />
                  )}
                  {isOwedToMe ? "Mark Paid Back" : "Mark Paid"}
                </Button>
              </form>
            ) : (
              <form action={reopenAction}>
                <input type="hidden" name="id" value={debt.id} />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                >
                  {reopening ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw aria-hidden="true" />
                  )}
                  Reopen
                </Button>
              </form>
            )}

            <form
              action={deleteAction}
              onSubmit={(event) => {
                const confirmed = window.confirm(
                  `Delete debt with "${debt.person_name}" (${formatMoney(
                    debt.amount_minor,
                    currency,
                  )})? This cannot be undone.`,
                );
                if (!confirmed) {
                  event.preventDefault();
                }
              }}
            >
              <input type="hidden" name="id" value={debt.id} />
              <Button
                type="submit"
                variant="ghost"
                size="icon-sm"
                disabled={isBusy}
                aria-label={`Delete debt with ${debt.person_name}`}
                title="Delete"
                className="text-muted-foreground hover:text-destructive"
              >
                {deleting ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 aria-hidden="true" />
                )}
              </Button>
            </form>
          </div>
        </div>
      </div>

      {rowError ? (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {rowError}
        </p>
      ) : null}
    </div>
  );
}
