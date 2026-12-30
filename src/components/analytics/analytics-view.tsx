"use client";

import { useMemo, useState } from "react";
import type { AccountRow, Currency } from "@/db/types";
import { CategoryAnalysisCard } from "@/components/analytics/category-analysis";
import { InsightsCard } from "@/components/analytics/insights";
import { NetChart } from "@/components/analytics/net-chart";
import { TrendChart } from "@/components/analytics/trend-chart";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { ViewFilters } from "@/components/view/view-filters";
import { inAccount, useActiveView } from "@/components/view/view-provider";
import {
  analyzeCategories,
  buildInsights,
  type AnalyticsRow,
} from "@/lib/analytics";
import { buildMonthBuckets, summarize } from "@/lib/dashboard";

type AnalyticsViewProps = {
  transactions: AnalyticsRow[];
  accounts: AccountRow[];
  currency: Currency;
  /** Local "today" supplied by the server page (no `new Date()` here). */
  today: string;
};

/**
 * Client-side analytics: switching the account or dates makes every summary,
 * chart, and observation recompute instantly without a round trip. All of
 * the maths runs through `src/lib/dashboard.ts` and `src/lib/analytics.ts`,
 * which keep money in integer minor units.
 */
export function AnalyticsView({
  transactions: allTransactions,
  accounts,
  currency,
  today,
}: AnalyticsViewProps) {
  const [months, setMonths] = useState<number>(12);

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
  const buckets = useMemo(
    () =>
      buildMonthBuckets(
        transactions,
        dateWindow.chartEnd,
        months,
        monthStartDay,
      ),
    [transactions, dateWindow.chartEnd, months, monthStartDay],
  );
  const category = useMemo(
    () => analyzeCategories(transactions, dateWindow),
    [transactions, dateWindow],
  );
  const insights = useMemo(
    () =>
      buildInsights({
        transactions,
        window: dateWindow,
        currency,
        monthStartDay,
      }),
    [transactions, dateWindow, currency, monthStartDay],
  );

  return (
    <div className="space-y-6">
      <ViewFilters accounts={accounts} currency={currency} view={view} />

      <SummaryCards
        summary={summary}
        currency={currency}
        prevLabel={dateWindow.prevLabel}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <TrendChart
          className="lg:col-span-3"
          buckets={buckets}
          currency={currency}
          months={months}
          onMonthsChange={setMonths}
        />
        <NetChart className="lg:col-span-2" buckets={buckets} currency={currency} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <CategoryAnalysisCard
          className="lg:col-span-3"
          analysis={category}
          window={dateWindow}
          currency={currency}
        />
        <InsightsCard className="lg:col-span-2" insights={insights} />
      </div>
    </div>
  );
}
