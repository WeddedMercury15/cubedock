import { useParams } from "@tanstack/react-router"

import { DesktopShell } from "@/components/desktop/desktop-shell"

export function ServerDesktopPage() {
  const params = useParams({ strict: false }) as { uuid?: string }

  return <DesktopShell uuid={params.uuid ?? ""} />
}
