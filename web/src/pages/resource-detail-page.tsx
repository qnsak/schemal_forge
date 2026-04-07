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

  const resources = resourcesQuery.data ?? []
  const selectedResource = resources.find((resource) => resource.id === resourceId) ?? null

  useEffect(() => {
    if (!selectedResource) {
      return
    }

    setRuleRoutePath(selectedResource.routePath)
    setPreviewPath(selectedResource.routePath)
  }, [selectedResource?.id])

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
      await previewMutation.mutateAsync(normalizedPath)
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
            {fieldError ? <p className="text-sm text-destructive">{fieldError}</p> : null}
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
            {recordError ? <p className="text-sm text-destructive">{recordError}</p> : null}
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
            {ruleError ? <p className="text-sm text-destructive">{ruleError}</p> : null}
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
            {previewError ? <p className="mt-2 text-sm text-destructive">{previewError}</p> : null}
          </div>
          <Button type="submit" className="mt-0 sm:mt-8" disabled={previewMutation.isPending}>
            {previewMutation.isPending ? "Previewing..." : "Preview GET /mock"}
          </Button>
        </form>

        <div className="mt-5 rounded-xl border border-border bg-background p-4">
          {previewMutation.data ? (
            <div className="space-y-3">
              <p className="text-sm text-foreground">
                HTTP status: <span className="font-semibold">{previewMutation.data.status}</span>
              </p>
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
    </section>
  )
}
