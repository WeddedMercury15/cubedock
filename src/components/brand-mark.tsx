import { Link } from "@tanstack/react-router"

import { cn } from "@/lib/utils"

type BrandMarkProps = {
  name: string
  className?: string
  compact?: boolean
}

export function BrandMark({ name, className, compact = false }: BrandMarkProps) {
  return (
    <Link
      to="/"
      className={cn("flex min-w-0 items-center gap-2", className)}
    >
      <img
        src="/brand/logo.png"
        alt=""
        className="size-[34px] shrink-0 rounded-[9px] object-cover"
      />
      {!compact && (
        <span className="truncate font-heading text-base font-semibold tracking-tight">
          {name}
        </span>
      )}
    </Link>
  )
}
