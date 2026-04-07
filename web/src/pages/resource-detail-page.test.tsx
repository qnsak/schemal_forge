import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ComponentProps } from "react"

import { ResourceDetailPage } from "@/pages/resource-detail-page"

const {
  addFieldMutateAsync,
  addTableRecordMutateAsync,
  addRuleMutateAsync,
  previewMockResponse,
} = vi.hoisted(() => ({
  addFieldMutateAsync: vi.fn(),
  addTableRecordMutateAsync: vi.fn(),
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
  useAdminResourceDetailQuery: () => ({
    isLoading: false,
    isError: false,
    data: {
      id: "resource-hello",
      routePath: "/hello",
      fields: [{ name: "user" }],
      records: [{ user: { name: "Tom", no: "001" } }],
      rules: [],
    },
  }),
  useAddFieldMutation: () => ({
    mutateAsync: addFieldMutateAsync,
    isPending: false,
  }),
  useAddTableRecordMutation: () => ({
    mutateAsync: addTableRecordMutateAsync,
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

  it("submits table record rows with resource id", async () => {
    const queryClient = new QueryClient()
    addTableRecordMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    fireEvent.change(screen.getByPlaceholderText("field name (for example: name)"), {
      target: { value: "name" },
    })
    fireEvent.change(screen.getByPlaceholderText("parent field name (optional, for example: user)"), {
      target: { value: "user" },
    })
    fireEvent.change(screen.getByPlaceholderText("default value"), {
      target: { value: "thomas" },
    })

    fireEvent.click(screen.getByRole("button", { name: "Add Record" }))

    await waitFor(() => {
      expect(addTableRecordMutateAsync).toHaveBeenCalledWith({
        resourceId: "resource-hello",
        rows: [
          {
            name: "name",
            parentName: "user",
            defaultValue: "thomas",
          },
        ],
      })
    })
  })

  it("shows configured response fields from saved record", async () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    expect(screen.getByText("Configured Response Fields")).toBeInTheDocument()
    expect(screen.getByText("Field Name")).toBeInTheDocument()
    expect(screen.getByText("Parent Field")).toBeInTheDocument()
    expect(screen.getByText("Default Value")).toBeInTheDocument()
    expect(screen.getByText("name")).toBeInTheDocument()
    expect(screen.getByText("no")).toBeInTheDocument()
    expect(screen.getByDisplayValue("Tom")).toBeInTheDocument()
    expect(screen.getByDisplayValue("001")).toBeInTheDocument()
  })

  it("saves edited configured response fields as a table record", async () => {
    const queryClient = new QueryClient()
    addTableRecordMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    fireEvent.change(screen.getByLabelText("default value user.name"), {
      target: { value: "Jerry" },
    })

    fireEvent.click(screen.getByRole("button", { name: "Save as Record" }))

    await waitFor(() => {
      expect(addTableRecordMutateAsync).toHaveBeenCalledWith({
        resourceId: "resource-hello",
        rows: [
          {
            name: "name",
            parentName: "user",
            defaultValue: "Jerry",
          },
          {
            name: "no",
            parentName: "user",
            defaultValue: "001",
          },
        ],
      })
    })
  })
})
