import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react"
import {
  ChevronLeft,
  ChevronRight,
  DatabaseZap,
  LayoutDashboard,
  PanelLeftOpen,
  Plus,
  Shapes,
} from "lucide-react"
import { Link, useRouterState } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"
import {
  useAdminResourcesQuery,
  useCreateAdminResourceMutation,
} from "@/hooks/use-admin-resources"
import { ApiError } from "@/lib/api/admin-resources"
import { cn } from "@/lib/utils"

const navigationItems = [
  {
    to: "/",
    label: "Resources",
    description: "Resource definitions",
    icon: DatabaseZap,
  },
  {
    to: "/dashboard",
    label: "Dashboard",
    description: "Project overview",
    icon: LayoutDashboard,
  },
] as const

const recentResourceStorageKey = "schemaforge:recent-resources"
const sidebarCollapsedStorageKey = "schemaforge:sidebar-collapsed"
const sidebarWidthStorageKey = "schemaforge:sidebar-width"
const recentResourceLimit = 5
const sidebarDefaultWidth = 290
const sidebarMinWidth = 250
const sidebarMaxWidth = 360

type SidebarMode = "mobile" | "rail" | "full"

function readRecentResourceIds(): string[] {
  if (typeof window === "undefined") {
    return []
  }

  try {
    const raw = window.localStorage.getItem(recentResourceStorageKey)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter((item): item is string => typeof item === "string")
  } catch {
    return []
  }
}

function writeRecentResourceIds(ids: string[]) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(recentResourceStorageKey, JSON.stringify(ids.slice(0, recentResourceLimit)))
}

function readSidebarCollapsed(): boolean {
  if (typeof window === "undefined") {
    return false
  }

  return window.localStorage.getItem(sidebarCollapsedStorageKey) === "1"
}

function writeSidebarCollapsed(isCollapsed: boolean) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(sidebarCollapsedStorageKey, isCollapsed ? "1" : "0")
}

function readSidebarWidth(): number {
  if (typeof window === "undefined") {
    return sidebarDefaultWidth
  }

  const raw = window.localStorage.getItem(sidebarWidthStorageKey)
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN
  if (Number.isNaN(parsed)) {
    return sidebarDefaultWidth
  }

  return Math.min(sidebarMaxWidth, Math.max(sidebarMinWidth, parsed))
}

function writeSidebarWidth(width: number) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(sidebarWidthStorageKey, String(width))
}

