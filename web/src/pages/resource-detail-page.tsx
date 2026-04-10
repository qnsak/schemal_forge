import { useEffect, useState, type FormEvent } from "react"
import { Link, useParams } from "@tanstack/react-router"
import { useMutation } from "@tanstack/react-query"
import { ChevronDown, ChevronUp, Plus, Trash2, X } from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  useAddTableRecordMutation,
  useAdminResourceDetailQuery,
  useAdminResourcesQuery,
  useSaveResponseMutation,
  useUpdateFieldsMutation,
} from "@/hooks/use-admin-resources"
import { ApiError, previewMockResponse, type ResponseShape } from "@/lib/api/admin-resources"
import { cn } from "@/lib/utils"

type ActivityItem = {
  id: string
  kind: "field" | "record" | "rule" | "preview"
  message: string
  at: string
}

type FieldType = "string" | "number" | "boolean" | "object"

type EditableFieldRow = {
  id: string
  name: string
  fieldType: FieldType
  parentName: string
}

type ConfiguredFieldRow = {
  name: string
  parentName: string
  defaultValue: string
}

type EditableConfiguredFieldRow = ConfiguredFieldRow & {
  id: string
}

type EditableResponseCondition = {
  id: string
  queryKey: string
  queryValue: string
}

type EditableQueryKeyDefinition = {
  id: string
  key: string
  required: boolean
}

type EditableResponseCase = {
  id: string
  priority: number
  conditions: EditableResponseCondition[]
  templateText: string
}

type CasePreviewState = {
  matchedCase:
    | {
        priority: number
        conditionText: string
      }
    | null
  effectiveTemplateText: string | null
  error: string | null
  caseEvaluations: Array<{
    casePriority: number
    result: "matched" | "missing-key" | "value-mismatch" | "skipped-after-match"
    conditionText: string
    actualValues: string[]
  }>
}

