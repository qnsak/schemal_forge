using SchemaForge.Domain;

namespace SchemaForge.Application.Runtime;

public interface IMockWorldReader
{
    Task<IReadOnlyCollection<ResourceDefinition>> GetResourcesAsync(CancellationToken cancellationToken);
}
