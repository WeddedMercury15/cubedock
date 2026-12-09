import { api } from "./client"
import type {
  Catalog,
  HelpArticle,
  HelpArticleSummary,
  PublicStatus,
  SiteInfo,
} from "./types"

export const publicApi = {
  site: () => api.get<SiteInfo>("/api/public/site/", { auth: false }),
  status: () => api.get<PublicStatus>("/api/public/status/", { auth: false }),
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
