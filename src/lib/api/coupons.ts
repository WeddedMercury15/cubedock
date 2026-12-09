import { api } from "./client"

export type Coupon = {
  id: string
  code?: string
  name?: string
  discountType?: "percent" | "fixed" | string
  discountValue?: string | number
  maxDiscount?: string | number
  minOrderAmount?: string | number
  appliesTo?: string
  status?: "available" | "used" | "expired" | string
  obtainedVia?: string
  expiresAt?: string
  usedAt?: string
  savedAmount?: string | number
}

export type CouponCenterItem = Coupon & {
  claimable?: boolean
  claimedCount?: number
  perUserLimit?: number
  soldOut?: boolean
  newUserOnly?: boolean
}

export const couponsApi = {
  list: () => api.get<{ results: Coupon[] }>("/api/client/coupons/"),
  center: () =>
    api.get<{ results: CouponCenterItem[] }>("/api/client/coupon-center/"),
  claim: (id: string) =>
    api.post<unknown>(
      `/api/client/coupon-center/${encodeURIComponent(id)}/claim/`
    ),
  redeem: (code: string) =>
    api.post<unknown>("/api/client/coupons/redeem-code/", { code }),
}
