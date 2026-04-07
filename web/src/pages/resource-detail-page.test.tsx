import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ComponentProps } from "react"

import { ResourceDetailPage } from "@/pages/resource-detail-page"

const {
  addFieldMutateAsync,
  addRecordMutateAsync,
  addRuleMutateAsync,
  previewMockResponse,
} = vi.hoisted(() => ({
  addFieldMutateAsync: vi.fn(),
  addRecordMutateAsync: vi.fn(),
  addRuleMutateAsync: vi.fn(),
  previewMockResponse: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: ComponentProps<"a">) => <a {...props}>{children}</a>,
  useParams: () => ({ resourceId: "resource-hello" }),
}))

vi.mock("@/hooks/use-admin-resources", () => ({
  useAdminResourcesQuery: () => ({
    isLoading: false,
    isError: false,
    data: [
      {
        id: "resource-hello",
        routePath: "/hello",
        fieldCount: 1,
        recordCount: 1,
        ruleCount: 1,
      },
    ],
  }),
  useAddFieldMutation: () => ({
    mutateAsync: addFieldMutateAsync,
    isPending: false,
  }),
  useAddRecordMutation: () => ({
    mutateAsync: addRecordMutateAsync,
    isPending: false,
  }),
  useAddRuleMutation: () => ({
    mutateAsync: addRuleMutateAsync,
    isPending: false,
  }),
}))

vi.mock("@/lib/api/admin-resources", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/admin-resources")>()
  return {
    ...original,
    previewMockResponse,
  }
})

describe("ResourceDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    previewMockResponse.mockResolvedValue({
      status: 200,
      body: { message: "ok" },
    })
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    })
  })

  it("copies mock url and runs preview", async () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole("button", { name: "Copy Mock URL" }))

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        "http://localhost:5091/mock/hello",
      )
    })

    await waitFor(() => {
      expect(previewMockResponse).toHaveBeenCalled()
    })
    expect(previewMockResponse.mock.calls[0]?.[0]).toBe("/hello")

    expect(await screen.findByText("Copied")).toBeInTheDocument()
    expect(await screen.findByText("HTTP status:")).toBeInTheDocument()
  })
})
