using System.Text.Json;

namespace SchemaForge.Application.Resources;

public sealed record SaveResponseCommand(
    string ResourceId,
    string RoutePath,
    string ResponseShape,
    SaveResponseFallbackCaseCommand FallbackCase,
    IReadOnlyCollection<SaveResponseCaseCommand> Cases,
    int? ExpectedVersion);

public sealed record SaveResponseFallbackCaseCommand(
    JsonElement ResponseTemplate);

public sealed record SaveResponseCaseCommand(
    int Priority,
    string QueryKey,
    string QueryValue,
    JsonElement ResponseTemplate,
    IReadOnlyCollection<SaveResponseCaseConditionCommand>? Conditions = null);

public sealed record SaveResponseCaseConditionCommand(
    string QueryKey,
    string QueryValue);
