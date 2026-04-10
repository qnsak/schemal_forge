using System.Text.Json;

namespace SchemaForge.Application.Resources;

public sealed record ResourceDetailItem(
    string Id,
    string RoutePath,
    IReadOnlyCollection<ResourceDetailFieldItem> Fields,
    IReadOnlyCollection<IReadOnlyDictionary<string, object?>> Records,
    IReadOnlyCollection<ResourceDetailRuleItem> Rules);

public sealed record ResourceDetailFieldItem(
    string Name,
    string FieldType = "string",
    string? ParentName = null);

public sealed record ResourceDetailRuleItem(
    string HttpMethod,
    string RoutePath,
    string ResponseShape,
    JsonElement? ResponseTemplate,
    ResourceDetailRuleFallbackCaseItem? FallbackCase,
    IReadOnlyCollection<ResourceDetailRuleQueryKeyDefinitionItem> QueryKeyDefinitions,
    IReadOnlyCollection<ResourceDetailRulePathParamDefinitionItem> PathParamDefinitions,
    IReadOnlyCollection<ResourceDetailRuleCaseItem> Cases,
    int Version);

public sealed record ResourceDetailRuleFallbackCaseItem(
    JsonElement ResponseTemplate);

public sealed record ResourceDetailRuleQueryKeyDefinitionItem(
    string Key,
    bool Required);

public sealed record ResourceDetailRulePathParamDefinitionItem(
    string Name,
    string ValueType,
    string? Example = null);

public sealed record ResourceDetailRuleCaseItem(
    int Priority,
    string Name,
    string QueryKey,
    string QueryValue,
    JsonElement ResponseTemplate,
    IReadOnlyCollection<ResourceDetailRuleCaseConditionItem> Conditions,
    IReadOnlyCollection<ResourceDetailRuleCasePathConditionItem> PathConditions);

public sealed record ResourceDetailRuleCaseConditionItem(
    string QueryKey,
    string QueryValue);

public sealed record ResourceDetailRuleCasePathConditionItem(
    string PathParam,
    string PathValue);
