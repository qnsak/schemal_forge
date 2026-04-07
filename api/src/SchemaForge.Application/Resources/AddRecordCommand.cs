namespace SchemaForge.Application.Resources;

public sealed record AddRecordCommand(string ResourceId, IReadOnlyDictionary<string, object?> Values);
