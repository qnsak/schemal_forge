using System.Text.Json;

namespace SchemaForge.Application.Resources;

public sealed record SaveResponseCommand(
    string ResourceId,
    string RoutePath,
    string ResponseShape,
    SaveResponseFallbackCaseCommand FallbackCase,
    IReadOnlyCollection<SaveResponseQueryKeyDefinitionCommand> QueryKeyDefinitions,
    IReadOnlyCollection<SaveResponseCaseCommand> Cases,
    int? ExpectedVersion);

public sealed record SaveResponseFallbackCaseCommand(
    JsonElement ResponseTemplate);

public sealed record SaveResponseQueryKeyDefinitionCommand(
    string Key,
    bool Required);

public sealed record SaveResponseCaseCommand(
    int Priority,
    string QueryKey,
    string QueryValue,
    JsonElement ResponseTemplate,
    IReadOnlyCollection<SaveResponseCaseConditionCommand>? Conditions = null,
    string? Name = null);

public sealed record SaveResponseCaseConditionCommand(
    string QueryKey,
    string QueryValue);
