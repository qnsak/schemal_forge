using SchemaForge.Domain;

namespace SchemaForge.Application.Resources;

public sealed class ResourceAdminService
{
    private readonly IResourceDefinitionRepository _repository;

    public ResourceAdminService(IResourceDefinitionRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResourceListItem> CreateAsync(CreateResourceCommand command, CancellationToken cancellationToken)
    {
        var resourceDefinition = new ResourceDefinition(
            command.RoutePath,
            Array.Empty<FieldDefinition>(),
            Array.Empty<RecordEntry>(),
            Array.Empty<ResponseRule>());

        var resource = await _repository.AddAsync(resourceDefinition, cancellationToken);

        return Map(resource);
    }

    public async Task<IReadOnlyCollection<ResourceListItem>> GetAllAsync(CancellationToken cancellationToken)
    {
        var resources = await _repository.GetAllAsync(cancellationToken);
        return resources.Select(Map).ToArray();
    }

    public async Task<ResourceListItem> AddFieldAsync(AddFieldCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.AddField(new FieldDefinition(command.Name));
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    public async Task<ResourceListItem> AddRecordAsync(AddRecordCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.AddRecord(new RecordEntry(command.Values));
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    public async Task<ResourceListItem> AddTableRecordAsync(
        AddTableRecordCommand command,
        CancellationToken cancellationToken)
    {
        var values = TableRecordComposer.Compose(command.Rows);

        return await AddRecordAsync(
            new AddRecordCommand(command.ResourceId, values),
            cancellationToken);
    }

    public async Task<ResourceListItem> AddRuleAsync(AddRuleCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.AddRule(
            new ResponseRule(command.HttpMethod, command.RoutePath, command.ResponseShape));
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    private static ResourceListItem Map(ManagedResource resource)
    {
        return new ResourceListItem(
            resource.Id,
            resource.Definition.RoutePath,
            resource.Definition.Fields.Count,
            resource.Definition.Records.Count,
            resource.Definition.ResponseRules.Count);
    }
}
