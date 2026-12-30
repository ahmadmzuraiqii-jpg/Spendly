import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import * as queries from "@/lib/supabase/queries";
import { getUserId } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { TransactionForm } from "@/components/transaction-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMinorForInput } from "@/lib/money";
import { todayLocalDateString } from "@/lib/dates";
import { isValidUuid } from "@/lib/validation";

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const userId = await getUserId();
  if (!userId) {
    redirect("/login");
  }

  const { id: idRaw } = await params;
  const id = idRaw.trim();
  if (!isValidUuid(id)) {
    notFound();
  }

  const [transaction, categories, settings, accounts] = await Promise.all([
    queries.getTransaction(userId, id),
    queries.listCategoryOptions(userId),
    queries.getSettings(userId),
    queries.listAccounts(userId),
  ]);
  if (!transaction) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit transaction"
        description="Update the details of this entry. Changes are saved to the local database immediately."
        backHref="/transactions"
        backLabel="All transactions"
      />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>
            {transaction.type === "income" ? "Income entry" : "Expense entry"}
          </CardTitle>
          {transaction.updated_at ? (
            <CardDescription>
              Last updated{" "}
              {new Date(transaction.updated_at).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </CardDescription>
          ) : null}
        </CardHeader>
        <CardContent>
          <TransactionForm
            categories={categories}
            accounts={accounts}
            currency={settings.currency}
            today={todayLocalDateString()}
            initial={{
              id: transaction.id,
              amount: formatMinorForInput(transaction.amount_minor),
              type: transaction.type,
              categoryId: transaction.category_id,
              accountId: transaction.account_id,
              date: transaction.transaction_date,
              description: transaction.description ?? "",
              merchant: transaction.merchant ?? "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
