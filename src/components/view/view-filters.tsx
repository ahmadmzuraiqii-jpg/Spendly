"use client";

import type { AccountRow, Currency } from "@/db/types";
import { RangeFilter } from "@/components/dashboard/range-filter";
import type { ActiveView } from "@/components/view/view-provider";
import { formatMoney } from "@/lib/money";
import { ALL_ACCOUNTS } from "@/lib/view";
import { cn } from "@/lib/utils";

/** Account choice (each with its current balance) plus the from/to dates. */
export function ViewFilters({
  accounts,
  currency,
  view,
}: {
  accounts: readonly AccountRow[];
  currency: Currency;
  view: ActiveView;
}) {
  const totalMinor = accounts.reduce(
    (total, account) => total + account.balance_minor,
    0,
  );
  const options = [
    {
      id: ALL_ACCOUNTS,
      name: "All accounts",
      color: null as string | null,
      balanceMinor: totalMinor,
    },
    ...accounts.map((account) => ({
      id: account.id,
      name: account.name,
      color: account.color as string | null,
      balanceMinor: account.balance_minor,
    })),
  ];

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Account"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      >
        {options.map((option) => {
          const active = view.accountId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => view.selectAccount(option.id)}
              className={cn(
                "min-w-0 rounded-xl border bg-card px-4 py-3 text-left shadow-card transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:bg-muted/50",
              )}
            >
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                {option.color ? (
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: option.color }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="truncate">{option.name}</span>
              </span>
              <span
                className={cn(
                  "mt-1 block truncate text-lg font-semibold tracking-[-0.01em] tabular-nums",
                  option.balanceMinor < 0 ? "text-expense" : "text-foreground",
                )}
              >
                {formatMoney(option.balanceMinor, currency)}
              </span>
              <span className="text-[11px] text-muted-foreground">
                Balance now
              </span>
            </button>
          );
        })}
      </div>

      <RangeFilter
        value={view.rangeId}
        customFrom={view.customFrom}
        customTo={view.customTo}
        window={view.window}
        onChange={view.selectRange}
        onCustomFromChange={(value) => view.setDates(value, view.customTo)}
        onCustomToChange={(value) => view.setDates(view.customFrom, value)}
      />
    </div>
  );
}
