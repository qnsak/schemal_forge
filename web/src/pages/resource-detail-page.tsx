import { useEffect, useState, type FormEvent } from "react"
import { Link, useParams } from "@tanstack/react-router"
import { useMutation } from "@tanstack/react-query"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  useAddFieldMutation,
  useAddRecordMutation,
  useAddRuleMutation,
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

export function ResourceDetailPage() {
  const { resourceId } = useParams({ from: "/resources/$resourceId" })

  const resourcesQuery = useAdminResourcesQuery()
  const addFieldMutation = useAddFieldMutation()
  const addRecordMutation = useAddRecordMutation()
  const addRuleMutation = useAddRuleMutation()
  const previewMutation = useMutation({
    mutationFn: previewMockResponse,
  })

  const [fieldName, setFieldName] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [recordFieldName, setRecordFieldName] = useState("")
  const [recordValue, setRecordValue] = useState("")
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

  const resources = resourcesQuery.data ?? []
  const selectedResource = resources.find((resource) => resource.id === resourceId) ?? null

  useEffect(() => {
    if (!selectedResource) {
      return
    }

    setRuleRoutePath(selectedResource.routePath)
    setPreviewPath(selectedResource.routePath)
  }, [selectedResource?.id])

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
      if (!recordFieldName) {
        setRecordFieldName(normalizedName)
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

    const normalizedFieldName = recordFieldName.trim()

    if (!normalizedFieldName) {
      setRecordError("Record field key is required.")
      return
    }

    try {
      await addRecordMutation.mutateAsync({
        resourceId: selectedResource.id,
        fieldName: normalizedFieldName,
        value: recordValue,
      })
      pushActivity("record", `Added record: ${normalizedFieldName}="${recordValue}"`)
      setRecordValue("")
    } catch (error) {
      if (error instanceof ApiError) {
        setRecordError(error.message)
        return
      }

      setRecordError("Could not add record. Please retry.")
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
          <h4 className="text-lg font-semibold text-foreground">Add Record</h4>
          <form className="mt-4 space-y-3" onSubmit={handleAddRecord}>
            <input
              type="text"
              value={recordFieldName}
              onChange={(event) => setRecordFieldName(event.target.value)}
              placeholder="field key (for example: title)"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <input
              type="text"
              value={recordValue}
              onChange={(event) => setRecordValue(event.target.value)}
              placeholder="value"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <InlineError message={recordError} />
            <Button type="submit" disabled={addRecordMutation.isPending}>
              {addRecordMutation.isPending ? "Adding..." : "Add Record"}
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
