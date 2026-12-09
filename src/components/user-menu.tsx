import { useNavigate } from "@tanstack/react-router"
import { LayoutDashboardIcon, LogOutIcon, UserIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/i18n"
import { useAuthStore } from "@/stores/auth"

export function UserMenu() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const name = user?.displayName || user?.username || "U"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="h-auto gap-2 px-1.5" />}
      >
        <Avatar className="size-7">
          <AvatarImage src={user?.avatarUrl} alt="" />
          <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate text-sm sm:inline">{name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{user?.username}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => void navigate({ to: "/account" })}>
            <UserIcon />
            {t("common.account")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void navigate({ to: "/servers" })}>
            <LayoutDashboardIcon />
            {t("common.servers")}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={async () => {
            await logout()
            await navigate({ to: "/" })
          }}
        >
          <LogOutIcon />
          {t("common.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
