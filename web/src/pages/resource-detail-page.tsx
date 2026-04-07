import { useEffect, useState, type FormEvent } from "react"
import { Link, useParams } from "@tanstack/react-router"
import { useMutation } from "@tanstack/react-query"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  useAddFieldMutation,
  useAddTableRecordMutation,
  useAddRuleMutation,
  useAdminResourceDetailQuery,
  useAdminResourcesQuery,
} from "@/hooks/use-admin-resources"
import { ApiError, previewMockResponse, type ResponseShape } from "@/lib/api/admin-resources"
import { cn } from "@/lib/utils"

type ActivityItem = {
  id: string
  kind: "field" | "record" | "rule" | "preview"
  message: string
  at: string
}

type EditableTableRow = {
  id: string
  name: string
  parentName: string
  defaultValue: string
}

type ConfiguredFieldRow = {
  name: string
  parentName: string
  defaultValue: string
}

type EditableConfiguredFieldRow = ConfiguredFieldRow & {
  id: string
}

function formatLocalTime(iso: string) {
  return new Date(iso).toLocaleTimeString()
}

function previewStatusClasses(status: number) {
  if (status >= 200 && status < 300) {
    return "bg-emerald-100 text-emerald-700"
  }

  if (status >= 400 && status < 500) {
    return "bg-amber-100 text-amber-700"
  }

  if (status >= 500) {
    return "bg-red-100 text-red-700"
  }

  return "bg-secondary text-foreground"
}

function InlineError({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  )
}

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function buildConfiguredFieldRows(value: Record<string, unknown>): ConfiguredFieldRow[] {
  const rows: ConfiguredFieldRow[] = []

  function walk(node: Record<string, unknown>, parentName: string) {
    for (const [name, rawValue] of Object.entries(node)) {
      if (isRecordLike(rawValue)) {
        walk(rawValue, name)
        continue
      }

      rows.push({
        name,
        parentName,
        defaultValue: rawValue === null ? "" : String(rawValue),
      })
    }
  }

  walk(value, "")
  return rows
}

function toEditableConfiguredRows(rows: ConfiguredFieldRow[]): EditableConfiguredFieldRow[] {
  return rows.map((row, index) => ({
    id: `${row.parentName}:${row.name}:${index}`,
    ...row,
  }))
}

