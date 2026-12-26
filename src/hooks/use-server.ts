import { useQuery } from "@tanstack/react-query"

import { serversApi } from "@/lib/api/servers"

export function useServer(uuid: string) {
  return useQuery({
    queryKey: ["server", uuid],
    queryFn: () => serversApi.get(uuid),
    enabled: Boolean(uuid),
    refetchInterval: (query) =>
      query.state.data?.status === "starting" ||
      query.state.data?.status === "stopping"
        ? 5000
        : false,
  })
}
