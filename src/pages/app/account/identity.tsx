import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2Icon, Trash2Icon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import type { User } from "@/lib/api/types"
import { formatDate } from "@/lib/format"

const ACCEPT = "image/jpeg,image/png,image/webp"
const MAX_SIZE = 2 * 1024 * 1024

export function AccountIdentity({ user }: { user: User }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState("")

  const avatar = useQuery({
    queryKey: ["account", "avatar"],
    queryFn: accountApi.avatar,
    enabled: Boolean(user.hasAvatar),
    staleTime: 5 * 60_000,
    retry: false,
  })

  useEffect(() => {
    const url = avatar.data
    return () => {
      if (url) {
        URL.revokeObjectURL(url)
      }
    }
  }, [avatar.data])

  const upload = useMutation({
    mutationFn: (file: File) => accountApi.uploadAvatar(file),
    onSuccess: () => {
      setError("")
      void queryClient.invalidateQueries({ queryKey: ["account"] })
      void queryClient.invalidateQueries({ queryKey: ["account", "avatar"] })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.avatarUploadFailed")
      ),
  })

  const remove = useMutation({
    mutationFn: accountApi.removeAvatar,
    onSuccess: () => {
      setError("")
      void queryClient.invalidateQueries({ queryKey: ["account"] })
      void queryClient.invalidateQueries({ queryKey: ["account", "avatar"] })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.avatarRemoveFailed")
      ),
  })

  function pickFile() {
    inputRef.current?.click()
  }

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) {
      return
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(t("account.avatarInvalidType"))
      return
    }
    if (file.size > MAX_SIZE) {
      setError(t("account.avatarTooLarge"))
      return
    }
    upload.mutate(file)
  }

  const initial = (user.username || "?").slice(0, 1).toUpperCase()
  const busy = upload.isPending || remove.isPending

  return (
    <header className="flex flex-wrap items-center gap-4">
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          className="group relative size-16 overflow-hidden rounded-full ring-1 ring-border disabled:opacity-70"
          aria-label={t("account.avatarChange")}
          disabled={busy}
          onClick={pickFile}
        >
          <Avatar className="size-16">
            <AvatarImage src={avatar.data} alt="" />
            <AvatarFallback className="text-lg">{initial}</AvatarFallback>
          </Avatar>
          <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
            {busy ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              t("account.avatarChange")
            )}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={ACCEPT}
          onChange={onFileChange}
        />
        {user.hasAvatar && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            disabled={busy}
            onClick={() => remove.mutate()}
          >
            <Trash2Icon className="size-3" />
            {t("account.avatarRemove")}
          </Button>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t("common.account")}
        </span>
        <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">
          {user.username}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {user.dateJoined && (
            <Badge variant="secondary">
              {t("account.joined", { date: formatDate(user.dateJoined) })}
            </Badge>
          )}
          {user.isSuperuser && (
            <Badge variant="secondary">{t("account.superuser")}</Badge>
          )}
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    </header>
  )
}
