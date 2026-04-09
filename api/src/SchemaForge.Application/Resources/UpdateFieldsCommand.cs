using SchemaForge.Domain;

namespace SchemaForge.Application.Resources;

public sealed record UpdateFieldsCommand(
    string ResourceId,
    IReadOnlyCollection<UpdateFieldItem> Fields);

public sealed record UpdateFieldItem(
    string Name,
    string FieldType = FieldTypes.String,
    string? ParentName = null);
