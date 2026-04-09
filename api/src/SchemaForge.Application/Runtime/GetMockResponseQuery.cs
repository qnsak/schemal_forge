namespace SchemaForge.Application.Runtime;

public sealed record GetMockResponseQuery(
    string HttpMethod,
    string Path,
    IReadOnlyDictionary<string, string>? Query);