function createEditableResponseCondition(queryKey = "", queryValue = ""): EditableResponseCondition {
  return {
    id: `condition-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    queryKey,
    queryValue,
  }
}

function reindexResponseCases(cases: EditableResponseCase[]): EditableResponseCase[] {
  return cases.map((responseCase, index) => ({
    ...responseCase,
    priority: index + 1,
  }))
}

function parseTemplateByShape(
  shape: ResponseShape,
  templateText: string,
): { ok: true; value: unknown } | { ok: false; error: string } {
  let parsed: unknown

  try {
    parsed = JSON.parse(templateText) as unknown
  } catch {
    return { ok: false, error: "Template JSON is invalid." }
  }

  if (shape === "single" && !isRecordLike(parsed)) {
    return { ok: false, error: "Single shape requires object JSON." }
  }

  if (shape === "list" && !Array.isArray(parsed)) {
    return { ok: false, error: "List shape requires array JSON." }
  }

  return { ok: true, value: parsed }
}

function convertTemplateTextForShape(templateText: string, shape: ResponseShape): string {
  const trimmed = templateText.trim()
  if (trimmed.length === 0) {
    return shape === "list" ? "[]" : "{}"
  }

  try {
    const parsed = JSON.parse(templateText) as unknown
    if (shape === "list") {
      return JSON.stringify(Array.isArray(parsed) ? parsed : [parsed], null, 2)
    }

    return JSON.stringify(Array.isArray(parsed) ? parsed[0] ?? {} : parsed, null, 2)
  } catch {
    return templateText
  }
}

function buildCasePreviewState(
  queryInput: string,
  shape: ResponseShape,
  defaultTemplateText: string,
  responseCases: EditableResponseCase[],
): CasePreviewState {
  const paramsText = queryInput.trim().startsWith("?")
    ? queryInput.trim().slice(1)
    : queryInput.trim()
  const queryParams = new URLSearchParams(paramsText)
  const normalizedCases = reindexResponseCases(responseCases)
  const caseEvaluations: CasePreviewState["caseEvaluations"] = []

  const matchedCase = normalizedCases.find((responseCase) => {
    if (responseCase.conditions.length === 0) {
      return false
    }

    const conditionResults = responseCase.conditions.map((condition) => {
      const key = condition.queryKey.trim()
      const value = condition.queryValue.trim()

      if (!key || !value) {
        return {
          ok: false,
          conditionText: `${key}=${value}`,
          actualValues: [] as string[],
          reason: "missing-key" as const,
        }
      }

      const values = queryParams.getAll(key)
      if (values.length === 0) {
        return {
          ok: false,
          conditionText: `${key}=${value}`,
          actualValues: [],
          reason: "missing-key" as const,
        }
      }

      if (!values.includes(value)) {
        return {
          ok: false,
          conditionText: `${key}=${value}`,
          actualValues: values,
          reason: "value-mismatch" as const,
        }
      }

      return {
        ok: true,
        conditionText: `${key}=${value}`,
        actualValues: values,
        reason: "matched" as const,
      }
    })

    const firstFailed = conditionResults.find((item) => !item.ok)
    if (firstFailed) {
      caseEvaluations.push({
        casePriority: responseCase.priority,
        result: firstFailed.reason,
        conditionText: firstFailed.conditionText,
        actualValues: firstFailed.actualValues,
      })
      return false
    }

    caseEvaluations.push({
      casePriority: responseCase.priority,
      result: "matched",
      conditionText: responseCase.conditions
        .map((condition) => `${condition.queryKey.trim()}=${condition.queryValue.trim()}`)
        .join(" & "),
      actualValues: [],
    })
    return true
  })

  if (matchedCase) {
    const matchedIndex = normalizedCases.findIndex((item) => item.id === matchedCase.id)
    for (let index = matchedIndex + 1; index < normalizedCases.length; index += 1) {
      const item = normalizedCases[index]
      if (!item) {
        continue
      }
      caseEvaluations.push({
        casePriority: item.priority,
        result: "skipped-after-match",
        conditionText: item.conditions
          .map((condition) => `${condition.queryKey.trim()}=${condition.queryValue.trim()}`)
          .join(" & "),
        actualValues: [],
      })
    }
  }

  if (matchedCase) {
    const matchedTemplate = parseTemplateByShape(shape, matchedCase.templateText)
    if (!matchedTemplate.ok) {
      return {
        matchedCase: {
          priority: matchedCase.priority,
          conditionText: matchedCase.conditions
            .map((condition) => `${condition.queryKey.trim()}=${condition.queryValue.trim()}`)
            .join(" & "),
        },
        effectiveTemplateText: null,
        error: `Case ${matchedCase.priority}: ${matchedTemplate.error}`,
        caseEvaluations,
      }
    }

    return {
      matchedCase: {
        priority: matchedCase.priority,
        conditionText: matchedCase.conditions
          .map((condition) => `${condition.queryKey.trim()}=${condition.queryValue.trim()}`)
          .join(" & "),
      },
      effectiveTemplateText: JSON.stringify(matchedTemplate.value, null, 2),
      error: null,
      caseEvaluations,
    }
  }

  const defaultTemplate = parseTemplateByShape(shape, defaultTemplateText)
  if (!defaultTemplate.ok) {
    return {
      matchedCase: null,
      effectiveTemplateText: null,
      error: `Fallback case template: ${defaultTemplate.error}`,
      caseEvaluations,
    }
  }

  return {
    matchedCase: null,
    effectiveTemplateText: JSON.stringify(defaultTemplate.value, null, 2),
    error: null,
    caseEvaluations,
  }
}

function buildCaseQueryExample(responseCase: EditableResponseCase): string {
  return responseCase.conditions
    .filter((condition) => condition.queryKey.trim() && condition.queryValue.trim())
    .map((condition) => `${encodeURIComponent(condition.queryKey.trim())}=${encodeURIComponent(condition.queryValue.trim())}`)
    .join("&")
}

function serializeResponseEditorState(
  routePath: string,
  responseShape: ResponseShape,
  templateText: string,
  queryKeyDefinitions: EditableQueryKeyDefinition[],
  cases: EditableResponseCase[],
) {
  return JSON.stringify({
    routePath,
    responseShape,
    templateText,
    queryKeyDefinitions: queryKeyDefinitions.map((definition) => ({
      key: definition.key,
      required: definition.required,
    })),
    cases: cases.map((responseCase) => ({
      priority: responseCase.priority,
      conditions: responseCase.conditions.map((condition) => ({
        queryKey: condition.queryKey,
        queryValue: condition.queryValue,
      })),
      templateText: responseCase.templateText,
    })),
  })
}

function parseConflictActualVersion(message: string): number | null {
  const matched = message.match(/actual\s+(\d+)/i)
  if (!matched) {
    return null
  }

  const parsed = Number.parseInt(matched[1] ?? "", 10)
  return Number.isNaN(parsed) ? null : parsed
}

function formatLocalTime(iso: string) {
  return new Date(iso).toLocaleTimeString()
}

function previewStatusClasses(status: number) {
  if (status >= 200 && status < 300) {
    return "bg-emerald-100 text-emerald-700"
  }

  if (status >= 400 && status < 500) {
    return "bg-amber-100 text-amber-700"
  }

  if (status >= 500) {
    return "bg-red-100 text-red-700"
  }

  return "bg-secondary text-foreground"
}

function InlineError({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  )
}

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function buildConfiguredFieldRows(value: Record<string, unknown>): ConfiguredFieldRow[] {
  const rows: ConfiguredFieldRow[] = []

  function walk(node: Record<string, unknown>, parentName: string) {
    for (const [name, rawValue] of Object.entries(node)) {
      if (isRecordLike(rawValue)) {
        walk(rawValue, name)
        continue
      }

      rows.push({
        name,
        parentName,
        defaultValue: rawValue === null ? "" : String(rawValue),
      })
    }
  }

  walk(value, "")
  return rows
}

function toEditableConfiguredRows(rows: ConfiguredFieldRow[]): EditableConfiguredFieldRow[] {
  return rows.map((row, index) => ({
    id: `${row.parentName}:${row.name}:${index}`,
    ...row,
  }))
}

function parsePrimitiveValue(value: string): string | number | boolean {
  const trimmed = value.trim()

  if (trimmed.toLowerCase() === "true") {
    return true
  }

  if (trimmed.toLowerCase() === "false") {
    return false
  }

  const numberValue = Number(trimmed)
  if (trimmed.length > 0 && Number.isFinite(numberValue)) {
    return numberValue
  }

  return value
}

function buildTemplateObjectFromConfiguredRows(rows: EditableConfiguredFieldRow[]): Record<string, unknown> {
  const root: Record<string, unknown> = {}

  for (const row of rows) {
    if (!row.name.trim()) {
      continue
    }

    const name = row.name.trim()
    const parentName = row.parentName.trim()
    const value = parsePrimitiveValue(row.defaultValue)

    if (!parentName) {
      root[name] = value
      continue
    }

    if (!isRecordLike(root[parentName])) {
      root[parentName] = {}
    }

    const parentObject = root[parentName] as Record<string, unknown>
    parentObject[name] = value
  }

  return root
}

function buildTemplateObjectFromFieldNames(fieldNames: string[]): Record<string, unknown> {
  return fieldNames.reduce<Record<string, unknown>>((acc, fieldName) => {
    acc[fieldName] = ""
    return acc
  }, {})
}

export function ResourceDetailPage() {
  const { resourceId } = useParams({ from: "/resources/$resourceId" })

  const resourcesQuery = useAdminResourcesQuery()
  const resourceDetailQuery = useAdminResourceDetailQuery(resourceId)
  const updateFieldsMutation = useUpdateFieldsMutation()
  const addTableRecordMutation = useAddTableRecordMutation()
  const saveResponseMutation = useSaveResponseMutation()
  const previewMutation = useMutation({
    mutationFn: previewMockResponse,
  })

  const [fieldRows, setFieldRows] = useState<EditableFieldRow[]>([])
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [responseRoutePath, setResponseRoutePath] = useState("")
  const [responseShape, setResponseShape] = useState<ResponseShape>("single")
  const [fallbackTemplateText, setFallbackTemplateText] = useState("")
  const [casePreviewQuery, setCasePreviewQuery] = useState("")
  const [responseError, setResponseError] = useState<string | null>(null)
  const [queryKeyError, setQueryKeyError] = useState<string | null>(null)
  const [caseValidationErrors, setCaseValidationErrors] = useState<Record<string, string>>({})
  const [copiedCaseId, setCopiedCaseId] = useState<string | null>(null)
  const [responseTemplateDirty, setResponseTemplateDirty] = useState(false)
  const [responseCases, setResponseCases] = useState<EditableResponseCase[]>([])
  const [queryKeyDefinitions, setQueryKeyDefinitions] = useState<EditableQueryKeyDefinition[]>([
    {
      id: "query-key-1",
      key: "",
      required: false,
    },
  ])
  const [savedResponseSnapshot, setSavedResponseSnapshot] = useState("")
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const [conflictActualVersion, setConflictActualVersion] = useState<number | null>(null)
  const [previewPath, setPreviewPath] = useState("")
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle")
  const [previewRequestedAt, setPreviewRequestedAt] = useState<string | null>(null)
  const [lastPreviewPath, setLastPreviewPath] = useState<string | null>(null)
  const [activity, setActivity] = useState<ActivityItem[]>([])
  const [editableConfiguredRows, setEditableConfiguredRows] = useState<EditableConfiguredFieldRow[]>([])
  const [configuredRowsError, setConfiguredRowsError] = useState<string | null>(null)

  const resources = resourcesQuery.data ?? []
  const selectedResource = resources.find((resource) => resource.id === resourceId) ?? null
  const firstRecord = resourceDetailQuery.data?.records[0]
  const existingFields = resourceDetailQuery.data?.fields ?? []
  const configuredFieldRows = isRecordLike(firstRecord) ? buildConfiguredFieldRows(firstRecord) : []
  const existingFieldNames = existingFields.map((field) => field.name)
  const normalizedResponseRoutePath = selectedResource?.routePath
  const currentResponseVersion =
    (resourceDetailQuery.data?.rules ?? []).find(
      (rule) => rule.httpMethod === "GET" && rule.routePath === normalizedResponseRoutePath,
    )?.version ?? 0
  const savedResponseRule = (resourceDetailQuery.data?.rules ?? []).find(
    (rule) =>
      rule.httpMethod === "GET" &&
      rule.routePath === normalizedResponseRoutePath,
  )
  const configuredRowsSeed = JSON.stringify(configuredFieldRows)
  const savedResponseRuleSeed = JSON.stringify(savedResponseRule ?? null)
  const generatedTemplateObject =
    editableConfiguredRows.length > 0
      ? buildTemplateObjectFromConfiguredRows(editableConfiguredRows)
      : buildTemplateObjectFromFieldNames(existingFieldNames)
  const generatedTemplateSeed = JSON.stringify(generatedTemplateObject)
  const availableQueryKeyOptions = Array.from(
    new Set(
      queryKeyDefinitions
        .map((definition) => definition.key.trim())
        .filter(Boolean),
    ),
  )
  const currentResponseSnapshot = serializeResponseEditorState(
    responseRoutePath,
    responseShape,
    fallbackTemplateText,
    queryKeyDefinitions,
    responseCases,
  )
  const hasUnsavedResponseChanges =
    savedResponseSnapshot.length > 0 && currentResponseSnapshot !== savedResponseSnapshot
  const casePreviewState = buildCasePreviewState(
    casePreviewQuery,
    responseShape,
    fallbackTemplateText,
    responseCases,
  )

  useEffect(() => {
    if (!selectedResource) {
      return
    }

    setResponseRoutePath(selectedResource.routePath)
    setPreviewPath(selectedResource.routePath)
    setResponseTemplateDirty(false)
    setLastSavedAt(null)
  }, [selectedResource?.id])

  useEffect(() => {
    if (existingFields.length === 0) {
      setFieldRows([
        {
          id: `field-row-${Date.now()}`,
          name: "",
          fieldType: "string",
          parentName: "",
        },
      ])
      return
    }

    setFieldRows(
      existingFields.map((field, index) => ({
        id: `field-row-existing-${index}-${field.name}`,
        name: field.name,
        fieldType: (field.fieldType as FieldType) ?? "string",
        parentName: field.parentName ?? "",
      })),
    )
  }, [JSON.stringify(existingFields)])

  useEffect(() => {
    setEditableConfiguredRows(toEditableConfiguredRows(configuredFieldRows))
  }, [configuredRowsSeed])

  useEffect(() => {
    if (responseTemplateDirty) {
      return
    }

    const savedFallbackTemplate =
      savedResponseRule?.fallbackCase?.responseTemplate ?? savedResponseRule?.responseTemplate

    if (savedResponseRule && savedFallbackTemplate !== undefined) {
      const templateText = JSON.stringify(savedFallbackTemplate, null, 2)
      const cases =
        (savedResponseRule.cases ?? []).map((responseCase, index) => ({
          id: `case-${responseCase.priority}-${index}`,
          priority: responseCase.priority,
          conditions:
            responseCase.conditions && responseCase.conditions.length > 0
              ? responseCase.conditions.map((condition) =>
                  createEditableResponseCondition(condition.queryKey, condition.queryValue),
                )
              : [createEditableResponseCondition(responseCase.queryKey, responseCase.queryValue)],
          templateText: JSON.stringify(responseCase.responseTemplate, null, 2),
        }))
      const derivedQueryKeyDefinitions = Array.from(
        new Set(
          cases
            .flatMap((responseCase) => responseCase.conditions.map((condition) => condition.queryKey.trim()))
            .filter(Boolean),
        ),
      ).map((key, index) => ({
        id: `query-key-loaded-${index}-${key}`,
        key,
        required: false,
      }))
      const apiQueryKeyDefinitions =
        (savedResponseRule.queryKeyDefinitions ?? [])
          .map((definition, index) => ({
            id: `query-key-api-${index}-${definition.key}`,
            key: definition.key.trim(),
            required: definition.required,
          }))
          .filter((definition) => definition.key.length > 0)
      const nextQueryKeyDefinitions =
        apiQueryKeyDefinitions.length > 0
          ? apiQueryKeyDefinitions
          : derivedQueryKeyDefinitions.length > 0
            ? derivedQueryKeyDefinitions
          : [
              {
                id: "query-key-1",
                key: "",
                required: false,
              },
            ]

      setFallbackTemplateText(templateText)
      setResponseShape(savedResponseRule.responseShape)
      setResponseCases(cases)
      setQueryKeyDefinitions(nextQueryKeyDefinitions)
      setQueryKeyError(null)
      setCaseValidationErrors({})
      setSavedResponseSnapshot(
        serializeResponseEditorState(
          savedResponseRule.routePath,
          savedResponseRule.responseShape,
          templateText,
          nextQueryKeyDefinitions,
          cases,
        ),
      )
      return
    }

    const defaultTemplate =
      responseShape === "list" ? [generatedTemplateObject] : generatedTemplateObject
    const templateText = JSON.stringify(defaultTemplate, null, 2)
    setFallbackTemplateText(templateText)
    setResponseCases([])
    setQueryKeyDefinitions([
      {
        id: "query-key-1",
        key: "",
        required: false,
      },
    ])
    setQueryKeyError(null)
    setCaseValidationErrors({})
    setSavedResponseSnapshot(
      serializeResponseEditorState(responseRoutePath, responseShape, templateText, [], []),
    )
  }, [
    generatedTemplateSeed,
    responseShape,
    responseTemplateDirty,
    savedResponseRuleSeed,
  ])

  useEffect(() => {
    if (!hasUnsavedResponseChanges) {
      return
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [hasUnsavedResponseChanges])

  function pushActivity(kind: ActivityItem["kind"], message: string) {
    const item: ActivityItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      message,
      at: new Date().toISOString(),
    }

    setActivity((prev) => [item, ...prev].slice(0, 8))
  }

  async function runPreview(path: string) {
    const result = await previewMutation.mutateAsync(path)
    const normalizedPath = path.startsWith("/") ? path : `/${path}`
    setPreviewRequestedAt(new Date().toISOString())
    setLastPreviewPath(normalizedPath)
    pushActivity("preview", `Previewed /mock${normalizedPath} -> ${result.status}`)
  }

  function normalizePath(path: string) {
    const trimmed = path.trim()
    return trimmed.startsWith("/") ? trimmed : `/${trimmed}`
  }

  function updateFieldRow<K extends keyof Omit<EditableFieldRow, "id">>(
    id: string,
    key: K,
    value: EditableFieldRow[K],
  ) {
    setFieldRows((prev) => {
      const nextRows = prev.map((row) =>
        row.id === id
          ? {
              ...row,
              [key]: value,
            }
          : row,
      )

      if (key !== "fieldType" || value === "object") {
        return nextRows
      }

      const updatedRow = nextRows.find((row) => row.id === id)
      const updatedName = updatedRow?.name.trim()

      if (!updatedName) {
        return nextRows
      }

      const rowsByName = new Map(
        nextRows
          .map((row) => [row.name.trim().toLowerCase(), row] as const)
          .filter(([name]) => name.length > 0),
      )
      const removedNames = new Set<string>([updatedName.toLowerCase()])
      let changed = true

      while (changed) {
        changed = false
        for (const row of nextRows) {
          const rowName = row.name.trim()
          const rowNameLower = rowName.toLowerCase()

          if (!rowName || removedNames.has(rowNameLower)) {
            continue
          }

          const parentLower = row.parentName.trim().toLowerCase()
          if (!parentLower || !removedNames.has(parentLower)) {
            continue
          }

          const parent = rowsByName.get(parentLower)
          if (!parent || parent.id === id) {
            removedNames.add(rowNameLower)
            changed = true
          }
        }
      }

      return nextRows.filter((row) => {
        const rowName = row.name.trim()
        if (!rowName) {
          return true
        }

        const rowNameLower = rowName.toLowerCase()
        return row.id === id || !removedNames.has(rowNameLower)
      })
    })
  }

  function addEmptyFieldRow() {
    setFieldRows((prev) => [
      ...prev,
      {
        id: `field-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: "",
        fieldType: "string",
        parentName: "",
      },
    ])
  }

  function removeFieldRow(id: string) {
    setFieldRows((prev) => {
      if (prev.length === 1) {
        return prev
      }

      return prev.filter((row) => row.id !== id)
    })
  }

  async function handleAddField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldError(null)

    if (!selectedResource) {
      setFieldError("Resource not found.")
      return
    }

    const normalizedRows = fieldRows.map((row) => ({
      name: row.name.trim(),
      fieldType: row.fieldType,
      parentName: row.parentName.trim(),
    }))

    const rowsToSave = normalizedRows.filter((row) => row.name.length > 0)

    if (rowsToSave.length === 0) {
      setFieldError("Add at least one field.")
      return
    }

    const duplicateInRequest = rowsToSave.some(
      (row, index) =>
        rowsToSave.findIndex(
          (candidate) => candidate.name.toLowerCase() === row.name.toLowerCase(),
        ) !== index,
    )

    if (duplicateInRequest) {
      setFieldError("Duplicate field names in the current table are not allowed.")
      return
    }

    const objectFieldNames = new Set(
      rowsToSave.filter((row) => row.fieldType === "object").map((row) => row.name),
    )
    if (rowsToSave.some((row) => row.parentName && !objectFieldNames.has(row.parentName))) {
      setFieldError("Parent field must be an object-type field.")
      return
    }

    try {
      await updateFieldsMutation.mutateAsync({
        resourceId: selectedResource.id,
        fields: rowsToSave.map((row) => ({
          name: row.name,
          fieldType: row.fieldType,
          parentName: row.parentName || undefined,
        })),
      })

      pushActivity("field", `Saved ${rowsToSave.length} field(s)`)

    } catch (error) {
      if (error instanceof ApiError) {
        setFieldError(error.message)
        return
      }

      setFieldError("Could not save fields. Please retry.")
    }
  }

  function updateConfiguredDefaultValue(id: string, value: string) {
    setEditableConfiguredRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              defaultValue: value,
            }
          : row,
      ),
    )
  }

  async function handleSaveConfiguredRows() {
    setConfiguredRowsError(null)

    if (!selectedResource) {
      setConfiguredRowsError("Resource not found.")
      return
    }

    if (editableConfiguredRows.length === 0) {
      setConfiguredRowsError("No configured rows to save.")
      return
    }

    const rows = editableConfiguredRows.map((row) => ({
      name: row.name.trim(),
      parentName: row.parentName.trim() || undefined,
      defaultValue: row.defaultValue,
    }))

    if (rows.some((row) => row.name.length === 0)) {
      setConfiguredRowsError("Each configured row must include a field name.")
      return
    }

    try {
      await addTableRecordMutation.mutateAsync({
        resourceId: selectedResource.id,
        rows,
      })
      pushActivity("record", `Saved configured response fields (${rows.length} rows)`)
    } catch (error) {
      if (error instanceof ApiError) {
        setConfiguredRowsError(error.message)
        return
      }

      setConfiguredRowsError("Could not save configured response fields. Please retry.")
    }
  }

  function resetTemplateFromFields() {
    const template = responseShape === "list" ? [generatedTemplateObject] : generatedTemplateObject
    setFallbackTemplateText(JSON.stringify(template, null, 2))
    setResponseTemplateDirty(true)
    setResponseError(null)
    setConflictActualVersion(null)
  }

  function formatTemplateJson() {
    setResponseError(null)
    setConflictActualVersion(null)

    try {
      const parsed = JSON.parse(fallbackTemplateText) as unknown
      setFallbackTemplateText(JSON.stringify(parsed, null, 2))
    } catch {
      setResponseError("Template is not valid JSON.")
    }
  }

  function addResponseCase() {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      reindexResponseCases([
        ...prev,
        {
          id: `response-case-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          priority: prev.length + 1,
          conditions: [
            createEditableResponseCondition(
              queryKeyDefinitions.map((definition) => definition.key.trim()).find(Boolean) ?? "",
            ),
          ],
          templateText: fallbackTemplateText || "{}",
        },
      ]),
    )
  }

  function removeResponseCase(id: string) {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      reindexResponseCases(prev.filter((responseCase) => responseCase.id !== id)),
    )
  }

  function moveResponseCase(id: string, direction: "up" | "down") {
    setCaseValidationErrors({})
    setResponseCases((prev) => {
      const currentIndex = prev.findIndex((responseCase) => responseCase.id === id)

      if (currentIndex < 0) {
        return prev
      }

      const nextIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1

      if (nextIndex < 0 || nextIndex >= prev.length) {
        return prev
      }

      const next = [...prev]
      const [moved] = next.splice(currentIndex, 1)
      next.splice(nextIndex, 0, moved)
      return reindexResponseCases(next)
    })
  }

  function updateResponseCase<K extends keyof Omit<EditableResponseCase, "id">>(
    id: string,
    key: K,
    value: EditableResponseCase[K],
  ) {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      prev.map((responseCase) =>
        responseCase.id === id
          ? {
              ...responseCase,
              [key]: value,
            }
          : responseCase,
      ),
    )
  }

  function addResponseCondition(caseId: string) {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      prev.map((responseCase) =>
        responseCase.id === caseId
          ? {
              ...responseCase,
              conditions: [
                ...responseCase.conditions,
                createEditableResponseCondition(
                  queryKeyDefinitions.map((definition) => definition.key.trim()).find(Boolean) ?? "",
                ),
              ],
            }
          : responseCase,
      ),
    )
  }

  function removeResponseCondition(caseId: string, conditionId: string) {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      prev.map((responseCase) => {
        if (responseCase.id !== caseId) {
          return responseCase
        }

        if (responseCase.conditions.length === 1) {
          return {
            ...responseCase,
            conditions: [createEditableResponseCondition()],
          }
        }

        return {
          ...responseCase,
          conditions: responseCase.conditions.filter((condition) => condition.id !== conditionId),
        }
      }),
    )
  }

  function updateResponseCondition(
    caseId: string,
    conditionId: string,
    key: keyof Omit<EditableResponseCondition, "id">,
    value: string,
  ) {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      prev.map((responseCase) =>
        responseCase.id === caseId
          ? {
              ...responseCase,
              conditions: responseCase.conditions.map((condition) =>
                condition.id === conditionId
                  ? {
                      ...condition,
                      [key]: value,
                    }
                  : condition,
              ),
            }
          : responseCase,
      ),
    )
  }

  function addQueryKeyDefinitionRow() {
    setQueryKeyError(null)
    setQueryKeyDefinitions((prev) => [
      ...prev,
      {
        id: `query-key-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        key: "",
        required: false,
      },
    ])
  }

  function updateQueryKeyDefinition(
    id: string,
    key: keyof Omit<EditableQueryKeyDefinition, "id">,
    value: string | boolean,
  ) {
    setQueryKeyError(null)
    setQueryKeyDefinitions((prev) => {
      const target = prev.find((definition) => definition.id === id)
      const previousKey = target?.key.trim() ?? ""
      const nextDefinitions = prev.map((definition) =>
        definition.id === id
          ? {
              ...definition,
              [key]: value,
            }
          : definition,
      )

      if (key !== "key") {
        return nextDefinitions
      }

      const nextKey = String(value).trim()
      if (!previousKey || !nextKey || previousKey === nextKey) {
        return nextDefinitions
      }

      setResponseCases((existingCases) =>
        existingCases.map((responseCase) => ({
          ...responseCase,
          conditions: responseCase.conditions.map((condition) =>
            condition.queryKey.trim() === previousKey
              ? {
                  ...condition,
                  queryKey: nextKey,
                }
              : condition,
          ),
        })),
      )

      return nextDefinitions
    })
  }

  function removeQueryKeyDefinitionRow(id: string) {
    setQueryKeyError(null)
    const definition = queryKeyDefinitions.find((item) => item.id === id)
    const targetKey = definition?.key.trim() ?? ""

    if (targetKey.length > 0) {
      const isUsed = responseCases.some((responseCase) =>
        responseCase.conditions.some((condition) => condition.queryKey.trim() === targetKey),
      )

      if (isUsed) {
        setQueryKeyError(`Cannot remove key '${targetKey}' because it is used in conditional cases.`)
        return
      }
    }

    setQueryKeyDefinitions((prev) => {
      if (prev.length === 1) {
        return [
          {
            id: prev[0]?.id ?? "query-key-1",
            key: "",
            required: false,
          },
        ]
      }

      return prev.filter((item) => item.id !== id)
    })
  }

  function formatCaseTemplateJson(caseId: string) {
    setCaseValidationErrors({})
    setResponseCases((prev) =>
      prev.map((responseCase) => {
        if (responseCase.id !== caseId) {
          return responseCase
        }

        try {
          const parsed = JSON.parse(responseCase.templateText) as unknown
          return {
            ...responseCase,
            templateText: JSON.stringify(parsed, null, 2),
          }
        } catch {
          setResponseError(`Case ${responseCase.priority} template is not valid JSON.`)
          return responseCase
        }
      }),
    )
  }

  async function handleSaveResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResponseError(null)
    setQueryKeyError(null)
    setCaseValidationErrors({})
    setConflictActualVersion(null)

    if (!selectedResource) {
      setResponseError("Resource not found.")
      return
    }

    const normalizedRoutePath = selectedResource.routePath

    let parsedTemplate: unknown

    try {
      parsedTemplate = JSON.parse(fallbackTemplateText) as unknown
    } catch {
      setResponseError("Template is not valid JSON.")
      return
    }

    if (responseShape === "single" && !isRecordLike(parsedTemplate)) {
      setResponseError("Single shape requires an object JSON template.")
      return
    }

    if (responseShape === "list" && !Array.isArray(parsedTemplate)) {
      setResponseError("List shape requires an array JSON template.")
      return
    }

    const normalizedQueryKeyDefinitions = queryKeyDefinitions
      .map((definition) => ({
        id: definition.id,
        key: definition.key.trim(),
        required: definition.required,
      }))
      .filter((definition) => definition.key.length > 0)

    const duplicateQueryKey = normalizedQueryKeyDefinitions.find(
      (definition, index) =>
        normalizedQueryKeyDefinitions.findIndex(
          (candidate) => candidate.key.toLowerCase() === definition.key.toLowerCase(),
        ) !== index,
    )

    if (duplicateQueryKey) {
      setQueryKeyError(`Query key '${duplicateQueryKey.key}' is duplicated.`)
      setResponseError("Duplicate query keys are not allowed.")
      return
    }

    const availableQueryKeys = new Set(
      normalizedQueryKeyDefinitions.map((definition) => definition.key),
    )
    const requiredQueryKeys = normalizedQueryKeyDefinitions
      .filter((definition) => definition.required)
      .map((definition) => definition.key)

    const parsedCases: {
      priority: number
      queryKey: string
      queryValue: string
      conditions: {
        queryKey: string
        queryValue: string
      }[]
      responseTemplate: unknown
    }[] = []
    const nextCaseValidationErrors: Record<string, string> = {}

    const normalizedResponseCases = reindexResponseCases(responseCases)
    const seenCaseConditionSets = new Set<string>()

    for (const responseCase of normalizedResponseCases) {
      const normalizedConditions = responseCase.conditions
        .map((condition) => ({
          queryKey: condition.queryKey.trim(),
          queryValue: condition.queryValue.trim(),
        }))
      if (normalizedConditions.length === 0) {
        nextCaseValidationErrors[responseCase.id] = "At least one condition is required."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError("Each response case must include at least one condition.")
        return
      }

      if (normalizedConditions.some((condition) => !condition.queryKey || !condition.queryValue)) {
        nextCaseValidationErrors[responseCase.id] = "Each condition requires both query key and query value."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError("Each condition requires both query key and query value.")
        return
      }

      if (normalizedConditions.some((condition) => !availableQueryKeys.has(condition.queryKey))) {
        nextCaseValidationErrors[responseCase.id] = "Condition key must be selected from query key definitions."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError("Each condition key must come from query key definitions.")
        return
      }

      const caseKeys = new Set<string>()
      for (const condition of normalizedConditions) {
        const lowered = condition.queryKey.toLowerCase()
        if (caseKeys.has(lowered)) {
          nextCaseValidationErrors[responseCase.id] = "Duplicate query key inside the same case is not allowed."
          setCaseValidationErrors(nextCaseValidationErrors)
          setResponseError("Duplicate query key inside a case is not allowed.")
          return
        }
        caseKeys.add(lowered)
      }

      const missingRequiredKey = requiredQueryKeys.find(
        (requiredKey) =>
          !normalizedConditions.some(
            (condition) =>
              condition.queryKey.toLowerCase() === requiredKey.toLowerCase(),
          ),
      )
      if (missingRequiredKey) {
        nextCaseValidationErrors[responseCase.id] = `Required key '${missingRequiredKey}' is missing.`
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError("Every case must include all required query keys.")
        return
      }

      const conditionPairSet = new Set<string>()
      for (const condition of normalizedConditions) {
        const pairKey = `${condition.queryKey}\u0000${condition.queryValue}`
        if (conditionPairSet.has(pairKey)) {
          nextCaseValidationErrors[responseCase.id] = "Duplicate conditions inside the same case are not allowed."
          setCaseValidationErrors(nextCaseValidationErrors)
          setResponseError("Duplicate conditions inside a case are not allowed.")
          return
        }
        conditionPairSet.add(pairKey)
      }

      const caseConditionSetKey = [...conditionPairSet].sort().join("\u0001")
      if (seenCaseConditionSets.has(caseConditionSetKey)) {
        nextCaseValidationErrors[responseCase.id] = "Duplicate condition set. Another case already uses the same conditions."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError("Duplicate conditional cases are not allowed.")
        return
      }
      seenCaseConditionSets.add(caseConditionSetKey)

      let parsedCaseTemplate: unknown

      try {
        parsedCaseTemplate = JSON.parse(responseCase.templateText) as unknown
      } catch {
        nextCaseValidationErrors[responseCase.id] = "Template JSON is invalid."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError(`Case ${responseCase.priority} template is not valid JSON.`)
        return
      }

      if (responseShape === "single" && !isRecordLike(parsedCaseTemplate)) {
        nextCaseValidationErrors[responseCase.id] = "Single shape requires object JSON."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError(`Case ${responseCase.priority} must use object JSON for single shape.`)
        return
      }

      if (responseShape === "list" && !Array.isArray(parsedCaseTemplate)) {
        nextCaseValidationErrors[responseCase.id] = "List shape requires array JSON."
        setCaseValidationErrors(nextCaseValidationErrors)
        setResponseError(`Case ${responseCase.priority} must use array JSON for list shape.`)
        return
      }

      parsedCases.push({
        priority: responseCase.priority,
        queryKey: normalizedConditions[0]?.queryKey ?? "",
        queryValue: normalizedConditions[0]?.queryValue ?? "",
        conditions: normalizedConditions,
        responseTemplate: parsedCaseTemplate,
      })
    }

    try {
      await saveResponseMutation.mutateAsync({
        resourceId: selectedResource.id,
        routePath: normalizedRoutePath,
        responseShape,
        fallbackCase: {
          responseTemplate: parsedTemplate,
        },
        queryKeyDefinitions: normalizedQueryKeyDefinitions.map((definition) => ({
          key: definition.key,
          required: definition.required,
        })),
        cases: parsedCases,
        expectedVersion: savedResponseRule?.version ?? 0,
      })
      pushActivity("rule", `Saved response GET ${normalizedRoutePath} (${responseShape})`)
      const nextTemplateText = JSON.stringify(parsedTemplate, null, 2)
      setFallbackTemplateText(nextTemplateText)
      setResponseCases(normalizedResponseCases)
      setQueryKeyError(null)
      setCaseValidationErrors({})
      setSavedResponseSnapshot(
        serializeResponseEditorState(
          normalizedRoutePath,
          responseShape,
          nextTemplateText,
          queryKeyDefinitions,
          normalizedResponseCases,
        ),
      )
      setLastSavedAt(new Date().toISOString())
      setResponseTemplateDirty(false)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setConflictActualVersion(parseConflictActualVersion(error.message))
          setResponseError("Response has been updated elsewhere. Reload latest and retry.")
          return
        }

        setResponseError(error.message)
        return
      }

      setResponseError("Could not save response. Please retry.")
    }
  }

  async function handleReloadLatestResponse() {
    setResponseError(null)
    setConflictActualVersion(null)
    await resourceDetailQuery.refetch()
  }

  async function handleCopyCaseQuery(responseCase: EditableResponseCase) {
    const queryExample = buildCaseQueryExample(responseCase)
    if (!queryExample || queryExample === "=") {
      setResponseError("Case query key/value is required before copying.")
      return
    }

    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard API is unavailable.")
      }

      await navigator.clipboard.writeText(queryExample)
      setCopiedCaseId(responseCase.id)
      setTimeout(() => {
        setCopiedCaseId((previous) => (previous === responseCase.id ? null : previous))
      }, 1200)
      pushActivity("preview", `Copied case query: ${queryExample}`)
    } catch {
      setResponseError("Could not copy case query. Please check browser permissions.")
    }
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPreviewError(null)

    const normalizedPath = previewPath.trim()

    if (!normalizedPath) {
      setPreviewError("Preview path is required.")
      return
    }

    try {
      await runPreview(normalizedPath)
    } catch {
      setPreviewError("Could not call runtime preview. Please retry.")
    }
  }

  async function handleCopyMockUrl() {
    setPreviewError(null)
    setCopyStatus("idle")

    const normalizedPath = previewPath.trim()

    if (!normalizedPath) {
      setPreviewError("Preview path is required.")
      return
    }

    const routePath = normalizePath(normalizedPath)
    const mockUrl = `http://localhost:5091/mock${routePath}`

    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard API is unavailable.")
      }

      await navigator.clipboard.writeText(mockUrl)
      setCopyStatus("copied")
      pushActivity("preview", `Copied mock URL ${mockUrl}`)
    } catch {
      setCopyStatus("failed")
      setPreviewError("Could not copy mock URL. Please check browser permissions.")
    }

    try {
      await runPreview(normalizedPath)
    } catch {
      setPreviewError("Could not call runtime preview. Please retry.")
    }
  }

  if (resourcesQuery.isLoading) {
    return (
      <section className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm text-muted-foreground">Loading resource details...</p>
      </section>
    )
  }

  if (resourcesQuery.isError || !selectedResource) {
    return (
      <section className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm text-destructive">Resource not found or failed to load.</p>
        <Link
          to="/resources"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-4")}
        >
          Back to Resources
        </Link>
      </section>
    )
  }

  return (
    <section className="space-y-6">
      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
              Resource Detail
            </p>
            <h3 className="mt-2 text-3xl font-semibold text-foreground">{selectedResource.routePath}</h3>
          </div>
          <Link to="/resources" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to Resources
          </Link>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="text-muted-foreground">Fields</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{selectedResource.fieldCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="text-muted-foreground">Records</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{selectedResource.recordCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="text-muted-foreground">Rules</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{selectedResource.ruleCount}</p>
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-lg font-semibold text-foreground">Manage Fields</h4>
          <Button type="button" variant="outline" size="sm" onClick={addEmptyFieldRow}>
            Add Row
          </Button>
        </div>
        <form className="mt-4 space-y-3" onSubmit={handleAddField}>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium text-foreground">Field Name</th>
                  <th className="px-4 py-3 font-medium text-foreground">Field Type</th>
                  <th className="px-4 py-3 font-medium text-foreground">Parent Field</th>
                  <th className="px-4 py-3 font-medium text-foreground">Action</th>
                </tr>
              </thead>
              <tbody>
                {fieldRows.map((row) => (
                  <tr key={row.id} className="border-t border-border align-top">
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(event) => updateFieldRow(row.id, "name", event.target.value)}
                        placeholder="field name (for example: user)"
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.fieldType}
                        onChange={(event) =>
                          updateFieldRow(row.id, "fieldType", event.target.value as FieldType)
                        }
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <option value="string">string</option>
                        <option value="number">number</option>
                        <option value="boolean">boolean</option>
                        <option value="object">object</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.parentName}
                        onChange={(event) => updateFieldRow(row.id, "parentName", event.target.value)}
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <option value="">No parent</option>
                        {fieldRows
                          .filter((candidate) => candidate.id !== row.id)
                          .filter((candidate) => candidate.fieldType === "object")
                          .map((candidate) => candidate.name.trim())
                          .filter(Boolean)
                          .map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                          ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={fieldRows.length === 1}
                        onClick={() => removeFieldRow(row.id)}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <InlineError message={fieldError} />
          <div className="flex justify-end">
            <Button type="submit" disabled={updateFieldsMutation.isPending}>
              {updateFieldsMutation.isPending ? "Saving..." : "Save Fields"}
            </Button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-card/80 p-5">
          <h4 className="text-lg font-semibold text-foreground">Edit Response</h4>
          <form className="mt-4 space-y-3" onSubmit={handleSaveResponse}>
            <p className="text-sm text-muted-foreground">HTTP method is fixed to GET.</p>
            <label htmlFor="response-route-path" className="block text-sm font-medium text-foreground">
              Route Path
            </label>
            <input
              id="response-route-path"
              type="text"
              value={responseRoutePath}
              readOnly
              placeholder="/articles"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <label htmlFor="response-shape" className="block text-sm font-medium text-foreground">
              Response Shape
            </label>
            <select
              id="response-shape"
              value={responseShape}
              onChange={(event) => {
                const nextShape = event.target.value as ResponseShape
                if (nextShape !== responseShape) {
                  setFallbackTemplateText((current) => convertTemplateTextForShape(current, nextShape))
                  setResponseCases((current) =>
                    current.map((responseCase) => ({
                      ...responseCase,
                      templateText: convertTemplateTextForShape(responseCase.templateText, nextShape),
                    })),
                  )
                  setResponseTemplateDirty(true)
                  setResponseError(null)
                  setCaseValidationErrors({})
                }
                setResponseShape(nextShape)
                setResponseTemplateDirty(true)
              }}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="single">single</option>
              <option value="list">list</option>
            </select>
            <div className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground">
              <span className="font-medium">Current fields: </span>
              {existingFieldNames.length > 0 ? existingFieldNames.join(", ") : "-"}
            </div>
            <label htmlFor="response-template" className="block text-sm font-medium text-foreground">
              Fallback Case Template JSON
            </label>
            <textarea
              id="response-template"
              value={fallbackTemplateText}
              onChange={(event) => {
                setFallbackTemplateText(event.target.value)
                setResponseTemplateDirty(true)
              }}
              className="min-h-44 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <div className="rounded-md border border-border bg-background p-3">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">Query Key Definitions</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addQueryKeyDefinitionRow}
                  aria-label="Add Key"
                  title="Add Key"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead className="bg-muted/40 text-left">
                    <tr>
                      <th className="px-3 py-2 font-medium text-foreground">Key</th>
                      <th className="px-3 py-2 font-medium text-foreground">Required</th>
                      <th className="px-3 py-2 font-medium text-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queryKeyDefinitions.map((definition) => (
                      <tr key={definition.id} className="border-t border-border align-top">
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={definition.key}
                            onChange={(event) =>
                              updateQueryKeyDefinition(definition.id, "key", event.target.value)
                            }
                            placeholder="query key (for example: status)"
                            aria-label={`query key definition ${definition.id}`}
                            className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          />
                        </td>
                        <td className="px-3 py-2 align-middle">
                          <label className="inline-flex items-center text-sm text-foreground">
                            <input
                              type="checkbox"
                              checked={definition.required}
                              onChange={(event) =>
                                updateQueryKeyDefinition(definition.id, "required", event.target.checked)
                              }
                              aria-label={`query key required ${definition.id}`}
                            />
                          </label>
                        </td>
                        <td className="px-3 py-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeQueryKeyDefinitionRow(definition.id)}
                            aria-label="Remove"
                            title="Remove"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <InlineError message={queryKeyError} />
            </div>
            <div className="rounded-md border border-border bg-background p-3">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">Conditional Cases (Query Match)</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addResponseCase}
                  aria-label="Add Case"
                  title="Add Case"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {responseCases.length === 0 ? (
                <p className="text-sm text-muted-foreground">No conditional cases. Fallback case will be used.</p>
              ) : (
                <div className="space-y-3">
                  {responseCases.map((responseCase, index) => {
                    const templateValidation = parseTemplateByShape(responseShape, responseCase.templateText)
                    const rowStatus = caseValidationErrors[responseCase.id]
                      ? "Error"
                      : templateValidation.ok
                        ? "Ready"
                        : "Invalid Template"

                    return (
                      <div
                        key={responseCase.id}
                        className={cn(
                          "relative rounded-md border border-border bg-card p-3",
                          caseValidationErrors[responseCase.id] ? "bg-destructive/5" : "",
                        )}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeResponseCase(responseCase.id)}
                          aria-label="Remove Case"
                          title="Remove Case"
                          className="absolute top-2 right-2"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                        <div className="mb-3 flex items-center gap-2 pr-8">
                          <p className="text-sm font-medium text-foreground">Case #{responseCase.priority}</p>
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                              rowStatus === "Ready" && "bg-emerald-100 text-emerald-700",
                              rowStatus !== "Ready" && "bg-amber-100 text-amber-700",
                              rowStatus === "Error" && "bg-red-100 text-red-700",
                            )}
                          >
                            {rowStatus}
                          </span>
                        </div>
                        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">Conditions (AND)</p>
                            <div className="mt-1 space-y-2">
                              {responseCase.conditions.map((condition) => (
                                <div key={condition.id} className="flex gap-2">
                                  <select
                                    value={condition.queryKey}
                                    aria-label={`case query key ${responseCase.id} ${condition.id}`}
                                    onChange={(event) =>
                                      updateResponseCondition(
                                        responseCase.id,
                                        condition.id,
                                        "queryKey",
                                        event.target.value,
                                      )
                                    }
                                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                  >
                                    <option value="">Select key</option>
                                    {availableQueryKeyOptions.map((option) => (
                                      <option key={option} value={option}>
                                        {option}
                                      </option>
                                    ))}
                                    {condition.queryKey &&
                                    !availableQueryKeyOptions.includes(condition.queryKey) ? (
                                      <option value={condition.queryKey}>{condition.queryKey}</option>
                                    ) : null}
                                  </select>
                                  <input
                                    type="text"
                                    value={condition.queryValue}
                                    aria-label={`case query value ${responseCase.id} ${condition.id}`}
                                    onChange={(event) =>
                                      updateResponseCondition(
                                        responseCase.id,
                                        condition.id,
                                        "queryValue",
                                        event.target.value,
                                      )
                                    }
                                    placeholder="query value"
                                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => removeResponseCondition(responseCase.id, condition.id)}
                                    aria-label={`remove case condition ${responseCase.id} ${condition.id}`}
                                    title="Remove Condition"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              ))}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => addResponseCondition(responseCase.id)}
                                aria-label="Add Condition"
                                title="Add Condition"
                              >
                                <Plus className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">Action</p>
                            <div className="mt-1 flex flex-wrap gap-2 pr-8">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => moveResponseCase(responseCase.id, "up")}
                                disabled={index === 0}
                                aria-label={`move case up ${responseCase.id}`}
                                title="Move Up"
                              >
                                <ChevronUp className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => moveResponseCase(responseCase.id, "down")}
                                disabled={index === responseCases.length - 1}
                                aria-label={`move case down ${responseCase.id}`}
                                title="Move Down"
                              >
                                <ChevronDown className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  void handleCopyCaseQuery(responseCase)
                                }}
                                aria-label={`copy case query ${responseCase.id}`}
                              >
                                {copiedCaseId === responseCase.id ? "Copied" : "Copy Query"}
                              </Button>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 border-t border-border pt-3">
                          <div className="mb-2 flex items-center justify-between">
                            <p className="text-xs font-medium text-muted-foreground">Template</p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => formatCaseTemplateJson(responseCase.id)}
                              aria-label={`format case json ${responseCase.id}`}
                            >
                              Format Case JSON
                            </Button>
                          </div>
                          <textarea
                            value={responseCase.templateText}
                            aria-label={`case template ${responseCase.id}`}
                            onChange={(event) =>
                              updateResponseCase(responseCase.id, "templateText", event.target.value)
                            }
                            className="min-h-24 w-full rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          />
                          {caseValidationErrors[responseCase.id] ? (
                            <p
                              className="mt-1 text-xs text-destructive"
                              aria-label={`case error ${responseCase.id}`}
                            >
                              {caseValidationErrors[responseCase.id]}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            <div className="rounded-md border border-border bg-background p-3">
              <p className="text-sm font-medium text-foreground">Case Match Preview</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Input query string to verify which case would match. Example: status=active
              </p>
              <input
                type="text"
                value={casePreviewQuery}
                onChange={(event) => setCasePreviewQuery(event.target.value)}
                aria-label="case preview query"
                placeholder="status=active"
                className="mt-2 h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
              <p className="mt-2 text-sm text-foreground">
                {casePreviewState.matchedCase
                  ? `Matched case #${casePreviewState.matchedCase.priority} (${casePreviewState.matchedCase.conditionText})`
                  : "Matched case: fallback case"}
              </p>
              {casePreviewState.caseEvaluations.length > 0 ? (
                <div className="mt-2 rounded-md border border-border bg-muted/20 p-2 text-xs text-foreground">
                  <p className="font-medium">Mismatch Details</p>
                  <ul className="mt-1 space-y-1">
                    {casePreviewState.caseEvaluations.map((evaluation) => (
                      <li key={`preview-eval-${evaluation.casePriority}-${evaluation.conditionText}`}>
                        {evaluation.result === "matched"
                          ? `Case #${evaluation.casePriority}: matched (${evaluation.conditionText})`
                          : evaluation.result === "missing-key"
                            ? `Case #${evaluation.casePriority}: missing key (${evaluation.conditionText})`
                            : evaluation.result === "value-mismatch"
                              ? `Case #${evaluation.casePriority}: value mismatch (${evaluation.conditionText}), actual: ${evaluation.actualValues.join(", ")}`
                              : `Case #${evaluation.casePriority}: skipped after higher-priority match`}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {casePreviewState.error ? (
                <p className="mt-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {casePreviewState.error}
                </p>
              ) : null}
              {casePreviewState.effectiveTemplateText ? (
                <pre className="mt-2 overflow-x-auto rounded-md bg-secondary/60 p-3 text-xs text-foreground">
                  {casePreviewState.effectiveTemplateText}
                </pre>
              ) : null}
            </div>
            <InlineError message={responseError} />
            <div className="text-sm text-muted-foreground">
              {hasUnsavedResponseChanges ? "Unsaved changes" : "All changes saved"}
              {lastSavedAt ? ` · Last saved at ${formatLocalTime(lastSavedAt)}` : ""}
              {` · Version ${currentResponseVersion}`}
              {conflictActualVersion !== null ? ` · Latest version ${conflictActualVersion}` : ""}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {conflictActualVersion !== null ? (
                <Button type="button" variant="outline" onClick={() => void handleReloadLatestResponse()}>
                  Reload Latest
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={resetTemplateFromFields}>
                Generate from Fields
              </Button>
              <Button type="button" variant="outline" onClick={formatTemplateJson}>
                Format JSON
              </Button>
              <Button type="submit" disabled={saveResponseMutation.isPending}>
                {saveResponseMutation.isPending ? "Saving..." : "Save Response"}
              </Button>
            </div>
          </form>
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Configured Response Fields
        </p>
        <h4 className="mt-3 text-2xl font-semibold text-foreground">Current response structure</h4>
        <p className="mt-2 text-sm text-muted-foreground">
          Derived from the latest saved record. You can verify nested parent-child relationships here.
        </p>

        {resourceDetailQuery.isLoading ? (
          <p className="mt-5 text-sm text-muted-foreground">Loading configured fields...</p>
        ) : resourceDetailQuery.isError ? (
          <p className="mt-5 text-sm text-destructive">Failed to load configured fields.</p>
        ) : editableConfiguredRows.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            No configured response fields yet. Save a record from this table first.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium text-foreground">Field Name</th>
                    <th className="px-4 py-3 font-medium text-foreground">Parent Field</th>
                    <th className="px-4 py-3 font-medium text-foreground">Default Value</th>
                  </tr>
                </thead>
                <tbody>
                  {editableConfiguredRows.map((row) => (
                    <tr key={row.id} className="border-t border-border">
                      <td className="px-4 py-3 text-foreground">{row.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.parentName || "-"}</td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={row.defaultValue}
                          onChange={(event) => updateConfiguredDefaultValue(row.id, event.target.value)}
                          aria-label={`default value ${row.parentName ? `${row.parentName}.` : ""}${row.name}`}
                          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <InlineError message={configuredRowsError} />
            <Button
              type="button"
              variant="outline"
              disabled={addTableRecordMutation.isPending}
              onClick={() => {
                void handleSaveConfiguredRows()
              }}
            >
              {addTableRecordMutation.isPending ? "Saving..." : "Save as Record"}
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Runtime Preview
        </p>
        <h4 className="mt-3 text-2xl font-semibold text-foreground">Mock endpoint response</h4>
        <p className="mt-2 text-sm text-muted-foreground">
          Invoke the fixed runtime entrypoint `/mock/{`{path}`}` using this resource.
        </p>

        <form className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start" onSubmit={handlePreview}>
          <div className="flex-1">
            <label htmlFor="preview-path" className="mb-2 block text-sm font-medium text-foreground">
              Path
            </label>
            <input
              id="preview-path"
              type="text"
              value={previewPath}
              onChange={(event) => setPreviewPath(event.target.value)}
              placeholder="/articles"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <InlineError message={previewError} />
          </div>
          <div className="mt-0 flex gap-2 sm:mt-8">
            <Button type="submit" disabled={previewMutation.isPending}>
              {previewMutation.isPending ? "Previewing..." : "Preview GET /mock"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={previewMutation.isPending}
              onClick={() => {
                void handleCopyMockUrl()
              }}
            >
              {copyStatus === "copied" ? "Copied" : "Copy Mock URL"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!lastPreviewPath || previewMutation.isPending}
              onClick={() => {
                if (!lastPreviewPath) {
                  return
                }
                setPreviewError(null)
                void runPreview(lastPreviewPath).catch(() => {
                  setPreviewError("Could not call runtime preview. Please retry.")
                })
              }}
            >
              Re-run
            </Button>
          </div>
        </form>
        {copyStatus === "failed" ? (
          <p className="mt-2 text-sm text-destructive">
            Copy failed.
          </p>
        ) : null}

        <div className="mt-5 rounded-xl border border-border bg-background p-4">
          {previewMutation.data ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-foreground">HTTP status:</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-1 text-xs font-semibold",
                    previewStatusClasses(previewMutation.data.status),
                  )}
                >
                  {previewMutation.data.status}
                </span>
                {previewRequestedAt ? (
                  <span className="text-muted-foreground">
                    Last request at {formatLocalTime(previewRequestedAt)}
                  </span>
                ) : null}
              </div>
              <pre className="overflow-x-auto rounded-md bg-secondary/60 p-3 text-xs text-foreground">
                {JSON.stringify(previewMutation.data.body, null, 2)}
              </pre>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No preview yet. Run a preview request to inspect runtime output.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-[28px] border border-border bg-card/90 p-8 shadow-sm">
        <p className="text-sm font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Recent Activity
        </p>
        <h4 className="mt-3 text-2xl font-semibold text-foreground">Latest operations</h4>
        <div className="mt-4 space-y-2">
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No operations yet. Use the forms above to start configuring this resource.
            </p>
          ) : (
            activity.map((item) => (
              <div key={item.id} className="rounded-xl border border-border bg-background p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{item.message}</span>
                  <span className="text-xs text-muted-foreground">{formatLocalTime(item.at)}</span>
                </div>
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">{item.kind}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
