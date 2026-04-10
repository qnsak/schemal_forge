import {
  Navigate,
  createRootRoute,
  createRoute,
  createRouter,
  useParams,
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
  path: "/dashboard",
  component: DashboardPage,
})

const resourcesHomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: ResourcesPage,
})

const resourcesLegacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resources",
  component: () => <Navigate to="/" replace />,
})

const resourceDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$resourceId",
  component: ResourceDetailPage,
})

function LegacyResourceDetailRedirect() {
  const { resourceId } = useParams({ from: "/resources/$resourceId" })
  return <Navigate to="/$resourceId" params={{ resourceId }} replace />
}

const resourceDetailLegacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/resources/$resourceId",
  component: LegacyResourceDetailRedirect,
})

const routeTree = rootRoute.addChildren([
  resourcesHomeRoute,
  dashboardRoute,
  resourcesLegacyRoute,
  resourceDetailRoute,
  resourceDetailLegacyRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