export function AppSidebar() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const resourcesQuery = useAdminResourcesQuery()
  const createMutation = useCreateAdminResourceMutation()

  const [quickRoutePath, setQuickRoutePath] = useState("")
  const [quickCreateError, setQuickCreateError] = useState<string | null>(null)
  const [recentResourceIds, setRecentResourceIds] = useState<string[]>([])
  const [userCollapsed, setUserCollapsed] = useState(false)
  const [isCompactDesktop, setIsCompactDesktop] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const [isRailPanelOpen, setIsRailPanelOpen] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(sidebarDefaultWidth)

  const railPanelRef = useRef<HTMLDivElement | null>(null)
  const asideRef = useRef<HTMLElement | null>(null)
  const isResizingRef = useRef(false)
  const sidebarWidthRef = useRef(sidebarDefaultWidth)

  const resources = resourcesQuery.data ?? []
  const resourcesById = useMemo(
    () => new Map(resources.map((resource) => [resource.id, resource] as const)),
    [resources],
  )
  const recentResources = recentResourceIds
    .map((id) => resourcesById.get(id))
    .filter((resource) => resource !== undefined)

  useEffect(() => {
    setRecentResourceIds(readRecentResourceIds())
    setUserCollapsed(readSidebarCollapsed())
    const storedWidth = readSidebarWidth()
    setSidebarWidth(storedWidth)
    sidebarWidthRef.current = storedWidth
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") {
      return
    }

    const compactMediaQuery = window.matchMedia("(min-width: 1024px) and (max-width: 1180px)")
    const desktopMediaQuery = window.matchMedia("(min-width: 1024px)")

    const sync = () => {
      setIsCompactDesktop(compactMediaQuery.matches)
      setIsDesktop(desktopMediaQuery.matches)
    }

    sync()
    compactMediaQuery.addEventListener("change", sync)
    desktopMediaQuery.addEventListener("change", sync)

    return () => {
      compactMediaQuery.removeEventListener("change", sync)
      desktopMediaQuery.removeEventListener("change", sync)
    }
  }, [])

  useEffect(() => {
    const matched = pathname.match(/^\/([^/]+)$/)
    const resourceId = matched?.[1]
    if (!resourceId || resourceId === "dashboard" || resourceId === "resources") {
      return
    }

    setRecentResourceIds((current) => {
      const next = [resourceId, ...current.filter((id) => id !== resourceId)].slice(0, recentResourceLimit)
      writeRecentResourceIds(next)
      return next
    })
  }, [pathname])

  const sidebarMode: SidebarMode = !isDesktop ? "mobile" : (isCompactDesktop || userCollapsed ? "rail" : "full")
  const isRailMode = sidebarMode === "rail"
  const isFullMode = sidebarMode === "full"

  useEffect(() => {
    if (!isRailMode) {
      setIsRailPanelOpen(false)
    }
  }, [isRailMode])

  useEffect(() => {
    setIsRailPanelOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!isRailPanelOpen) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!railPanelRef.current) {
        return
      }
      if (railPanelRef.current.contains(event.target as Node)) {
        return
      }
      setIsRailPanelOpen(false)
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsRailPanelOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleEscape)

    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [isRailPanelOpen])

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!isResizingRef.current || !asideRef.current) {
        return
      }

      const left = asideRef.current.getBoundingClientRect().left
      const rawWidth = event.clientX - left
      const nextWidth = Math.min(sidebarMaxWidth, Math.max(sidebarMinWidth, rawWidth))
      if (nextWidth !== sidebarWidthRef.current) {
        sidebarWidthRef.current = nextWidth
        setSidebarWidth(nextWidth)
      }
    }

    const handleMouseUp = () => {
      if (!isResizingRef.current) {
        return
      }

      isResizingRef.current = false
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
      writeSidebarWidth(sidebarWidthRef.current)
    }

    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mouseup", handleMouseUp)

    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [])

  async function handleQuickCreateResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuickCreateError(null)

    const normalizedPath = quickRoutePath.trim()
    if (!normalizedPath) {
      setQuickCreateError("Route path is required.")
      return
    }

    try {
      const resource = await createMutation.mutateAsync(normalizedPath)
      setQuickRoutePath("")
      setRecentResourceIds((current) => {
        const next = [resource.id, ...current.filter((id) => id !== resource.id)].slice(0, recentResourceLimit)
        writeRecentResourceIds(next)
        return next
      })
    } catch (error) {
      if (error instanceof ApiError) {
        setQuickCreateError(error.message)
        return
      }

      setQuickCreateError("Could not create resource.")
    }
  }

  const sidebarStyle = {
    "--sf-sidebar-width": `${sidebarWidth}px`,
  } as CSSProperties

  return (
    <aside
      ref={asideRef}
      style={sidebarStyle}
      className={cn(
        "relative flex w-full flex-col border-r border-white/60 bg-[linear-gradient(180deg,rgba(250,244,234,0.95),rgba(244,238,227,0.9))] py-6 backdrop-blur transition-all duration-200 lg:shrink-0",
        isRailMode
          ? "max-w-[290px] px-3 lg:w-[86px] lg:max-w-[86px]"
          : isFullMode
            ? "max-w-[290px] px-5 lg:w-[var(--sf-sidebar-width)] lg:max-w-[var(--sf-sidebar-width)]"
            : "max-w-[290px] px-5",
      )}
    >
      <div className="mb-3 flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn("hidden rounded-full lg:inline-flex", isCompactDesktop ? "lg:hidden" : "")}
          aria-label={isRailMode ? "Expand sidebar" : "Collapse sidebar"}
          title={isRailMode ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => {
            setUserCollapsed((current) => {
              const next = !current
              writeSidebarCollapsed(next)
              return next
            })
          }}
        >
          {isRailMode ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      <div className="rounded-2xl border border-border/70 bg-card/80 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Shapes className="h-5 w-5" />
          </div>
          <div className={cn(isRailMode ? "lg:hidden" : "")}> 
            <p className="text-sm font-medium tracking-[0.24em] text-muted-foreground uppercase">SchemaForge</p>
            <h1 className="text-lg font-semibold text-foreground">Mock Backend Workbench</h1>
          </div>
        </div>
        <p className={cn("mt-4 text-sm leading-6 text-muted-foreground", isRailMode ? "lg:hidden" : "")}> 
          Initial project skeleton for the control plane UI.
        </p>
      </div>

      <nav className="mt-8 flex flex-1 flex-col gap-1">
        {navigationItems.map((item) => {
          const Icon = item.icon
          const active = item.to === "/" ? pathname !== "/dashboard" : pathname.startsWith(item.to)

          return (
            <Link
              key={item.to}
              to={item.to}
              title={item.label}
              onClick={() => {
                if (isRailPanelOpen) {
                  setIsRailPanelOpen(false)
                }
              }}
              className={cn(
                "rounded-md border border-transparent px-2 py-2 transition-colors",
                isRailMode ? "lg:px-1.5" : "",
                active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-card/70 hover:text-foreground",
              )}
            >
              <div className={cn("flex items-center gap-3", isRailMode ? "lg:justify-center lg:gap-0" : "")}> 
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg",
                    active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className={cn(isRailMode ? "lg:hidden" : "")}>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-xs text-muted-foreground">{item.description}</div>
                </div>
              </div>
            </Link>
          )
        })}
      </nav>

      <div className={cn("mb-4 rounded-2xl border border-border/70 bg-card/70 p-4", isRailMode ? "lg:hidden" : "")}> 
        <div className="mb-3 text-sm font-medium text-foreground">Quick Add Resource</div>
        <form className="space-y-2" onSubmit={handleQuickCreateResource}>
          <input
            type="text"
            value={quickRoutePath}
            onChange={(event) => setQuickRoutePath(event.target.value)}
            placeholder="/users/{id}"
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
          {quickCreateError ? <p className="text-xs text-destructive">{quickCreateError}</p> : null}
          <Button type="submit" size="sm" className="w-full" disabled={createMutation.isPending}>
            <Plus className="h-4 w-4" />
            {createMutation.isPending ? "Creating..." : "Create"}
          </Button>
        </form>
      </div>

      <div className={cn("mb-4 rounded-2xl border border-border/70 bg-card/60 p-4", isRailMode ? "lg:hidden" : "")}> 
        <div className="mb-2 text-sm font-medium text-foreground">Recent Resources</div>
        {recentResources.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recent resources.</p>
        ) : (
          <div className="space-y-2">
            {recentResources.map((resource) => (
              <Link
                key={resource.id}
                to="/$resourceId"
                params={{ resourceId: resource.id }}
                className="block rounded-md border border-transparent px-2 py-1 text-xs text-muted-foreground transition hover:border-border hover:bg-background hover:text-foreground"
              >
                {resource.routePath}
              </Link>
            ))}
          </div>
        )}
      </div>

      {isRailMode ? (
        <div className="relative mt-auto hidden lg:block" ref={railPanelRef}>
          <button
            type="button"
            className={cn(
              "flex h-11 w-full items-center justify-center rounded-xl border border-border/70 bg-card/70 text-foreground transition hover:bg-card",
              isRailPanelOpen ? "bg-card" : "",
            )}
            onClick={() => setIsRailPanelOpen((current) => !current)}
            aria-expanded={isRailPanelOpen}
            aria-controls="sidebar-rail-panel"
            aria-label="Open sidebar panel"
            title="Open sidebar panel"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>

          <div
            id="sidebar-rail-panel"
            className={cn(
              "absolute left-[calc(100%+12px)] top-0 z-20 w-[300px] overflow-hidden rounded-xl border border-border/70 bg-[#f6f3ed] shadow-[0_20px_48px_rgba(51,39,18,0.2)] transition",
              isRailPanelOpen ? "pointer-events-auto translate-x-0 opacity-100" : "pointer-events-none -translate-x-1 opacity-0",
            )}
          >
            <div className="border-b border-border/70 p-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Shapes className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase">SchemaForge</p>
                  <p className="text-sm font-medium text-foreground">Mock Backend Workbench</p>
                </div>
              </div>
            </div>

            <div className="max-h-[calc(100vh-8rem)] overflow-y-auto p-3">
              <nav className="space-y-1">
                {navigationItems.map((item) => {
                  const Icon = item.icon
                  const active = item.to === "/" ? pathname !== "/dashboard" : pathname.startsWith(item.to)

                  return (
                    <Link
                      key={`rail-${item.to}`}
                      to={item.to}
                      onClick={() => setIsRailPanelOpen(false)}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                        active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-card/80 hover:text-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </nav>

              <div className="mt-3 border-t border-border/70 pt-3">
                <div className="mb-2 text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">Quick Add</div>
                <form className="space-y-2" onSubmit={handleQuickCreateResource}>
                  <input
                    type="text"
                    value={quickRoutePath}
                    onChange={(event) => setQuickRoutePath(event.target.value)}
                    placeholder="/users/{id}"
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                  {quickCreateError ? <p className="text-xs text-destructive">{quickCreateError}</p> : null}
                  <Button type="submit" size="sm" className="w-full" disabled={createMutation.isPending}>
                    <Plus className="h-4 w-4" />
                    {createMutation.isPending ? "Creating..." : "Create"}
                  </Button>
                </form>
              </div>

              <div className="mt-3 border-t border-border/70 pt-3">
                <div className="mb-2 text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">Recent Resources</div>
                {recentResources.length === 0 ? (
                  <p className="px-1 text-xs text-muted-foreground">No recent resources.</p>
                ) : (
                  <div className="space-y-1">
                    {recentResources.map((resource) => (
                      <Link
                        key={`rail-resource-${resource.id}`}
                        to="/$resourceId"
                        params={{ resourceId: resource.id }}
                        onClick={() => setIsRailPanelOpen(false)}
                        className="block rounded-md px-2 py-1.5 text-xs text-muted-foreground transition hover:bg-card/80 hover:text-foreground"
                      >
                        {resource.routePath}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className={cn("rounded-2xl border border-dashed border-border bg-card/60 p-4", isRailMode ? "lg:hidden" : "")}> 
        <div className="text-sm font-medium text-foreground">Next milestone</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Add the first article resource vertical slice and preview the runtime response.
        </p>
      </div>

      {isFullMode ? (
        <button
          type="button"
          className="absolute right-[-5px] top-0 hidden h-full w-[10px] cursor-col-resize bg-transparent lg:block"
          aria-label="Resize sidebar"
          title="Resize sidebar"
          onMouseDown={() => {
            isResizingRef.current = true
            document.body.style.cursor = "col-resize"
            document.body.style.userSelect = "none"
          }}
        />
      ) : null}
    </aside>
  )
}
