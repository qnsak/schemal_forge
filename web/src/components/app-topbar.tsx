import { useRouterState } from "@tanstack/react-router"

export function AppTopbar() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  const isResourceWorkspace = pathname !== "/dashboard"

  return (
    <header className="border-b border-transparent bg-card/70 px-6 py-5 backdrop-blur">
      <div>
        <p className="text-sm font-medium tracking-[0.24em] text-muted-foreground uppercase">
          Control Plane
        </p>
        <h2 className="mt-2 text-2xl font-semibold text-foreground">
          {isResourceWorkspace ? "Mock API Workspace" : "Project Skeleton"}
        </h2>
      </div>
    </header>
  )
}
