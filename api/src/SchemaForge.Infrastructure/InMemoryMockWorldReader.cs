using SchemaForge.Application.Resources;
using SchemaForge.Application.Runtime;
using SchemaForge.Domain;

namespace SchemaForge.Infrastructure;

public sealed class InMemoryMockWorldReader : IMockWorldReader
{
    private static readonly ResourceDefinition ArticleResource = new(
        "/article",
        new[]
        {
            new FieldDefinition("id"),
            new FieldDefinition("name"),
            new FieldDefinition("context"),
            new FieldDefinition("date"),
        },
        new[]
        {
            new RecordEntry(new Dictionary<string, object?>
            {
                ["id"] = 1,
                ["name"] = "Hello SchemaForge",
                ["context"] = "First seeded article record",
                ["date"] = "2026-03-31",
            }),
        },
        new[]
        {
            new ResponseRule("GET", "/article", ResponseShapes.Single),
        });

    private readonly IResourceDefinitionRepository _resourceDefinitionRepository;

    public InMemoryMockWorldReader(IResourceDefinitionRepository resourceDefinitionRepository)
    {
        _resourceDefinitionRepository = resourceDefinitionRepository;
    }

    public async Task<IReadOnlyCollection<ResourceDefinition>> GetResourcesAsync(CancellationToken cancellationToken)
    {
        var resources = await _resourceDefinitionRepository.GetAllAsync(cancellationToken);

        var runtimeResources = resources
            .Select(resource => resource.Definition)
            .ToList();

        runtimeResources.Add(ArticleResource);
        return runtimeResources;
    }
}
