using System.Text.Json;

namespace SchemaForge.Application.Resources;

public sealed record SaveResponseCommand(
    string ResourceId,
    string RoutePath,
    string ResponseShape,
    JsonElement ResponseTemplate,
    IReadOnlyCollection<SaveResponseCaseCommand> Cases);

public sealed record SaveResponseCaseCommand(
    int Priority,
    string QueryKey,
    string QueryValue,
    JsonElement ResponseTemplate);
