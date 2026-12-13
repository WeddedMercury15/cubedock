import { useQuery } from "@tanstack/react-query"

import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"

export function useSite() {
  const { t } = useI18n()
  const query = useQuery({
    queryKey: ["public", "site"],
    queryFn: publicApi.site,
    staleTime: 5 * 60_000,
  })

  return {
    site: query.data,
    panelName: query.data?.panelName || t("common.appName"),
  }
}
