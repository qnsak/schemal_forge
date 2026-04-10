import { useState, type FormEvent } from "react"
import { Link } from "@tanstack/react-router"

import { Button, buttonVariants } from "@/components/ui/button"
import { useAdminResourcesQuery, useCreateAdminResourceMutation } from "@/hooks/use-admin-resources"
import { ApiError } from "@/lib/api/admin-resources"
import { cn } from "@/lib/utils"

const resourceColumns = ["Method", "Path", "Cases", "Fields", "Status", "Action"] as const

export function ResourcesPage() {
  const [routePath, setRoutePath] = useState("")
  const [httpMethod, setHttpMethod] = useState("GET")
  const [httpMethodLocked, setHttpMethodLocked] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const resourcesQuery = useAdminResourcesQuery()
  const createMutation = useCreateAdminResourceMutation()

  const resources = [...(resourcesQuery.data ?? [])].sort((a, b) =>
    a.routePath.localeCompare(b.routePath),
  )

  async function handleCreateResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreateError(null)

    const normalizedPath = routePath.trim()

    if (!normalizedPath) {
      setCreateError("Route path is required.")
      return
    }

    if (httpMethod !== "GET") {
      setCreateError("Only GET method is supported in the current runtime.")
      return
    }

    try {
      await createMutation.mutateAsync(normalizedPath)
      setRoutePath("")
      setHttpMethod("GET")
      setHttpMethodLocked(false)
    } catch (error) {
      if (error instanceof ApiError) {
        setCreateError(error.message)
        return
      }

      setCreateError("Could not create resource. Please retry.")
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Resources
        </p>
        <h3 className="mt-3 text-3xl font-semibold text-foreground">
          Mock Endpoint Workspace
        </h3>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
          Create and configure mock API endpoints. Each endpoint supports fallback response and conditional cases.
        </p>

        <form className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start" onSubmit={handleCreateResource}>
          <div className="sm:w-40">
            <label htmlFor="resource-http-method" className="mb-2 block text-sm font-medium text-foreground">
              HTTP method
            </label>
            <select
              id="resource-http-method"
              value={httpMethod}
              onChange={(event) => {
                if (httpMethodLocked) {
                  return
                }

                setHttpMethod(event.target.value)
                setHttpMethodLocked(true)
              }}
              disabled={httpMethodLocked}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="GET">GET</option>
              <option value="POST">POST (Coming soon)</option>
              <option value="PUT">PUT (Coming soon)</option>
              <option value="PATCH">PATCH (Coming soon)</option>
              <option value="DELETE">DELETE (Coming soon)</option>
            </select>
            <p className="mt-2 text-xs text-muted-foreground">
              Method is locked after selection.
            </p>
          </div>
          <div className="flex-1">
            <label htmlFor="resource-route-path" className="mb-2 block text-sm font-medium text-foreground">
              Route template
            </label>
            <input
              id="resource-route-path"
              type="text"
              value={routePath}
              onChange={(event) => setRoutePath(event.target.value)}
              placeholder="/users/{id}"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            {createError ? (
              <p className="mt-2 text-sm text-destructive">{createError}</p>
            ) : null}
          </div>
          <Button
            type="submit"
            className="mt-0 sm:mt-8"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Creating..." : "Create Resource"}
          </Button>
        </form>
      </div>

      <div className="overflow-hidden rounded-[28px] border border-border bg-background shadow-sm">
        <table className="min-w-full divide-y divide-border text-left">
          <thead className="bg-secondary/60">
            <tr>
              {resourceColumns.map((column) => (
                <th
                  key={column}
                  className="px-6 py-4 text-sm font-semibold tracking-wide text-foreground"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {resourcesQuery.isLoading ? (
              <tr className="bg-card/70">
                <td colSpan={resourceColumns.length} className="px-6 py-4 text-sm text-muted-foreground">
                  Loading resources...
                </td>
              </tr>
            ) : null}
            {resourcesQuery.isError ? (
              <tr className="bg-card/70">
                <td colSpan={resourceColumns.length} className="px-6 py-4 text-sm text-destructive">
                  Could not load resources.
                </td>
              </tr>
            ) : null}
            {!resourcesQuery.isLoading && !resourcesQuery.isError && resources.length === 0 ? (
              <tr className="bg-card/70">
                <td colSpan={resourceColumns.length} className="px-6 py-4 text-sm text-muted-foreground">
                  No mock endpoints yet. Create your first one, for example <code>/users/{"{id}"}</code>.
                </td>
              </tr>
            ) : null}
            {!resourcesQuery.isLoading && !resourcesQuery.isError
              ? resources.map((resource) => (
                  <tr key={resource.id} className="bg-card/70">
                    <td className="px-6 py-4 text-sm text-foreground">GET</td>
                    <td className="px-6 py-4 text-sm text-foreground">{resource.routePath}</td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">{resource.ruleCount}</td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">{resource.fieldCount}</td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {resource.ruleCount > 0 ? "Configured" : "Draft"}
                    </td>
                    <td className="px-6 py-4 text-right text-sm">
                      <Link
                        to="/$resourceId"
                        params={{ resourceId: resource.id }}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
      </div>
    </section>
  )
}
