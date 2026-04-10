import { Outlet } from "@tanstack/react-router"

import { AppSidebar } from "@/components/app-sidebar"
import { AppTopbar } from "@/components/app-topbar"

export function AppShell() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col px-4 py-4 lg:flex-row lg:px-6">
        <AppSidebar />
        <div className="flex min-h-[calc(100vh-2rem)] flex-1 flex-col overflow-hidden rounded-[28px] border border-transparent bg-[linear-gradient(180deg,rgba(255,253,248,0.96),rgba(246,240,231,0.92))] shadow-[0_24px_80px_rgba(51,39,18,0.12)]">
          <AppTopbar />
          <main className="flex-1 px-6 py-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
