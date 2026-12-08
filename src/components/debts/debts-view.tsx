"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Scale,
} from "lucide-react";
import type { Currency, DebtDirection, DebtRow, DebtStatus } from "@/db/types";
import { formatMoney } from "@/lib/money";
import { AddDebtForm } from "@/components/debts/add-debt-form";
import { DebtRowItem } from "@/components/debts/debt-row";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

type DirectionFilter = "all" | DebtDirection;

export function DebtsView({
  debts,
  currency,
}: {
  debts: DebtRow[];
  currency: Currency;
}) {
  const [statusFilter, setStatusFilter] = useState<DebtStatus>("open");
  const [directionFilter, setDirectionFilter] =
    useState<DirectionFilter>("all");

  const stats = useMemo(() => {
    let owedToMeMinor = 0;
    let iOweMinor = 0;
    let openCount = 0;
    let settledCount = 0;

    for (const debt of debts) {
      if (debt.status === "open") {
        openCount += 1;
        if (debt.direction === "owed_to_me") {
          owedToMeMinor += debt.amount_minor;
        } else {
          iOweMinor += debt.amount_minor;
        }
      } else {
        settledCount += 1;
      }
    }

    return {
      owedToMeMinor,
      iOweMinor,
      netMinor: owedToMeMinor - iOweMinor,
      openCount,
      settledCount,
    };
  }, [debts]);

  const filteredDebts = useMemo(
    () =>
      debts.filter(
        (debt) =>
          debt.status === statusFilter &&
          (directionFilter === "all" || debt.direction === directionFilter),
      ),
    [debts, statusFilter, directionFilter],
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Owed to Me
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-income/10 text-income"
              aria-hidden="true"
            >
              <ArrowDownLeft className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-income tabular-nums">
            {formatMoney(stats.owedToMeMinor, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Open receivables
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              I Owe
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-expense/10 text-expense"
              aria-hidden="true"
            >
              <ArrowUpRight className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-expense tabular-nums">
            {formatMoney(stats.iOweMinor, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Open payables</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Net Debt Balance
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"
              aria-hidden="true"
            >
              <Scale className="size-4" />
            </span>
          </div>
          <p
            className={cn(
              "mt-3 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              stats.netMinor > 0
                ? "text-income"
                : stats.netMinor < 0
                  ? "text-expense"
                  : "text-foreground",
            )}
          >
            {formatMoney(stats.netMinor, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {stats.netMinor > 0
              ? "Net owed to you"
              : stats.netMinor < 0
                ? "Net you owe"
                : "All square"}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add debt</CardTitle>
          <CardDescription>
            Record money someone owes you or money you owe someone. Debts do not
            affect monthly income or expense totals.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddDebtForm currency={currency} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Debt status"
            className="inline-flex w-fit rounded-lg bg-muted p-1"
          >
            {(
              [
                { value: "open", label: `Open (${stats.openCount})` },
                { value: "settled", label: `Settled (${stats.settledCount})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={cn(
                    "min-h-9 rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Filter by direction"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { value: "all", label: "All" },
                { value: "owed_to_me", label: "Owed to Me" },
                { value: "i_owe", label: "I Owe" },
              ] as const
            ).map((option) => {
              const active = directionFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDirectionFilter(option.value)}
                  className={cn(
                    "min-h-8 rounded-lg border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary/40 bg-accent text-accent-foreground"
                      : "border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent>
          {filteredDebts.length === 0 ? (
            <EmptyState
              icon={HandCoins}
              title={
                statusFilter === "open"
                  ? "No open debts here"
                  : "No settled debts yet"
              }
              description={
                debts.length === 0
                  ? "Use the form above or check “Someone owes me for this” when logging an expense."
                  : "Try switching the status tab or direction filter."
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {filteredDebts.map((debt) => (
                <DebtRowItem key={debt.id} debt={debt} currency={currency} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
