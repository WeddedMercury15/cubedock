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
        className="size-8 shrink-0 rounded-lg object-cover ring-1 ring-border"
      />
      {!compact && (
        <span className="truncate font-heading text-base font-semibold tracking-tight">
          {name}
        </span>
      )}
    </Link>
  )
}
