import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ComponentProps } from "react"

import { ResourceDetailPage } from "@/pages/resource-detail-page"

const {
  updateFieldsMutateAsync,
  addTableRecordMutateAsync,
  saveResponseMutateAsync,
  previewMockResponse,
  resourceDetailData,
} = vi.hoisted(() => ({
  updateFieldsMutateAsync: vi.fn(),
  addTableRecordMutateAsync: vi.fn(),
  saveResponseMutateAsync: vi.fn(),
  previewMockResponse: vi.fn(),
  resourceDetailData: {
    id: "resource-hello",
    routePath: "/hello",
    fields: [{ name: "user", fieldType: "object", parentName: null }],
    records: [{ user: { name: "Tom", no: "001" } }],
    rules: [
      {
        httpMethod: "GET",
        routePath: "/hello",
        responseShape: "single",
        responseTemplate: { user: { name: "Tom", no: 0 } },
        fallbackCase: { responseTemplate: { user: { name: "Tom", no: 0 } } },
        cases: [],
        version: 1,
      },
    ],
  } as {
    id: string
    routePath: string
    fields: Array<{ name: string; fieldType: string; parentName?: string | null }>
    records: Array<Record<string, unknown>>
    rules: Array<{
      httpMethod: string
      routePath: string
      responseShape: "single" | "list"
      responseTemplate: unknown
      fallbackCase?: {
        responseTemplate: unknown
      }
      cases: Array<{
        priority: number
        queryKey: string
        queryValue: string
        responseTemplate: unknown
      }>
      version: number
    }>
  },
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
    data: resourceDetailData,
  }),
  useUpdateFieldsMutation: () => ({
    mutateAsync: updateFieldsMutateAsync,
    isPending: false,
  }),
  useAddTableRecordMutation: () => ({
    mutateAsync: addTableRecordMutateAsync,
    isPending: false,
  }),
  useSaveResponseMutation: () => ({
    mutateAsync: saveResponseMutateAsync,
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
  function defineQueryKeys(keys: string[]) {
    if (keys.length === 0) {
      return
    }

    fireEvent.change(screen.getByPlaceholderText("query key (for example: status)"), {
      target: { value: keys[0] },
    })

    for (let index = 1; index < keys.length; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Add Key" }))
      fireEvent.change(screen.getAllByPlaceholderText("query key (for example: status)")[index], {
        target: { value: keys[index] },
      })
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    resourceDetailData.fields = [{ name: "user", fieldType: "object", parentName: null }]
    resourceDetailData.records = [{ user: { name: "Tom", no: "001" } }]
    resourceDetailData.rules = [
      {
        httpMethod: "GET",
        routePath: "/hello",
        responseShape: "single",
        responseTemplate: { user: { name: "Tom", no: 0 } },
        fallbackCase: { responseTemplate: { user: { name: "Tom", no: 0 } } },
        cases: [],
        version: 1,
      },
    ]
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

  it("submits managed fields as a full schema", async () => {
    const queryClient = new QueryClient()
    updateFieldsMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getAllByRole("button", { name: "Add Row" })[0])
    fireEvent.change(screen.getAllByPlaceholderText("field name (for example: user)")[1], {
      target: { value: "status" },
    })

    fireEvent.click(screen.getByRole("button", { name: "Save Fields" }))

    await waitFor(() => {
      expect(updateFieldsMutateAsync).toHaveBeenCalledWith({
        resourceId: "resource-hello",
        fields: [
          {
            name: "user",
            fieldType: "object",
            parentName: undefined,
          },
          {
            name: "status",
            fieldType: "string",
            parentName: undefined,
          },
        ],
      })
    })
  })

  it("removes descendant rows when object field type is changed to string", async () => {
    const queryClient = new QueryClient()

    resourceDetailData.fields = [
      { name: "user", fieldType: "object", parentName: null },
      { name: "name", fieldType: "string", parentName: "user" },
      { name: "no", fieldType: "string", parentName: "user" },
    ]

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    expect(screen.getByDisplayValue("name")).toBeInTheDocument()
    expect(screen.getByDisplayValue("no")).toBeInTheDocument()

    fireEvent.change(screen.getByDisplayValue("object"), {
      target: { value: "string" },
    })

    await waitFor(() => {
      expect(screen.queryByDisplayValue("name")).not.toBeInTheDocument()
      expect(screen.queryByDisplayValue("no")).not.toBeInTheDocument()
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
    expect(screen.getAllByText("Field Name").length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText("Parent Field").length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText("object").length).toBeGreaterThanOrEqual(1)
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

  it("saves edited response template with fixed GET method", async () => {
    const queryClient = new QueryClient()
    saveResponseMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    fireEvent.change(screen.getByLabelText("Response Shape"), {
      target: { value: "list" },
    })
    fireEvent.change(screen.getByLabelText("Fallback Case Template JSON"), {
      target: { value: '[{"name":"","no":0}]' },
    })

    fireEvent.click(screen.getByRole("button", { name: "Save Response" }))

    await waitFor(() => {
      expect(saveResponseMutateAsync).toHaveBeenCalledWith({
        resourceId: "resource-hello",
        routePath: "/hello",
        responseShape: "list",
        fallbackCase: {
          responseTemplate: [{ name: "", no: 0 }],
        },
        queryKeyDefinitions: [],
        cases: [],
        expectedVersion: 1,
      })
    })
  })

  it("saves conditional response cases", async () => {
    const queryClient = new QueryClient()
    saveResponseMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.change(screen.getByLabelText(/case query key/), {
      target: { value: "status" },
    })
    fireEvent.change(screen.getByPlaceholderText("query value"), {
      target: { value: "active" },
    })
    fireEvent.change(screen.getByLabelText(/case template/), {
      target: { value: '{"user":{"name":"Active","no":1}}' },
    })

    fireEvent.click(screen.getByRole("button", { name: "Save Response" }))

    await waitFor(() => {
      expect(saveResponseMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          cases: [
            expect.objectContaining({
              priority: 1,
              queryKey: "status",
              queryValue: "active",
              responseTemplate: { user: { name: "Active", no: 1 } },
            }),
          ],
        }),
      )
    })
  })

  it("reorders conditional response cases and auto-normalizes priority on save", async () => {
    const queryClient = new QueryClient()
    saveResponseMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))

    const queryKeyInputs = screen.getAllByLabelText(/case query key/)
    const queryValueInputs = screen.getAllByPlaceholderText("query value")
    const templateInputs = screen.getAllByLabelText(/case template/)

    fireEvent.change(queryKeyInputs[0], { target: { value: "status" } })
    fireEvent.change(queryValueInputs[0], { target: { value: "active" } })
    fireEvent.change(templateInputs[0], { target: { value: '{"name":"Active"}' } })

    fireEvent.change(queryKeyInputs[1], { target: { value: "status" } })
    fireEvent.change(queryValueInputs[1], { target: { value: "inactive" } })
    fireEvent.change(templateInputs[1], { target: { value: '{"name":"Inactive"}' } })

    fireEvent.click(screen.getAllByRole("button", { name: /move case down/i })[0])
    fireEvent.click(screen.getByRole("button", { name: "Save Response" }))

    await waitFor(() => {
      expect(saveResponseMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          cases: [
            expect.objectContaining({
              priority: 1,
              queryKey: "status",
              queryValue: "inactive",
              responseTemplate: { name: "Inactive" },
              conditions: [{ queryKey: "status", queryValue: "inactive" }],
            }),
            expect.objectContaining({
              priority: 2,
              queryKey: "status",
              queryValue: "active",
              responseTemplate: { name: "Active" },
              conditions: [{ queryKey: "status", queryValue: "active" }],
            }),
          ],
        }),
      )
    })
  })

  it("shows matched case and matched template in case preview", () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.change(screen.getByLabelText(/case query key/), {
      target: { value: "status" },
    })
    fireEvent.change(screen.getByPlaceholderText("query value"), {
      target: { value: "active" },
    })
    fireEvent.change(screen.getByLabelText(/case template/), {
      target: { value: '{"name":"Active"}' },
    })
    fireEvent.change(screen.getByLabelText("case preview query"), {
      target: { value: "status=active" },
    })

    expect(screen.getByText("Matched case #1 (status=active)")).toBeInTheDocument()
    const matchedPreviewPre = screen.getAllByText((content, element) => {
      return element?.tagName.toLowerCase() === "pre" && content.includes('"name": "Active"')
    })[0]
    expect(matchedPreviewPre).toBeInTheDocument()
  })

  it("matches case preview only when all conditions are satisfied", () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status", "role"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.click(screen.getByRole("button", { name: "Add Condition" }))

    const queryKeyInputs = screen.getAllByLabelText(/case query key/)
    const queryValueInputs = screen.getAllByPlaceholderText("query value")
    fireEvent.change(queryKeyInputs[0], { target: { value: "status" } })
    fireEvent.change(queryValueInputs[0], { target: { value: "active" } })
    fireEvent.change(queryKeyInputs[1], { target: { value: "role" } })
    fireEvent.change(queryValueInputs[1], { target: { value: "admin" } })
    fireEvent.change(screen.getByLabelText(/case template/), {
      target: { value: '{"name":"Matched"}' },
    })

    fireEvent.change(screen.getByLabelText("case preview query"), {
      target: { value: "status=active" },
    })
    expect(screen.getByText("Matched case: fallback case")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("case preview query"), {
      target: { value: "status=active&role=admin" },
    })
    expect(screen.getByText("Matched case #1 (status=active & role=admin)")).toBeInTheDocument()
  })

  it("shows mismatch details for each case in preview", () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status", "role"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))

    const queryKeyInputs = screen.getAllByLabelText(/case query key/)
    const queryValueInputs = screen.getAllByPlaceholderText("query value")
    fireEvent.change(queryKeyInputs[0], { target: { value: "status" } })
    fireEvent.change(queryValueInputs[0], { target: { value: "active" } })
    fireEvent.change(queryKeyInputs[1], { target: { value: "role" } })
    fireEvent.change(queryValueInputs[1], { target: { value: "admin" } })

    fireEvent.change(screen.getByLabelText("case preview query"), {
      target: { value: "status=draft&role=guest" },
    })
    expect(screen.getByText("Mismatch Details")).toBeInTheDocument()
    expect(screen.getByText("Case #1: value mismatch (status=active), actual: draft")).toBeInTheDocument()
    expect(screen.getByText("Case #2: value mismatch (role=admin), actual: guest")).toBeInTheDocument()
  })

  it("falls back to default template when no case matches in case preview", () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.change(screen.getByLabelText(/case query key/), {
      target: { value: "status" },
    })
    fireEvent.change(screen.getByPlaceholderText("query value"), {
      target: { value: "active" },
    })
    fireEvent.change(screen.getByLabelText("case preview query"), {
      target: { value: "status=inactive" },
    })

    expect(screen.getByText("Matched case: fallback case")).toBeInTheDocument()
    const defaultPreviewPre = screen.getAllByText((content, element) => {
      return (
        element?.tagName.toLowerCase() === "pre" &&
        content.includes('"name": "Tom"') &&
        content.includes('"no": 0')
      )
    })[0]
    expect(defaultPreviewPre).toBeInTheDocument()
  })

  it("blocks save and marks row error when conditional cases are duplicated", async () => {
    const queryClient = new QueryClient()
    saveResponseMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))

    const queryKeyInputs = screen.getAllByLabelText(/case query key/)
    const queryValueInputs = screen.getAllByPlaceholderText("query value")
    const templateInputs = screen.getAllByLabelText(/case template/)

    fireEvent.change(queryKeyInputs[0], { target: { value: "status" } })
    fireEvent.change(queryValueInputs[0], { target: { value: "active" } })
    fireEvent.change(templateInputs[0], { target: { value: '{"name":"A"}' } })

    fireEvent.change(queryKeyInputs[1], { target: { value: "status" } })
    fireEvent.change(queryValueInputs[1], { target: { value: "active" } })
    fireEvent.change(templateInputs[1], { target: { value: '{"name":"B"}' } })

    fireEvent.click(screen.getByRole("button", { name: "Save Response" }))

    expect(
      await screen.findByText("Duplicate conditional cases are not allowed."),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Duplicate condition set. Another case already uses the same conditions."),
    ).toBeInTheDocument()
    expect(saveResponseMutateAsync).not.toHaveBeenCalled()
  })

  it("blocks save when required query key is missing in a case", async () => {
    const queryClient = new QueryClient()
    saveResponseMutateAsync.mockResolvedValue({})

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["status", "role"])
    fireEvent.click(screen.getAllByLabelText(/query key required/)[1])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.change(screen.getByLabelText(/case query key/), {
      target: { value: "status" },
    })
    fireEvent.change(screen.getByPlaceholderText("query value"), {
      target: { value: "active" },
    })
    fireEvent.change(screen.getByLabelText(/case template/), {
      target: { value: '{"name":"Active"}' },
    })

    fireEvent.click(screen.getByRole("button", { name: "Save Response" }))

    expect(await screen.findByText("Every case must include all required query keys.")).toBeInTheDocument()
    expect(saveResponseMutateAsync).not.toHaveBeenCalled()
  })

  it("copies query example from conditional case row", async () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    defineQueryKeys(["user status"])

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.change(screen.getByLabelText(/case query key/), {
      target: { value: "user status" },
    })
    fireEvent.change(screen.getByPlaceholderText("query value"), {
      target: { value: "active user" },
    })

    fireEvent.click(screen.getByRole("button", { name: /copy case query/i }))

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith("user%20status=active%20user")
    })
    expect(screen.getByText("Copied case query: user%20status=active%20user")).toBeInTheDocument()
  })

  it("formats case template json", () => {
    const queryClient = new QueryClient()

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole("button", { name: "Add Case" }))
    fireEvent.change(screen.getByLabelText(/case template/), {
      target: { value: '{"name":"Tom","meta":{"x":1}}' },
    })

    fireEvent.click(screen.getByRole("button", { name: /format case json/i }))

    expect(screen.getByLabelText(/case template/)).toHaveValue('{\n  "name": "Tom",\n  "meta": {\n    "x": 1\n  }\n}')
  })

  it("loads cases from matching route rule", async () => {
    const queryClient = new QueryClient()
    resourceDetailData.rules = [
      {
        httpMethod: "GET",
        routePath: "/other",
        responseShape: "single",
        responseTemplate: { name: "Other" },
        fallbackCase: { responseTemplate: { name: "Other" } },
        cases: [],
        version: 1,
      },
      {
        httpMethod: "GET",
        routePath: "/hello",
        responseShape: "single",
        responseTemplate: { name: "Hello" },
        fallbackCase: { responseTemplate: { name: "Hello" } },
        cases: [
          {
            priority: 1,
            queryKey: "status",
            queryValue: "active",
            responseTemplate: { name: "Active" },
          },
        ],
        version: 3,
      },
    ]

    render(
      <QueryClientProvider client={queryClient}>
        <ResourceDetailPage />
      </QueryClientProvider>,
    )

    expect(screen.getAllByDisplayValue("status").length).toBeGreaterThanOrEqual(1)
    expect(screen.getByDisplayValue("active")).toBeInTheDocument()
  })
})
