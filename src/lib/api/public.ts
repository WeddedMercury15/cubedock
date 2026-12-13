import { api } from "./client"
import type {
  Catalog,
  ConsoleShare,
  HelpArticle,
  HelpArticleSummary,
  PublicJoinInfo,
  PublicStatus,
  SiteInfo,
} from "./types"

export const publicApi = {
  site: () => api.get<SiteInfo>("/api/public/site/", { auth: false }),
  status: () => api.get<PublicStatus>("/api/public/status/", { auth: false }),
  join: (token: string) =>
    api.get<PublicJoinInfo>(
      `/api/public/join/${encodeURIComponent(token)}/`,
      { auth: false }
    ),
  consoleShare: (token: string) =>
    api.get<ConsoleShare>(
      `/api/public/console-shares/${encodeURIComponent(token)}/`,
      { auth: false }
    ),
  catalog: () => api.get<Catalog>("/api/public/catalog/", { auth: false }),
  helpArticles: (language: string) =>
    api.get<HelpArticleSummary[]>("/api/public/help-articles/", {
      auth: false,
      query: { language },
    }),
  helpArticle: (slug: string, language: string) =>
    api.get<HelpArticle>(
      `/api/public/help-articles/${encodeURIComponent(slug)}/`,
      { auth: false, query: { language } }
    ),
}
