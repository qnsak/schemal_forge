import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  addAdminResourceField,
  addAdminResourceTableRecord,
  createAdminResource,
  getAdminResourceDetail,
  listAdminResources,
  saveAdminResourceResponse,
  updateAdminResourceFields,
  type AdminResourceDetail,
  type ResponseShape,
  type TableRecordRowPayload,
} from "@/lib/api/admin-resources"

export const adminResourcesQueryKey = ["admin-resources"]
export const adminResourceDetailQueryKeyPrefix = ["admin-resource-detail"]

export function adminResourceDetailQueryKey(resourceId: string) {
  return [...adminResourceDetailQueryKeyPrefix, resourceId]
}

export function useAdminResourcesQuery() {
  return useQuery({
    queryKey: adminResourcesQueryKey,
    queryFn: listAdminResources,
  })
}

export function useCreateAdminResourceMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createAdminResource,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
    },
  })
}

export function useAdminResourceDetailQuery(resourceId: string) {
  return useQuery<AdminResourceDetail>({
    queryKey: adminResourceDetailQueryKey(resourceId),
    queryFn: () => getAdminResourceDetail(resourceId),
    enabled: resourceId.length > 0,
  })
}

export function useAddFieldMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      resourceId,
      name,
      fieldType,
      parentName,
    }: {
      resourceId: string
      name: string
      fieldType?: string
      parentName?: string
    }) =>
      addAdminResourceField(resourceId, { name, fieldType, parentName }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
      await queryClient.invalidateQueries({ queryKey: adminResourceDetailQueryKeyPrefix })
    },
  })
}

export function useUpdateFieldsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      resourceId,
      fields,
    }: {
      resourceId: string
      fields: Array<{
        name: string
        fieldType?: string
        parentName?: string
      }>
    }) =>
      updateAdminResourceFields(resourceId, { fields }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
      await queryClient.invalidateQueries({ queryKey: adminResourceDetailQueryKeyPrefix })
    },
  })
}

export function useAddTableRecordMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      resourceId,
      rows,
    }: {
      resourceId: string
      rows: TableRecordRowPayload[]
    }) => addAdminResourceTableRecord(resourceId, rows),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
      await queryClient.invalidateQueries({ queryKey: adminResourceDetailQueryKeyPrefix })
    },
  })
}

export function useSaveResponseMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      resourceId,
      routePath,
      responseShape,
      fallbackCase,
      queryKeyDefinitions,
      pathParamDefinitions,
      cases,
      expectedVersion,
    }: {
      resourceId: string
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
    }) =>
      saveAdminResourceResponse(resourceId, {
        routePath,
        responseShape,
        fallbackCase,
        queryKeyDefinitions,
        pathParamDefinitions,
        cases,
        expectedVersion,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
      await queryClient.invalidateQueries({ queryKey: adminResourceDetailQueryKeyPrefix })
    },
  })
}
