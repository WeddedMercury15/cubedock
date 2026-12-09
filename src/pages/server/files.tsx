import { FileIcon } from "lucide-react"

import { EmptyState } from "@/components/page-state"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useI18n } from "@/i18n"

export function ServerFilesPage() {
  const { t } = useI18n()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.files.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.files.description")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileIcon className="size-4" />
            {t("server.files.title")}
          </CardTitle>
          <CardDescription>{t("server.files.skeleton")}</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState title={t("common.comingSoon")} />
        </CardContent>
      </Card>
    </div>
  )
}
