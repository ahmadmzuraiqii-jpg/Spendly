"use client";

import { useMemo } from "react";
import type { AccountRow, Currency } from "@/db/types";
import type {
  DebtsSummary,
  SavingsSummary,
  TransactionListItem,
} from "@/lib/supabase/queries";
import { DebtsSavingsCards } from "@/components/dashboard/debts-savings-cards";
import { ExpenseBreakdown } from "@/components/dashboard/expense-breakdown";
import { IncomeExpenseChart } from "@/components/dashboard/income-expense-chart";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { ViewFilters } from "@/components/view/view-filters";
import { inAccount, useActiveView } from "@/components/view/view-provider";
import { recentTransactions, summarize } from "@/lib/dashboard";

type DashboardViewProps = {
  transactions: TransactionListItem[];
  accounts: AccountRow[];
  debtsSummary: DebtsSummary;
  savingsSummary: SavingsSummary;
  currency: Currency;
  /** Local "today" supplied by the server page (no `new Date()` here). */
  today: string;
};

/**
 * Client-side dashboard: switching the account or dates recomputes cards, charts and breakdowns instantly without a round
 * trip. All aggregation goes through `src/lib/dashboard.ts`, which keeps
 * money in integer minor units.
 */
export function DashboardView({
  transactions: allTransactions,
  accounts,
  debtsSummary,
  savingsSummary,
  currency,
  today,
}: DashboardViewProps) {
  const view = useActiveView(accounts, today);
  const { accountId, window: dateWindow, monthStartDay } = view;
  const transactions = useMemo(
    () => inAccount(allTransactions, accountId),
    [allTransactions, accountId],
  );
  const summary = useMemo(
    () => summarize(transactions, dateWindow),
    [transactions, dateWindow],
  );
  const recent = useMemo(
    () =>
      recentTransactions(
        transactions.filter(
          (item) =>
            item.transaction_date >= dateWindow.start &&
            item.transaction_date <= dateWindow.end,
        ),
        10,
      ),
    [transactions, dateWindow],
  );

  return (
    <div className="space-y-6">
      <ViewFilters accounts={accounts} currency={currency} view={view} />

      <SummaryCards
        summary={summary}
        currency={currency}
        prevLabel={dateWindow.prevLabel}
      />

      <DebtsSavingsCards
        debtsSummary={debtsSummary}
        savingsSummary={savingsSummary}
        currency={currency}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <IncomeExpenseChart
          className="lg:col-span-3"
          transactions={transactions}
          windowEnd={dateWindow.chartEnd}
          windowLabel={dateWindow.label}
          monthStartDay={monthStartDay}
          currency={currency}
        />
        <ExpenseBreakdown
          className="lg:col-span-2"
          transactions={transactions}
          window={dateWindow}
          currency={currency}
        />
      </div>

      <RecentTransactions
        items={recent}
        currency={currency}
        hasOlder={allTransactions.length > 0}
      />
    </div>
  );
}
