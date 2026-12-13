import { api, requestBlob } from "./client"
import type {
  AddonChangeResult,
  AddonQuote,
  AddonValues,
  Invoice,
  InvoiceListResponse,
  PlanChangeResult,
  RechargeOrder,
  RechargeOrderListResponse,
  RenewalOption,
  Subscription,
  SubscriptionListResponse,
  SwitchPlan,
  Wallet,
} from "./types"

export type PaymentAttempt = {
  id: string
  status?: string
  method?: string
  amount?: string | number
  currency?: string
  createdAt?: string
  paidAt?: string
  presentation?: {
    type?: string
    payload?: string
  }
}

export type PaymentMethod = {
  id: string
  labelKey?: string
  label?: string
  kind?: string
  enabled?: boolean
}

export const billingApi = {
  wallet: () => api.get<Wallet>("/api/client/wallet/"),

  rechargeOrders: (query?: { limit?: number; offset?: number }) =>
    api.get<RechargeOrderListResponse>("/api/client/recharge-orders/", {
      query,
    }),
  createRechargeOrder: (payload: { amount: string; paymentMethod?: string }) =>
    api.post<RechargeOrder>("/api/client/recharge-orders/", payload),
  cancelRechargeOrder: (id: string) =>
    api.post<unknown>(
      `/api/client/recharge-orders/${encodeURIComponent(id)}/cancel/`
    ),
  checkoutRechargeOrder: (
    id: string,
    payload: { method: string; returnUrl?: string; couponCode?: string }
  ) =>
    api.post<PaymentAttempt>(
      `/api/client/recharge-orders/${encodeURIComponent(id)}/checkout/`,
      payload
    ),
  redeemCode: (code: string) =>
    api.post<{ wallet?: Wallet }>("/api/client/redeem-code/", { code }),

  paymentMethods: (query: {
    context?: string
    platform?: string
    amount?: string
  }) =>
    api.get<{ methods: PaymentMethod[] }>("/api/client/payment-methods/", {
      query,
    }),
  paymentAttempt: (id: string) =>
    api.get<PaymentAttempt>(
      `/api/client/payment-attempts/${encodeURIComponent(id)}/`
    ),
  switchPaymentAttempt: (
    id: string,
    payload: { method: string; returnUrl?: string }
  ) =>
    api.post<PaymentAttempt>(
      `/api/client/payment-attempts/${encodeURIComponent(id)}/switch/`,
      payload
    ),

  subscriptions: (query?: {
    q?: string
    status?: string
    limit?: number
    offset?: number
  }) =>
    api.get<SubscriptionListResponse>("/api/client/subscriptions/", { query }),
  subscription: (id: string) =>
    api.get<Subscription>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/`
    ),
  subscriptionUsage: (id: string) =>
    api.get<Record<string, unknown>>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/usage/`
    ),
  subscriptionInvoices: (
    id: string,
    query?: { limit?: number; offset?: number }
  ) =>
    api.get<InvoiceListResponse>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/invoices/`,
      { query }
    ),
  cancelSubscription: (id: string, payload?: Record<string, unknown>) =>
    api.post<unknown>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/cancel/`,
      payload ?? {}
    ),
  setAutoRenew: (id: string, enabled: boolean) =>
    api.post<unknown>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/auto-renew/`,
      { enabled }
    ),
  refundQuote: (id: string) =>
    api.get<Record<string, unknown>>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/refund-quote/`
    ),
  renewalOptions: (id: string, query?: { couponCode?: string }) =>
    api.get<{
      options?: RenewalOption[]
      reopen?: boolean
      plans?: Array<{
        id: string
        name?: string
        isCurrent?: boolean
        options?: RenewalOption[]
      }>
    }>(`/api/client/subscriptions/${encodeURIComponent(id)}/renewal-options/`, {
      query,
    }),
  renewSubscription: (id: string, payload: Record<string, unknown>) =>
    api.post<unknown>(
      `/api/client/subscriptions/${encodeURIComponent(id)}/renew/`,
      payload
    ),

  switchPlans: (server: string) =>
    api.get<{ results: SwitchPlan[]; count?: number }>("/api/client/plans/", {
      query: { limit: 100, offset: 0, for_switch: 1, server },
    }),
  changePlan: (
    uuid: string,
    payload: {
      planId: string
      memoryMb?: number
      diskMb?: number
      cpuPercent?: number
    }
  ) =>
    api.post<PlanChangeResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/upgrade/`,
      payload
    ),
  addonQuote: (uuid: string) =>
    api.get<AddonQuote>(
      `/api/client/servers/${encodeURIComponent(uuid)}/addons/`
    ),
  saveAddons: (uuid: string, payload: AddonValues) =>
    api.post<AddonChangeResult>(
      `/api/client/servers/${encodeURIComponent(uuid)}/addons/`,
      payload
    ),

  invoices: (query?: { q?: string; limit?: number; offset?: number }) =>
    api.get<InvoiceListResponse>("/api/client/invoices/", { query }),
  invoice: (id: string) =>
    api.get<Invoice>(`/api/client/invoices/${encodeURIComponent(id)}/`),
  payInvoice: (
    id: string,
    payload?: { paymentMethod?: string; couponCode?: string }
  ) =>
    api.post<unknown>(
      `/api/client/invoices/${encodeURIComponent(id)}/pay/`,
      payload ?? { paymentMethod: "wallet" }
    ),
  receipt: async (id: string) => {
    const blob = await requestBlob(
      `/api/client/invoices/${encodeURIComponent(id)}/receipt/`
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `invoice-${id}.pdf`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  },
}
