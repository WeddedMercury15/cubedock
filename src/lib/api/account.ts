import { api } from "./client"
import type { User } from "./types"

export const accountApi = {
  me: () => api.get<User>("/api/client/account/"),
  update: (payload: Partial<Pick<User, "displayName" | "email">>) =>
    api.patch<User>("/api/client/account/", payload),
}
