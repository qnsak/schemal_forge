import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  addAdminResourceField,
  addAdminResourceRecord,
  addAdminResourceRule,
  createAdminResource,
  listAdminResources,
  type ResponseShape,
} from "@/lib/api/admin-resources"

export const adminResourcesQueryKey = ["admin-resources"]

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

export function useAddFieldMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ resourceId, name }: { resourceId: string; name: string }) =>
      addAdminResourceField(resourceId, name),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
    },
  })
}

export function useAddRecordMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      resourceId,
      fieldName,
      value,
    }: {
      resourceId: string
      fieldName: string
      value: string
    }) => addAdminResourceRecord(resourceId, { [fieldName]: value }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
    },
  })
}

export function useAddRuleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      resourceId,
      httpMethod,
      routePath,
      responseShape,
    }: {
      resourceId: string
      httpMethod: string
      routePath: string
      responseShape: ResponseShape
    }) =>
      addAdminResourceRule(resourceId, {
        httpMethod,
        routePath,
        responseShape,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminResourcesQueryKey })
    },
  })
}
