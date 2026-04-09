using SchemaForge.Domain;

namespace SchemaForge.Application.Resources;

public sealed record AddFieldCommand(
    string ResourceId,
    string Name,
    string FieldType = FieldTypes.String,
    string? ParentName = null);
