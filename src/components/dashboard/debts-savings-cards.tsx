"use client";

import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
} from "lucide-react";
import type { Currency } from "@/db/types";
import type { DebtsSummary, SavingsSummary } from "@/lib/supabase/queries";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";

export function DebtsSavingsCards({
  debtsSummary,
  savingsSummary,
  currency,
}: {
  debtsSummary: DebtsSummary;
  savingsSummary: SavingsSummary;
  currency: Currency;
}) {
  const rawProgress =
    savingsSummary.totalTargetMinor > 0
      ? (savingsSummary.totalSavedMinor / savingsSummary.totalTargetMinor) * 100
      : 0;
  const clampedProgress = Math.min(100, Math.max(0, rawProgress));
  const roundedProgress = Math.round(rawProgress);

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Link
        href="/debts"
        className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="h-full p-5 transition-colors group-hover:border-accent-strong/50">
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
            {formatMoney(debtsSummary.owedToMeMinor, currency)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {debtsSummary.openOwedToMeCount === 0
                ? "No open debts owed to you"
                : `${debtsSummary.openOwedToMeCount} open ${
                    debtsSummary.openOwedToMeCount === 1 ? "debt" : "debts"
                  }`}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-transform group-hover:translate-x-0.5">
              Debts
              <ArrowRight className="size-3" aria-hidden="true" />
            </span>
          </div>
        </Card>
      </Link>

      <Link
        href="/debts"
        className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="h-full p-5 transition-colors group-hover:border-accent-strong/50">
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
            {formatMoney(debtsSummary.iOweMinor, currency)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {debtsSummary.openIOweCount === 0
                ? "Nothing owed right now"
                : `${debtsSummary.openIOweCount} open ${
                    debtsSummary.openIOweCount === 1 ? "debt" : "debts"
                  }`}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-transform group-hover:translate-x-0.5">
              Debts
              <ArrowRight className="size-3" aria-hidden="true" />
            </span>
          </div>
        </Card>
      </Link>

      <Link
        href="/savings"
        className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="h-full p-5 transition-colors group-hover:border-accent-strong/50">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Total Saved
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"
              aria-hidden="true"
            >
              <PiggyBank className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums">
            {formatMoney(savingsSummary.totalSavedMinor, currency)}
          </p>
          {savingsSummary.goalCount > 0 ? (
            <div className="mt-2 space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-income transition-[width]"
                  style={{ width: `${clampedProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {savingsSummary.goalCount}{" "}
                  {savingsSummary.goalCount === 1 ? "goal" : "goals"} ·{" "}
                  {roundedProgress}%
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-transform group-hover:translate-x-0.5">
                  Savings
                  <ArrowRight className="size-3" aria-hidden="true" />
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Create your first savings goal</span>
              <span className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-transform group-hover:translate-x-0.5">
                Savings
                <ArrowRight className="size-3" aria-hidden="true" />
              </span>
            </div>
          )}
        </Card>
      </Link>
    </div>
  );
}
