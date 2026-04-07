import {
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router"

import { AppShell } from "@/components/app-shell"
import { DashboardPage } from "@/pages/dashboard-page"
import { ResourceDetailPage } from "@/pages/resource-detail-page"
import { ResourcesPage } from "@/pages/resources-page"

const rootRoute = createRootRoute({
  component: AppShell,
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: DashboardPage,
})

const resourcesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resources",
  component: ResourcesPage,
})

const resourceDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resources/$resourceId",
  component: ResourceDetailPage,
})

const routeTree = rootRoute.addChildren([dashboardRoute, resourcesRoute, resourceDetailRoute])

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
