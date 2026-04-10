export interface AdminResource {
  id: string
  routePath: string
  fieldCount: number
  recordCount: number
  ruleCount: number
}

export interface AdminResourceDetailField {
  name: string
  fieldType: string
  parentName?: string | null
}

export interface AdminResourceDetailRule {
  httpMethod: string
  routePath: string
  responseShape: ResponseShape
  responseTemplate?: unknown
  fallbackCase?: {
    responseTemplate: unknown
  }
  queryKeyDefinitions?: {
    key: string
    required: boolean
  }[]
  pathParamDefinitions?: {
    name: string
    valueType: "string" | "number" | "uuid"
    example?: string | null
  }[]
  cases: AdminResourceDetailRuleCase[]
  version: number
}

export interface AdminResourceDetailRuleCase {
  priority: number
  name?: string
  queryKey: string
  queryValue: string
  responseTemplate: unknown
  conditions?: AdminResourceDetailRuleCaseCondition[]
  pathConditions?: AdminResourceDetailRuleCasePathCondition[]
}

export interface AdminResourceDetailRuleCaseCondition {
  queryKey: string
  queryValue: string
}

export interface AdminResourceDetailRuleCasePathCondition {
  pathParam: string
  pathValue: string
}

export interface AdminResourceDetail {
  id: string
  routePath: string
  fields: AdminResourceDetailField[]
  records: Record<string, unknown>[]
  rules: AdminResourceDetailRule[]
}

export type ResponseShape = "single" | "list"

export interface MockPreviewResult {
  status: number
  body: unknown | null
}

export interface TableRecordRowPayload {
  name: string
  parentName?: string
  defaultValue: string
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { error?: string }
    return new ApiError(response.status, body.error ?? `Request failed with ${response.status}.`)
  } catch {
    return new ApiError(response.status, `Request failed with ${response.status}.`)
  }
}

export async function listAdminResources(): Promise<AdminResource[]> {
  const response = await fetch("/admin/api/resources")

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource[]
}

export async function createAdminResource(routePath: string): Promise<AdminResource> {
  const response = await fetch("/admin/api/resources", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ routePath }),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function getAdminResourceDetail(resourceId: string): Promise<AdminResourceDetail> {
  const response = await fetch(`/admin/api/resources/${resourceId}`)

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResourceDetail
}

export async function addAdminResourceField(
  resourceId: string,
  payload: {
    name: string
    fieldType?: string
    parentName?: string
  },
): Promise<AdminResource> {
  const response = await fetch(`/admin/api/resources/${resourceId}/fields`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function updateAdminResourceFields(
  resourceId: string,
  payload: {
    fields: Array<{
      name: string
      fieldType?: string
      parentName?: string
    }>
  },
): Promise<AdminResource> {
  const response = await fetch(`/admin/api/resources/${resourceId}/fields`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function addAdminResourceRecord(
  resourceId: string,
  values: Record<string, string>,
): Promise<AdminResource> {
  const response = await fetch(`/admin/api/resources/${resourceId}/records`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ values }),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function addAdminResourceTableRecord(
  resourceId: string,
  rows: TableRecordRowPayload[],
): Promise<AdminResource> {
  const response = await fetch(`/admin/api/resources/${resourceId}/records/table`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rows }),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function addAdminResourceRule(
  resourceId: string,
  payload: {
    httpMethod: string
    routePath: string
    responseShape: ResponseShape
  },
): Promise<AdminResource> {
  const response = await fetch(`/admin/api/resources/${resourceId}/rules`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function saveAdminResourceResponse(
  resourceId: string,
  payload: {
    routePath: string
    responseShape: ResponseShape
    fallbackCase: {
      responseTemplate: unknown
    }
    queryKeyDefinitions: {
      key: string
      required: boolean
    }[]
    pathParamDefinitions: {
      name: string
      valueType: "string" | "number" | "uuid"
      example?: string
    }[]
    cases: {
      priority: number
      name?: string
      queryKey: string
      queryValue: string
      responseTemplate: unknown
      conditions?: {
        queryKey: string
        queryValue: string
      }[]
      pathConditions?: {
        pathParam: string
        pathValue: string
      }[]
    }[]
    expectedVersion?: number
  },
): Promise<AdminResource> {
  const response = await fetch(`/admin/api/resources/${resourceId}/response`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return (await response.json()) as AdminResource
}

export async function previewMockResponse(path: string): Promise<MockPreviewResult> {
  const trimmed = path.trim()
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`

  const response = await fetch(`/mock${normalizedPath}`)
  const text = await response.text()

  if (!text) {
    return {
      status: response.status,
      body: null,
    }
  }

  try {
    return {
      status: response.status,
      body: JSON.parse(text) as unknown,
    }
  } catch {
    return {
      status: response.status,
      body: text,
    }
  }
}
