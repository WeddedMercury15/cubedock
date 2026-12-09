import { api, requestBlob } from "./client"
import type {
  InvoiceListResponse,
  SubscriptionListResponse,
  Wallet,
} from "./types"

export const billingApi = {
  wallet: () => api.get<Wallet>("/api/client/wallet/"),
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
