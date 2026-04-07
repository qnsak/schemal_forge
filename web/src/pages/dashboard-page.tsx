import { Layers3, PlayCircle, ShieldCheck } from "lucide-react"

const highlights = [
  {
    title: "Workbench UI",
    description: "Sidebar, topbar, and route shell are ready for incremental features.",
    icon: Layers3,
  },
  {
    title: "Backend API",
    description: "Solution skeleton includes layered projects and a health endpoint.",
    icon: ShieldCheck,
  },
  {
    title: "First slice target",
    description: "The next vertical slice can add one article resource and preview flow.",
    icon: PlayCircle,
  },
] as const

export function DashboardPage() {
  return (
    <section className="space-y-6">
      <div className="rounded-[28px] border border-border bg-[radial-gradient(circle_at_top_left,rgba(196,123,49,0.18),transparent_45%),linear-gradient(135deg,rgba(255,249,240,0.95),rgba(248,241,230,0.86))] p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Dashboard
        </p>
        <h3 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-foreground">
          Schema-driven mock backend tooling, staged from a minimal foundation.
        </h3>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
          This placeholder screen confirms the frontend shell is wired and ready for
          future resource, record, and response-rule management flows.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {highlights.map((highlight) => {
          const Icon = highlight.icon
          return (
            <article
              key={highlight.title}
              className="rounded-[24px] border border-border bg-card/90 p-6 shadow-sm"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-foreground">
                <Icon className="h-5 w-5" />
              </div>
              <h4 className="mt-4 text-xl font-semibold text-foreground">
                {highlight.title}
              </h4>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {highlight.description}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