export function ResourceDetailPage() {
  const { resourceId } = useParams({ from: "/resources/$resourceId" })

  const resourcesQuery = useAdminResourcesQuery()
  const resourceDetailQuery = useAdminResourceDetailQuery(resourceId)
  const addFieldMutation = useAddFieldMutation()
  const addTableRecordMutation = useAddTableRecordMutation()
  const addRuleMutation = useAddRuleMutation()
  const previewMutation = useMutation({
    mutationFn: previewMockResponse,
  })

  const [fieldName, setFieldName] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [tableRows, setTableRows] = useState<EditableTableRow[]>([
    {
      id: "row-1",
      name: "",
      parentName: "",
      defaultValue: "",
    },
  ])
  const [recordError, setRecordError] = useState<string | null>(null)
  const [ruleHttpMethod, setRuleHttpMethod] = useState("GET")
  const [ruleRoutePath, setRuleRoutePath] = useState("")
  const [ruleShape, setRuleShape] = useState<ResponseShape>("single")
  const [ruleError, setRuleError] = useState<string | null>(null)
  const [previewPath, setPreviewPath] = useState("")
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle")
  const [previewRequestedAt, setPreviewRequestedAt] = useState<string | null>(null)
  const [lastPreviewPath, setLastPreviewPath] = useState<string | null>(null)
  const [activity, setActivity] = useState<ActivityItem[]>([])
  const [editableConfiguredRows, setEditableConfiguredRows] = useState<EditableConfiguredFieldRow[]>([])
  const [configuredRowsError, setConfiguredRowsError] = useState<string | null>(null)

  const resources = resourcesQuery.data ?? []
  const selectedResource = resources.find((resource) => resource.id === resourceId) ?? null
  const firstRecord = resourceDetailQuery.data?.records[0]
  const configuredFieldRows = isRecordLike(firstRecord) ? buildConfiguredFieldRows(firstRecord) : []
  const configuredRowsSeed = JSON.stringify(configuredFieldRows)

  useEffect(() => {
    if (!selectedResource) {
      return
    }

    setRuleRoutePath(selectedResource.routePath)
    setPreviewPath(selectedResource.routePath)
  }, [selectedResource?.id])

  useEffect(() => {
    setEditableConfiguredRows(toEditableConfiguredRows(configuredFieldRows))
  }, [configuredRowsSeed])

  function pushActivity(kind: ActivityItem["kind"], message: string) {
    const item: ActivityItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      message,
      at: new Date().toISOString(),
    }

    setActivity((prev) => [item, ...prev].slice(0, 8))
  }

  async function runPreview(path: string) {
    const result = await previewMutation.mutateAsync(path)
    const normalizedPath = path.startsWith("/") ? path : `/${path}`
    setPreviewRequestedAt(new Date().toISOString())
    setLastPreviewPath(normalizedPath)
    pushActivity("preview", `Previewed /mock${normalizedPath} -> ${result.status}`)
  }

  function normalizePath(path: string) {
    const trimmed = path.trim()
    return trimmed.startsWith("/") ? trimmed : `/${trimmed}`
  }

  async function handleAddField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldError(null)

    if (!selectedResource) {
      setFieldError("Resource not found.")
      return
    }

    const normalizedName = fieldName.trim()

    if (!normalizedName) {
      setFieldError("Field name is required.")
      return
    }

    try {
      await addFieldMutation.mutateAsync({
        resourceId: selectedResource.id,
        name: normalizedName,
      })
      pushActivity("field", `Added field "${normalizedName}"`)
      setFieldName("")
      const hasAnyFieldName = tableRows.some((row) => row.name.trim().length > 0)
      if (!hasAnyFieldName) {
        setTableRows((prev) =>
          prev.map((row, index) =>
            index === 0
              ? {
                  ...row,
                  name: normalizedName,
                }
              : row,
          ),
        )
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldError(error.message)
        return
      }

      setFieldError("Could not add field. Please retry.")
    }
  }

  async function handleAddRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRecordError(null)

    if (!selectedResource) {
      setRecordError("Resource not found.")
      return
    }

    if (tableRows.length === 0) {
      setRecordError("At least one row is required.")
      return
    }

    const normalizedRows = tableRows.map((row) => ({
      name: row.name.trim(),
      parentName: row.parentName.trim() || undefined,
      defaultValue: row.defaultValue,
    }))

    if (normalizedRows.some((row) => row.name.length === 0)) {
      setRecordError("Each row must include a field name.")
      return
    }

    try {
      await addTableRecordMutation.mutateAsync({
        resourceId: selectedResource.id,
        rows: normalizedRows,
      })
      pushActivity("record", `Added table record with ${normalizedRows.length} rows`)
      setTableRows([
        {
          id: `row-${Date.now()}`,
          name: "",
          parentName: "",
          defaultValue: "",
        },
      ])
    } catch (error) {
      if (error instanceof ApiError) {
        setRecordError(error.message)
        return
      }

      setRecordError("Could not add record. Please retry.")
    }
  }

  function updateTableRow(id: string, key: keyof Omit<EditableTableRow, "id">, value: string) {
    setTableRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              [key]: value,
            }
          : row,
      ),
    )
  }

  function addEmptyRow() {
    setTableRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: "",
        parentName: "",
        defaultValue: "",
      },
    ])
  }

  function removeRow(id: string) {
    setTableRows((prev) => {
      if (prev.length === 1) {
        return prev
      }

      return prev.filter((row) => row.id !== id)
    })
  }

  function updateConfiguredDefaultValue(id: string, value: string) {
    setEditableConfiguredRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              defaultValue: value,
            }
          : row,
      ),
    )
  }

  async function handleSaveConfiguredRows() {
    setConfiguredRowsError(null)

    if (!selectedResource) {
      setConfiguredRowsError("Resource not found.")
      return
    }

    if (editableConfiguredRows.length === 0) {
      setConfiguredRowsError("No configured rows to save.")
      return
    }

    const rows = editableConfiguredRows.map((row) => ({
      name: row.name.trim(),
      parentName: row.parentName.trim() || undefined,
      defaultValue: row.defaultValue,
    }))

    if (rows.some((row) => row.name.length === 0)) {
      setConfiguredRowsError("Each configured row must include a field name.")
      return
    }

    try {
      await addTableRecordMutation.mutateAsync({
        resourceId: selectedResource.id,
        rows,
      })
      pushActivity("record", `Saved configured response fields (${rows.length} rows)`)
    } catch (error) {
      if (error instanceof ApiError) {
        setConfiguredRowsError(error.message)
        return
      }

      setConfiguredRowsError("Could not save configured response fields. Please retry.")
    }
  }

  async function handleAddRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRuleError(null)

    if (!selectedResource) {
      setRuleError("Resource not found.")
      return
    }

    const normalizedRoutePath = ruleRoutePath.trim()

    if (!normalizedRoutePath) {
      setRuleError("Rule route path is required.")
      return
    }

    try {
      await addRuleMutation.mutateAsync({
        resourceId: selectedResource.id,
        httpMethod: ruleHttpMethod,
        routePath: normalizedRoutePath,
        responseShape: ruleShape,
      })
      pushActivity("rule", `Added rule ${ruleHttpMethod} ${normalizedRoutePath} (${ruleShape})`)
    } catch (error) {
      if (error instanceof ApiError) {
        setRuleError(error.message)
        return
      }

      setRuleError("Could not add rule. Please retry.")
    }
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPreviewError(null)

    const normalizedPath = previewPath.trim()

    if (!normalizedPath) {
      setPreviewError("Preview path is required.")
      return
    }

    try {
      await runPreview(normalizedPath)
    } catch {
      setPreviewError("Could not call runtime preview. Please retry.")
    }
  }

  async function handleCopyMockUrl() {
    setPreviewError(null)
    setCopyStatus("idle")

    const normalizedPath = previewPath.trim()

    if (!normalizedPath) {
      setPreviewError("Preview path is required.")
      return
    }

    const routePath = normalizePath(normalizedPath)
    const mockUrl = `http://localhost:5091/mock${routePath}`

    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard API is unavailable.")
      }

      await navigator.clipboard.writeText(mockUrl)
      setCopyStatus("copied")
      pushActivity("preview", `Copied mock URL ${mockUrl}`)
    } catch {
      setCopyStatus("failed")
      setPreviewError("Could not copy mock URL. Please check browser permissions.")
    }

    try {
      await runPreview(normalizedPath)
    } catch {
      setPreviewError("Could not call runtime preview. Please retry.")
    }
  }

  if (resourcesQuery.isLoading) {
    return (
      <section className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm text-muted-foreground">Loading resource details...</p>
      </section>
    )
  }

  if (resourcesQuery.isError || !selectedResource) {
    return (
      <section className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm text-destructive">Resource not found or failed to load.</p>
        <Link
          to="/resources"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-4")}
        >
          Back to Resources
        </Link>
      </section>
    )
  }

  return (
    <section className="space-y-6">
      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
              Resource Detail
            </p>
            <h3 className="mt-2 text-3xl font-semibold text-foreground">{selectedResource.routePath}</h3>
          </div>
          <Link to="/resources" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to Resources
          </Link>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="text-muted-foreground">Fields</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{selectedResource.fieldCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="text-muted-foreground">Records</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{selectedResource.recordCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="text-muted-foreground">Rules</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{selectedResource.ruleCount}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card/80 p-5">
          <h4 className="text-lg font-semibold text-foreground">Add Field</h4>
          <form className="mt-4 space-y-3" onSubmit={handleAddField}>
            <input
              type="text"
              value={fieldName}
              onChange={(event) => setFieldName(event.target.value)}
              placeholder="title"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <InlineError message={fieldError} />
            <Button type="submit" disabled={addFieldMutation.isPending}>
              {addFieldMutation.isPending ? "Adding..." : "Add Field"}
            </Button>
          </form>
        </div>

        <div className="rounded-2xl border border-border bg-card/80 p-5">
          <h4 className="text-lg font-semibold text-foreground">Add Record (Table Mode)</h4>
          <form className="mt-4 space-y-3" onSubmit={handleAddRecord}>
            <div className="space-y-2">
              {tableRows.map((row) => (
                <div key={row.id} className="rounded-md border border-border bg-background p-3">
                  <div className="grid gap-2">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(event) => updateTableRow(row.id, "name", event.target.value)}
                      placeholder="field name (for example: name)"
                      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                    <input
                      type="text"
                      value={row.parentName}
                      onChange={(event) => updateTableRow(row.id, "parentName", event.target.value)}
                      placeholder="parent field name (optional, for example: user)"
                      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                    <input
                      type="text"
                      value={row.defaultValue}
                      onChange={(event) => updateTableRow(row.id, "defaultValue", event.target.value)}
                      placeholder="default value"
                      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                  </div>
                  <div className="mt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={tableRows.length === 1}
                      onClick={() => removeRow(row.id)}
                    >
                      Remove Row
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addEmptyRow}>
              Add Row
            </Button>
            <InlineError message={recordError} />
            <Button type="submit" disabled={addTableRecordMutation.isPending}>
              {addTableRecordMutation.isPending ? "Adding..." : "Add Record"}
            </Button>
          </form>
        </div>

        <div className="rounded-2xl border border-border bg-card/80 p-5">
          <h4 className="text-lg font-semibold text-foreground">Add Rule</h4>
          <form className="mt-4 space-y-3" onSubmit={handleAddRule}>
            <select
              value={ruleHttpMethod}
              onChange={(event) => setRuleHttpMethod(event.target.value)}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="GET">GET</option>
            </select>
            <input
              type="text"
              value={ruleRoutePath}
              onChange={(event) => setRuleRoutePath(event.target.value)}
              placeholder="/articles"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <select
              value={ruleShape}
              onChange={(event) => setRuleShape(event.target.value as ResponseShape)}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="single">single</option>
              <option value="list">list</option>
            </select>
            <InlineError message={ruleError} />
            <Button type="submit" disabled={addRuleMutation.isPending}>
              {addRuleMutation.isPending ? "Adding..." : "Add Rule"}
            </Button>
          </form>
        </div>
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Configured Response Fields
        </p>
        <h4 className="mt-3 text-2xl font-semibold text-foreground">Current response structure</h4>
        <p className="mt-2 text-sm text-muted-foreground">
          Derived from the latest saved record. You can verify nested parent-child relationships here.
        </p>

        {resourceDetailQuery.isLoading ? (
          <p className="mt-5 text-sm text-muted-foreground">Loading configured fields...</p>
        ) : resourceDetailQuery.isError ? (
          <p className="mt-5 text-sm text-destructive">Failed to load configured fields.</p>
        ) : editableConfiguredRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            No configured response fields yet. Add a record in table mode first.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium text-foreground">Field Name</th>
                    <th className="px-4 py-3 font-medium text-foreground">Parent Field</th>
                    <th className="px-4 py-3 font-medium text-foreground">Default Value</th>
                  </tr>
                </thead>
                <tbody>
                  {editableConfiguredRows.map((row) => (
                    <tr key={row.id} className="border-t border-border">
                      <td className="px-4 py-3 text-foreground">{row.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.parentName || "-"}</td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={row.defaultValue}
                          onChange={(event) => updateConfiguredDefaultValue(row.id, event.target.value)}
                          aria-label={`default value ${row.parentName ? `${row.parentName}.` : ""}${row.name}`}
                          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <InlineError message={configuredRowsError} />
            <Button
              type="button"
              variant="outline"
              disabled={addTableRecordMutation.isPending}
              onClick={() => {
                void handleSaveConfiguredRows()
              }}
            >
              {addTableRecordMutation.isPending ? "Saving..." : "Save as Record"}
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Runtime Preview
        </p>
        <h4 className="mt-3 text-2xl font-semibold text-foreground">Mock endpoint response</h4>
        <p className="mt-2 text-sm text-muted-foreground">
          Invoke the fixed runtime entrypoint `/mock/{`{path}`}` using this resource.
        </p>

        <form className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start" onSubmit={handlePreview}>
          <div className="flex-1">
            <label htmlFor="preview-path" className="mb-2 block text-sm font-medium text-foreground">
              Path
            </label>
            <input
              id="preview-path"
              type="text"
              value={previewPath}
              onChange={(event) => setPreviewPath(event.target.value)}
              placeholder="/articles"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <InlineError message={previewError} />
          </div>
          <div className="mt-0 flex gap-2 sm:mt-8">
            <Button type="submit" disabled={previewMutation.isPending}>
              {previewMutation.isPending ? "Previewing..." : "Preview GET /mock"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={previewMutation.isPending}
              onClick={() => {
                void handleCopyMockUrl()
              }}
            >
              {copyStatus === "copied" ? "Copied" : "Copy Mock URL"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!lastPreviewPath || previewMutation.isPending}
              onClick={() => {
                if (!lastPreviewPath) {
                  return
                }
                setPreviewError(null)
                void runPreview(lastPreviewPath).catch(() => {
                  setPreviewError("Could not call runtime preview. Please retry.")
                })
              }}
            >
              Re-run
            </Button>
          </div>
        </form>
        {copyStatus === "failed" ? (
          <p className="mt-2 text-sm text-destructive">
            Copy failed.
          </p>
        ) : null}

        <div className="mt-5 rounded-xl border border-border bg-background p-4">
          {previewMutation.data ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-foreground">HTTP status:</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-1 text-xs font-semibold",
                    previewStatusClasses(previewMutation.data.status),
                  )}
                >
                  {previewMutation.data.status}
                </span>
                {previewRequestedAt ? (
                  <span className="text-muted-foreground">
                    Last request at {formatLocalTime(previewRequestedAt)}
                  </span>
                ) : null}
              </div>
              <pre className="overflow-x-auto rounded-md bg-secondary/60 p-3 text-xs text-foreground">
                {JSON.stringify(previewMutation.data.body, null, 2)}
              </pre>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No preview yet. Run a preview request to inspect runtime output.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Recent Activity
        </p>
        <h4 className="mt-3 text-2xl font-semibold text-foreground">Latest operations</h4>
        <div className="mt-4 space-y-2">
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No operations yet. Use the forms above to start configuring this resource.
            </p>
          ) : (
            activity.map((item) => (
              <div key={item.id} className="rounded-xl border border-border bg-background p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{item.message}</span>
                  <span className="text-xs text-muted-foreground">{formatLocalTime(item.at)}</span>
                </div>
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">{item.kind}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
