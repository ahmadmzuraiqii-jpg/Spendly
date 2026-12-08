"use client";

import { useMemo } from "react";
import { PiggyBank, Target, TrendingUp } from "lucide-react";
import type { Currency, SavingsGoalRow } from "@/db/types";
import { formatMoney } from "@/lib/money";
import { CreateGoalForm } from "@/components/savings/create-goal-form";
import { GoalCard } from "@/components/savings/goal-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export function SavingsView({
  goals,
  currency,
}: {
  goals: SavingsGoalRow[];
  currency: Currency;
}) {
  const summary = useMemo(() => {
    let totalSavedMinor = 0;
    let totalTargetMinor = 0;
    let reachedCount = 0;

    for (const goal of goals) {
      totalSavedMinor += goal.current_amount_minor;
      totalTargetMinor += goal.target_amount_minor;
      if (goal.current_amount_minor >= goal.target_amount_minor) {
        reachedCount += 1;
      }
    }

    const rawPercent =
      totalTargetMinor > 0 ? (totalSavedMinor / totalTargetMinor) * 100 : 0;

    return {
      totalSavedMinor,
      totalTargetMinor,
      reachedCount,
      rawPercent: Math.round(rawPercent),
      clampedPercent: Math.min(100, Math.max(0, rawPercent)),
    };
  }, [goals]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Total Saved
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-income/10 text-income"
              aria-hidden="true"
            >
              <PiggyBank className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-income tabular-nums">
            {formatMoney(summary.totalSavedMinor, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Across {goals.length} {goals.length === 1 ? "goal" : "goals"}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Total Targets
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"
              aria-hidden="true"
            >
              <Target className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums">
            {formatMoney(summary.totalTargetMinor, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.reachedCount}{" "}
            {summary.reachedCount === 1 ? "goal reached" : "goals reached"}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Overall Progress
            </span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground"
              aria-hidden="true"
            >
              <TrendingUp className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-foreground tabular-nums">
            {summary.rawPercent}%
          </p>
          <div
            role="progressbar"
            aria-label="Overall savings progress"
            aria-valuenow={Math.min(100, summary.rawPercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-income transition-[width] duration-300"
              style={{ width: `${summary.clampedPercent}%` }}
            />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create savings goal</CardTitle>
          <CardDescription>
            Track money set aside for specific targets. Deposits and withdrawals
            stay separate from your income and expenses.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateGoalForm currency={currency} />
        </CardContent>
      </Card>

      {goals.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No savings goals yet"
          description="Create your first goal above to start tracking deposits and progress."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} currency={currency} />
          ))}
        </div>
      )}
    </div>
  );
}
