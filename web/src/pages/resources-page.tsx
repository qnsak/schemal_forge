const resourceColumns = ["Name", "Fields", "Records", "Status"] as const

const placeholderRows = [
  ["Article", "0", "0", "Planned"],
  ["Collection", "0", "0", "Planned"],
] as const

export function ResourcesPage() {
  return (
    <section className="space-y-6">
      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Resources
        </p>
        <h3 className="mt-3 text-3xl font-semibold text-foreground">
          Placeholder resource workspace
        </h3>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
          This page holds the spot for future resource definition workflows. No domain
          behavior is implemented yet.
        </p>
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
            {placeholderRows.map((row) => (
              <tr key={row[0]} className="bg-card/70">
                {row.map((value) => (
                  <td key={`${row[0]}-${value}`} className="px-6 py-4 text-sm text-muted-foreground">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
