import { useParams } from "@tanstack/react-router"

import { ServerTerminal } from "@/components/server-terminal"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"

export function ServerConsolePage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const server = useServer(uuid)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.console.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.console.description")}
        </p>
      </div>
      {uuid && (
        <ServerTerminal
          key={uuid}
          uuid={uuid}
          status={server.data?.status}
          gameSlug={server.data?.gameSlug}
        />
      )}
    </div>
  )
}
