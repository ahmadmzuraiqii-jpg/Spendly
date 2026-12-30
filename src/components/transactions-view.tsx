"use client";

import { useMemo } from "react";
import { ReceiptText } from "lucide-react";
import type { AccountRow, Currency } from "@/db/types";
import type { TransactionListItem } from "@/lib/supabase/queries";
import {
  TransactionList,
  TransactionListEmpty,
} from "@/components/transaction-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewFilters } from "@/components/view/view-filters";
import { inAccount, useActiveView } from "@/components/view/view-provider";

/** The transaction list for the chosen account and dates. */
export function TransactionsView({
  transactions,
  accounts,
  currency,
  today,
}: {
  transactions: TransactionListItem[];
  accounts: AccountRow[];
  currency: Currency;
  today: string;
}) {
  const view = useActiveView(accounts, today, "all-time");
  const { accountId, window } = view;

  const items = useMemo(
    () =>
      inAccount(transactions, accountId).filter(
        (item) =>
          item.transaction_date >= window.start &&
          item.transaction_date <= window.end,
      ),
    [transactions, accountId, window],
  );

  return (
    <div className="space-y-6">
      <ViewFilters accounts={accounts} currency={currency} view={view} />

      {transactions.length === 0 ? (
        <TransactionListEmpty />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No transactions in this view"
          description="Pick another account or a different date range to see more."
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Showing {items.length} of {transactions.length}{" "}
            {transactions.length === 1 ? "transaction" : "transactions"}
          </p>
          <TransactionList items={items} currency={currency} />
        </>
      )}
    </div>
  );
}
