using SchemaForge.Domain;

namespace SchemaForge.Application.Runtime;

public interface IMockWorldReader
{
    Task<ResourceDefinition?> GetResourceByRoutePathAsync(string routePath, CancellationToken cancellationToken);
}
