import { useEffect } from "react"
import { useNavigate, useParams, useSearch } from "@tanstack/react-router"

import { LoadingState } from "@/components/page-state"
import { parentPath } from "@/lib/api/files"

export function ServerFileEditRedirectPage() {
  const params = useParams({ strict: false }) as { uuid?: string }
  const search = useSearch({ strict: false }) as { path?: string }
  const navigate = useNavigate()
  const uuid = params.uuid ?? ""

  useEffect(() => {
    if (!uuid) {
      return
    }
    const filePath = search.path || ""
    const name = filePath.split("/").filter(Boolean).pop() || ""
    const dir = name ? parentPath(filePath) : "/"
    void navigate({
      to: "/servers/$uuid/files",
      params: { uuid },
      search: {
        ...(dir !== "/" ? { path: dir } : {}),
        ...(name ? { open: name } : {}),
      },
      replace: true,
    })
  }, [navigate, search.path, uuid])

  return <LoadingState />
}
