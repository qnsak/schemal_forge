import { DatabaseZap, LayoutDashboard, Shapes } from "lucide-react"
import { Link, useRouterState } from "@tanstack/react-router"

import { cn } from "@/lib/utils"

const navigationItems = [
  {
    to: "/",
    label: "Dashboard",
    description: "Project overview",
    icon: LayoutDashboard,
  },
  {
    to: "/resources",
    label: "Resources",
    description: "Resource definitions",
    icon: DatabaseZap,
  },
] as const

export function AppSidebar() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  return (
    <aside className="flex w-full max-w-[290px] flex-col border-r border-white/60 bg-[linear-gradient(180deg,rgba(250,244,234,0.95),rgba(244,238,227,0.9))] px-5 py-6 backdrop-blur">
      <div className="rounded-2xl border border-border/70 bg-card/80 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Shapes className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-medium tracking-[0.24em] text-muted-foreground uppercase">
              SchemaForge
            </p>
            <h1 className="text-lg font-semibold text-foreground">
              Mock Backend Workbench
            </h1>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Initial project skeleton for the control plane UI.
        </p>
      </div>

      <nav className="mt-8 flex flex-1 flex-col gap-2">
        {navigationItems.map((item) => {
          const Icon = item.icon
          const active =
            item.to === "/"
              ? pathname === item.to
              : pathname.startsWith(item.to)

          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "rounded-2xl border px-4 py-3 transition-colors",
                active
                  ? "border-primary/20 bg-primary/10 text-foreground"
                  : "border-transparent text-muted-foreground hover:border-border hover:bg-card/70 hover:text-foreground",
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-medium">{item.label}</div>
                  <div className="text-sm text-muted-foreground">
                    {item.description}
                  </div>
                </div>
              </div>
            </Link>
          )
        })}
      </nav>

      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-4">
        <div className="text-sm font-medium text-foreground">Next milestone</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Add the first article resource vertical slice and preview the runtime response.
        </p>
      </div>
    </aside>
  )
}
