import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"

import { AccountIdentity } from "./account/identity"
import { AccountMembershipTab } from "./account/membership-tab"
import { AccountNotificationsTab } from "./account/notifications-tab"
import { AccountProfileTab } from "./account/profile-tab"
import { AccountReferralTab } from "./account/referral-tab"
import { AccountSubscriptionsTab } from "./account/subscriptions-tab"
import { AccountWalletTab } from "./account/wallet-tab"

const TABS = [
  { value: "profile", key: "account.settings" },
  { value: "subscriptions", key: "account.subscriptionsTab" },
  { value: "wallet", key: "account.walletTab" },
  { value: "notifications", key: "account.notificationsTab" },
  { value: "membership", key: "account.membershipTab" },
  { value: "referral", key: "account.referralTab" },
] as const

export function AccountPage() {
  const { t } = useI18n()
  const [tab, setTab] = useState<string>("profile")
  const query = useQuery({
    queryKey: ["account"],
    queryFn: accountApi.me,
  })

  if (query.isLoading) {
    return <LoadingState />
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const user = query.data
  const currency = user.currency ?? "CNY"

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <AccountIdentity user={user} />

      <Tabs value={tab} onValueChange={(value) => setTab(value ?? "profile")}>
        <TabsList>
          {TABS.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>
              {t(item.key)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="profile" className="mt-4">
          <AccountProfileTab user={user} />
        </TabsContent>
        <TabsContent value="subscriptions" className="mt-4">
          <AccountSubscriptionsTab currency={currency} />
        </TabsContent>
        <TabsContent value="wallet" className="mt-4">
          <AccountWalletTab currency={currency} />
        </TabsContent>
        <TabsContent value="notifications" className="mt-4">
          <AccountNotificationsTab user={user} />
        </TabsContent>
        <TabsContent value="membership" className="mt-4">
          <AccountMembershipTab user={user} />
        </TabsContent>
        <TabsContent value="referral" className="mt-4">
          <AccountReferralTab currency={currency} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
