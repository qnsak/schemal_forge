using SchemaForge.Domain;

namespace SchemaForge.Application.Resources;

public interface IResourceDefinitionRepository
{
    Task<ManagedResource> AddAsync(ResourceDefinition resourceDefinition, CancellationToken cancellationToken);

    Task<IReadOnlyCollection<ManagedResource>> GetAllAsync(CancellationToken cancellationToken);

    Task<ManagedResource?> GetByIdAsync(string id, CancellationToken cancellationToken);

    Task<ManagedResource> UpdateAsync(ManagedResource resource, CancellationToken cancellationToken);
}
