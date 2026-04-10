import { BellDot, Search, Server } from "lucide-react"

import { Button } from "@/components/ui/button"

export function AppTopbar() {
  return (
    <header className="flex flex-col gap-4 border-b border-transparent bg-card/70 px-6 py-5 backdrop-blur md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-sm font-medium tracking-[0.24em] text-muted-foreground uppercase">
          Control Plane
        </p>
        <h2 className="mt-2 text-2xl font-semibold text-foreground">
          Project Skeleton
        </h2>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 rounded-full border border-border/80 bg-background/80 px-4 py-2 text-sm text-muted-foreground">
          <Search className="h-4 w-4" />
          <span>Search is a placeholder for later workbench actions</span>
        </div>
        <Button variant="outline" className="justify-start rounded-full">
          <Server className="h-4 w-4" />
          Runtime preview
        </Button>
        <Button variant="ghost" size="sm" className="rounded-full">
          <BellDot className="h-4 w-4" />
          Alerts
        </Button>
      </div>
    </header>
  )
}
