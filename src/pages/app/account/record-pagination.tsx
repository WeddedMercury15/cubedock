import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { useI18n } from "@/i18n"
import { cn } from "@/lib/utils"

export const RECORD_PAGE_SIZE = 10

function recordPageNumbers(current: number, total: number) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }
  const pages: (number | "ellipsis")[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push("ellipsis")
  for (let value = start; value <= end; value += 1) pages.push(value)
  if (end < total - 1) pages.push("ellipsis")
  pages.push(total)
  return pages
}

export function RecordPagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}) {
  const { t } = useI18n()
  if (totalPages <= 1) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
      <span className="text-xs text-muted-foreground">
        {t("account.pageOf", { page, pages: totalPages })}
      </span>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              text={t("account.previous")}
              aria-disabled={page === 1}
              className={cn(page === 1 && "pointer-events-none opacity-50")}
              onClick={(event) => {
                event.preventDefault()
                if (page > 1) onPageChange(page - 1)
              }}
            />
          </PaginationItem>
          {recordPageNumbers(page, totalPages).map((value, index) =>
            value === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={value}>
                <PaginationLink
                  href="#"
                  isActive={value === page}
                  onClick={(event) => {
                    event.preventDefault()
                    onPageChange(value)
                  }}
                >
                  {value}
                </PaginationLink>
              </PaginationItem>
            )
          )}
          <PaginationItem>
            <PaginationNext
              href="#"
              text={t("account.next")}
              aria-disabled={page === totalPages}
              className={cn(
                page === totalPages && "pointer-events-none opacity-50"
              )}
              onClick={(event) => {
                event.preventDefault()
                if (page < totalPages) onPageChange(page + 1)
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
