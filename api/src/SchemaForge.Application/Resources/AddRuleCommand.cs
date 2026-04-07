namespace SchemaForge.Application.Resources;

public sealed record AddRuleCommand(
    string ResourceId,
    string HttpMethod,
    string RoutePath,
    string ResponseShape);
