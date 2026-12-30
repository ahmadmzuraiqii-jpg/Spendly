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

  const [debts, settings] = await Promise.all([
    queries.listDebts(userId),
    queries.getSettings(userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Debts"
        description="Track money people owe you and money you owe others, kept separate from your monthly income and expenses."
      />

      <DebtsView
        debts={debts}
        currency={settings.currency}
        today={todayLocalDateString()}
        monthStartDay={settings.month_start_day}
      />
    </div>
  );
}
