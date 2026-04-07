import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { useAddFieldMutation } from "@/hooks/use-admin-resources"
import { addAdminResourceField } from "@/lib/api/admin-resources"

vi.mock("@/lib/api/admin-resources", () => ({
  addAdminResourceField: vi.fn(),
}))

describe("useAddFieldMutation", () => {
  it("invalidates admin resources query after successful add", async () => {
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")

    vi.mocked(addAdminResourceField).mockResolvedValue({
      id: "resource-1",
      routePath: "/articles",
      fieldCount: 1,
      recordCount: 0,
      ruleCount: 0,
    })

    const { result } = renderHook(() => useAddFieldMutation(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    })

    await result.current.mutateAsync({
      resourceId: "resource-1",
      name: "title",
    })

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ["admin-resources"],
      })
    })
  })
})
