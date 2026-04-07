using SchemaForge.Application.Resources;
using SchemaForge.Domain;

namespace SchemaForge.Infrastructure;

public sealed class InMemoryResourceDefinitionRepository : IResourceDefinitionRepository
{
    private readonly List<ManagedResource> _resources = [];
    private readonly object _lock = new();

    public Task<ManagedResource> AddAsync(ResourceDefinition resourceDefinition, CancellationToken cancellationToken)
    {
        var managedResource = new ManagedResource(Guid.NewGuid().ToString("N"), resourceDefinition);

        lock (_lock)
        {
            _resources.Add(managedResource);
        }

        return Task.FromResult(managedResource);
    }

    public Task<IReadOnlyCollection<ManagedResource>> GetAllAsync(CancellationToken cancellationToken)
    {
        lock (_lock)
        {
            return Task.FromResult<IReadOnlyCollection<ManagedResource>>(_resources.ToArray());
        }
    }

    public Task<ManagedResource?> GetByIdAsync(string id, CancellationToken cancellationToken)
    {
        lock (_lock)
        {
            return Task.FromResult(_resources.FirstOrDefault(resource => resource.Id == id));
        }
    }

    public Task<ManagedResource> UpdateAsync(ManagedResource resource, CancellationToken cancellationToken)
    {
        lock (_lock)
        {
            var index = _resources.FindIndex(existing => existing.Id == resource.Id);

            if (index < 0)
            {
                throw new KeyNotFoundException($"Resource '{resource.Id}' was not found.");
            }

            _resources[index] = resource;
            return Task.FromResult(resource);
        }
    }
}
