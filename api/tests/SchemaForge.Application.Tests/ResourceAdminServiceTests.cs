using SchemaForge.Application.Resources;
using SchemaForge.Domain;

namespace SchemaForge.Application.Tests;

public sealed class ResourceAdminServiceTests
{
    [Fact]
    public async Task should_create_resource_with_valid_route_path()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var result = await service.CreateAsync(new CreateResourceCommand("articles"), CancellationToken.None);

        Assert.Equal("/articles", result.RoutePath);
        Assert.Equal(0, result.FieldCount);
        Assert.Equal(0, result.RecordCount);
        Assert.Equal(0, result.RuleCount);

        var storedResources = await repository.GetAllAsync(CancellationToken.None);
        var storedResource = Assert.Single(storedResources);
        Assert.Equal(result.Id, storedResource.Id);
        Assert.Equal("/articles", storedResource.Definition.RoutePath);
    }

    [Fact]
    public async Task should_throw_when_route_path_is_empty()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateAsync(new CreateResourceCommand("   "), CancellationToken.None));
    }

    [Fact]
    public async Task should_list_created_resources()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);
        await service.CreateAsync(new CreateResourceCommand("/authors"), CancellationToken.None);

        var resources = await service.GetAllAsync(CancellationToken.None);

        Assert.Collection(
            resources.OrderBy(resource => resource.RoutePath),
            resource => Assert.Equal("/articles", resource.RoutePath),
            resource => Assert.Equal("/authors", resource.RoutePath));
    }

    [Fact]
    public async Task should_add_field_to_resource()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);

        var updated = await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "title"),
            CancellationToken.None);

        Assert.Equal(resource.Id, updated.Id);
        Assert.Equal("/articles", updated.RoutePath);
        Assert.Equal(1, updated.FieldCount);

        var storedResource = (await repository.GetAllAsync(CancellationToken.None)).Single();
        var field = Assert.Single(storedResource.Definition.Fields);
        Assert.Equal("title", field.Name);
    }

    [Fact]
    public async Task should_reject_duplicate_field_names()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);

        await service.AddFieldAsync(new AddFieldCommand(resource.Id, "title"), CancellationToken.None);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.AddFieldAsync(new AddFieldCommand(resource.Id, "title"), CancellationToken.None));
    }

    [Fact]
    public async Task should_create_record_when_payload_matches_schema()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);
        await service.AddFieldAsync(new AddFieldCommand(resource.Id, "title"), CancellationToken.None);

        var updated = await service.AddRecordAsync(
            new AddRecordCommand(
                resource.Id,
                new Dictionary<string, object?>
                {
                    ["title"] = "Hello SchemaForge",
                }),
            CancellationToken.None);

        Assert.Equal(resource.Id, updated.Id);
        Assert.Equal(1, updated.RecordCount);

        var storedResource = (await repository.GetAllAsync(CancellationToken.None)).Single();
        var record = Assert.Single(storedResource.Definition.Records);
        Assert.Equal("Hello SchemaForge", record.Values["title"]);
    }

    [Fact]
    public async Task should_reject_record_when_payload_has_unknown_fields()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);
        await service.AddFieldAsync(new AddFieldCommand(resource.Id, "title"), CancellationToken.None);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.AddRecordAsync(
                new AddRecordCommand(
                    resource.Id,
                    new Dictionary<string, object?>
                    {
                        ["unknownField"] = "Hello SchemaForge",
                    }),
                CancellationToken.None));
    }

    [Fact]
    public async Task should_create_nested_record_from_table_rows()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles"), CancellationToken.None);
        await service.AddFieldAsync(new AddFieldCommand(resource.Id, "user"), CancellationToken.None);

        var updated = await service.AddTableRecordAsync(
            new AddTableRecordCommand(
                resource.Id,
                new[]
                {
                    new TableRecordRow("name", "user", "Tom"),
                    new TableRecordRow("no", "user", "A-01"),
                }),
            CancellationToken.None);

        Assert.Equal(1, updated.RecordCount);

        var storedResource = (await repository.GetAllAsync(CancellationToken.None)).Single();
        var record = Assert.Single(storedResource.Definition.Records);
        var user = Assert.IsType<Dictionary<string, object?>>(record.Values["user"]);
        Assert.Equal("Tom", user["name"]);
        Assert.Equal("A-01", user["no"]);
    }

    [Fact]
    public async Task should_add_rule_to_resource()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);

        var updated = await service.AddRuleAsync(
            new AddRuleCommand(resource.Id, "GET", "/articles", ResponseShapes.Single),
            CancellationToken.None);

        Assert.Equal(resource.Id, updated.Id);
        Assert.Equal(1, updated.RuleCount);

        var storedResource = (await repository.GetAllAsync(CancellationToken.None)).Single();
        var rule = Assert.Single(storedResource.Definition.ResponseRules);
        Assert.Equal("GET", rule.HttpMethod);
        Assert.Equal("/articles", rule.RoutePath);
        Assert.Equal(ResponseShapes.Single, rule.ResponseShape);
    }

    [Fact]
    public async Task should_reject_duplicate_rules()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);

        await service.AddRuleAsync(
            new AddRuleCommand(resource.Id, "GET", "/articles", ResponseShapes.Single),
            CancellationToken.None);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.AddRuleAsync(
                new AddRuleCommand(resource.Id, "GET", "/articles", ResponseShapes.Single),
                CancellationToken.None));
    }

    private sealed class InMemoryResourceDefinitionRepository : IResourceDefinitionRepository
    {
        private readonly List<ManagedResource> _resources = [];

        public Task<ManagedResource> AddAsync(ResourceDefinition resourceDefinition, CancellationToken cancellationToken)
        {
            var resource = new ManagedResource(Guid.NewGuid().ToString("N"), resourceDefinition);
            _resources.Add(resource);

            return Task.FromResult(resource);
        }

        public Task<IReadOnlyCollection<ManagedResource>> GetAllAsync(CancellationToken cancellationToken)
        {
            return Task.FromResult<IReadOnlyCollection<ManagedResource>>(_resources.ToArray());
        }

        public Task<ManagedResource?> GetByIdAsync(string id, CancellationToken cancellationToken)
        {
            return Task.FromResult(_resources.FirstOrDefault(resource => resource.Id == id));
        }

        public Task<ManagedResource> UpdateAsync(ManagedResource resource, CancellationToken cancellationToken)
        {
            var index = _resources.FindIndex(existing => existing.Id == resource.Id);

            if (index >= 0)
            {
                _resources[index] = resource;
            }

            return Task.FromResult(resource);
        }
    }
}
