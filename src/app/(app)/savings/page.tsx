import { connection } from "next/server";
import { redirect } from "next/navigation";
import * as queries from "@/lib/supabase/queries";
import { getUserId } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { SavingsView } from "@/components/savings/savings-view";

export default async function SavingsPage() {
  await connection();
  const userId = await getUserId();
  if (!userId) {
    redirect("/login");
  }

  const [goals, settings] = await Promise.all([
    queries.listSavingsGoals(userId),
    queries.getSettings(userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings Goals"
        description="Set targets and track deposits and withdrawals toward your goals, kept separate from daily spending."
      />

      <SavingsView goals={goals} currency={settings.currency} />
    </div>
  );
}
