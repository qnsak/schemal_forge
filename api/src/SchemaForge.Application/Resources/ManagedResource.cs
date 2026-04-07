using SchemaForge.Domain;

namespace SchemaForge.Application.Resources;

public sealed record ManagedResource(string Id, ResourceDefinition Definition);
