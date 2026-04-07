namespace SchemaForge.Application.Resources;

public sealed record AddTableRecordCommand(string ResourceId, IReadOnlyCollection<TableRecordRow> Rows);
