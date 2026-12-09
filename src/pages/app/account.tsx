import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  BellIcon,
  CreditCardIcon,
  GiftIcon,
  ShieldIcon,
  UserIcon,
  UserPlusIcon,
  WalletIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { accountApi } from "@/lib/api/account"

import { AccountIdentity } from "./account/identity"
import { AccountMembershipTab } from "./account/membership-tab"
import { AccountNotificationsTab } from "./account/notifications-tab"
import { AccountProfileSection } from "./account/profile-section"
import { AccountReferralTab } from "./account/referral-tab"
import { AccountSecuritySection } from "./account/security-section"
import { AccountSubscriptionsTab } from "./account/subscriptions-tab"
import { AccountWalletTab } from "./account/wallet-tab"

type SectionKey =
  | "profile"
  | "security"
  | "wallet"
  | "subscriptions"
  | "notifications"
  | "membership"
  | "referral"

const SECTIONS: Array<{
  value: SectionKey
  label: MessageKey
  icon: typeof UserIcon
}> = [
  { value: "profile", label: "account.profile", icon: UserIcon },
  { value: "security", label: "account.security", icon: ShieldIcon },
  { value: "wallet", label: "account.walletTab", icon: WalletIcon },
  {
    value: "subscriptions",
    label: "account.subscriptionsTab",
    icon: CreditCardIcon,
  },
  { value: "notifications", label: "account.notificationsTab", icon: BellIcon },
  { value: "membership", label: "account.membershipTab", icon: GiftIcon },
  { value: "referral", label: "account.referralTab", icon: UserPlusIcon },
]

export function AccountPage() {
  const { t } = useI18n()
  const [section, setSection] = useState<SectionKey>("profile")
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <AccountIdentity user={user} />

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav
          aria-label={t("common.account")}
          className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0"
        >
          {SECTIONS.map((item) => {
            const Icon = item.icon
            const active = section === item.value
            return (
              <Button
                key={item.value}
                variant={active ? "secondary" : "ghost"}
                className="shrink-0 justify-start gap-2 whitespace-nowrap lg:w-full"
                aria-current={active ? "page" : undefined}
                onClick={() => setSection(item.value)}
              >
                <Icon />
                {t(item.label)}
              </Button>
            )
          })}
        </nav>

        <div className="min-w-0">
          {section === "profile" && <AccountProfileSection user={user} />}
          {section === "security" && <AccountSecuritySection user={user} />}
          {section === "wallet" && <AccountWalletTab currency={currency} />}
          {section === "subscriptions" && (
            <AccountSubscriptionsTab currency={currency} />
          )}
          {section === "notifications" && (
            <AccountNotificationsTab user={user} />
          )}
          {section === "membership" && <AccountMembershipTab user={user} />}
          {section === "referral" && <AccountReferralTab currency={currency} />}
        </div>
      </div>
    </div>
  )
}
