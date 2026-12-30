import { connection } from "next/server";
import { redirect } from "next/navigation";
import * as queries from "@/lib/supabase/queries";
import { getUserId } from "@/lib/auth";
import { AccountsView } from "@/components/accounts/accounts-view";
import { PageHeader } from "@/components/page-header";
import { todayLocalDateString } from "@/lib/dates";

export default async function AccountsPage() {
  await connection();
  const userId = await getUserId();
  if (!userId) {
    redirect("/login");
  }

  const [accounts, transfers, settings] = await Promise.all([
    queries.listAccounts(userId),
    queries.listTransfers(userId),
    queries.getSettings(userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts"
        description="Your bank accounts and cash, each with its own balance. Move money between them without it counting as income or spending."
      />

      <AccountsView
        accounts={accounts}
        transfers={transfers}
        currency={settings.currency}
        today={todayLocalDateString()}
      />
    </div>
  );
}
