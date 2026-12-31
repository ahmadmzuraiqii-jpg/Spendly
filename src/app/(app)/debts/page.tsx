import { connection } from "next/server";
import { redirect } from "next/navigation";
import * as queries from "@/lib/supabase/queries";
import { getUserId } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { DebtsView } from "@/components/debts/debts-view";
import { todayLocalDateString } from "@/lib/dates";

export default async function DebtsPage() {
  await connection();
  const userId = await getUserId();
  if (!userId) {
    redirect("/login");
  }

  const [debts, settings, accounts] = await Promise.all([
    queries.listDebts(userId),
    queries.getSettings(userId),
    queries.listAccounts(userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Debts"
        description="Track money people owe you and money you owe others. Debts change your account balance, but not your monthly income and expenses."
      />

      <DebtsView
        debts={debts}
        accounts={accounts}
        currency={settings.currency}
        today={todayLocalDateString()}
        monthStartDay={settings.month_start_day}
      />
    </div>
  );
}
