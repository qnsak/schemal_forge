namespace SchemaForge.Application.Resources;

public sealed record ResourceListItem(
    string Id,
    string RoutePath,
    int FieldCount,
    int RecordCount,
    int RuleCount);
