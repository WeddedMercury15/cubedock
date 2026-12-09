import { api, requestBlob } from "./client"
import type {
  InvoiceListResponse,
  SubscriptionListResponse,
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
}

export const billingApi = {
  wallet: () => api.get<Wallet>("/api/client/wallet/"),
  paymentAttempt: (id: string) =>
    api.get<PaymentAttempt>(
      `/api/client/payment-attempts/${encodeURIComponent(id)}/`
    ),
  subscriptions: () =>
    api.get<SubscriptionListResponse>("/api/client/subscriptions/", {
      query: { limit: 50 },
    }),
  invoices: () =>
    api.get<InvoiceListResponse>("/api/client/invoices/", {
      query: { limit: 50 },
    }),
  payInvoice: (id: string) =>
    api.post<unknown>(
      `/api/client/invoices/${encodeURIComponent(id)}/pay/`,
      { paymentMethod: "wallet" }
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
