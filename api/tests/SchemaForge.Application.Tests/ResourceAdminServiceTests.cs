using System.Text.Json;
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
        Assert.Equal(FieldTypes.String, field.FieldType);
        Assert.Null(field.ParentName);
    }

    [Fact]
    public async Task should_add_field_with_type_and_parent()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles"), CancellationToken.None);
        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "user", FieldTypes.Object),
            CancellationToken.None);

        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "name", FieldTypes.String, "user"),
            CancellationToken.None);

        var storedResource = (await repository.GetAllAsync(CancellationToken.None)).Single();
        Assert.Equal(2, storedResource.Definition.Fields.Count);

        var childField = storedResource.Definition.Fields
            .Single(field => string.Equals(field.Name, "name", StringComparison.OrdinalIgnoreCase));
        Assert.Equal(FieldTypes.String, childField.FieldType);
        Assert.Equal("user", childField.ParentName);
    }

    [Fact]
    public async Task should_reject_field_when_parent_is_not_object_type()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles"), CancellationToken.None);
        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "title", FieldTypes.String),
            CancellationToken.None);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.AddFieldAsync(
                new AddFieldCommand(resource.Id, "subtitle", FieldTypes.String, "title"),
                CancellationToken.None));
    }

    [Fact]
    public async Task should_remove_descendant_fields_when_updating_object_field_to_non_object()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles"), CancellationToken.None);
        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "user", FieldTypes.Object),
            CancellationToken.None);
        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "name", FieldTypes.String, "user"),
            CancellationToken.None);
        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "meta", FieldTypes.Object, "user"),
            CancellationToken.None);
        await service.AddFieldAsync(
            new AddFieldCommand(resource.Id, "locale", FieldTypes.String, "meta"),
            CancellationToken.None);

        await service.UpdateFieldsAsync(
            new UpdateFieldsCommand(
                resource.Id,
                new[]
                {
                    new UpdateFieldItem("user", FieldTypes.String, null),
                    new UpdateFieldItem("name", FieldTypes.String, "user"),
                    new UpdateFieldItem("meta", FieldTypes.Object, "user"),
                    new UpdateFieldItem("locale", FieldTypes.String, "meta"),
                }),
            CancellationToken.None);

        var storedResource = (await repository.GetAllAsync(CancellationToken.None)).Single();
        var field = Assert.Single(storedResource.Definition.Fields);
        Assert.Equal("user", field.Name);
        Assert.Equal(FieldTypes.String, field.FieldType);
        Assert.Null(field.ParentName);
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

    [Fact]
    public async Task should_return_resource_detail_with_fields_records_and_rules()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles"), CancellationToken.None);
        await service.AddFieldAsync(new AddFieldCommand(resource.Id, "user"), CancellationToken.None);
        await service.AddTableRecordAsync(
            new AddTableRecordCommand(
                resource.Id,
                new[]
                {
                    new TableRecordRow("name", "user", "Tom"),
                    new TableRecordRow("no", "user", "A-01"),
                }),
            CancellationToken.None);
        await service.AddRuleAsync(
            new AddRuleCommand(resource.Id, "GET", "/profiles", ResponseShapes.Single),
            CancellationToken.None);

        var detail = await service.GetByIdAsync(resource.Id, CancellationToken.None);

        Assert.NotNull(detail);
        Assert.Equal(resource.Id, detail.Id);
        Assert.Equal("/profiles", detail.RoutePath);

        var field = Assert.Single(detail.Fields);
        Assert.Equal("user", field.Name);
        Assert.Equal(FieldTypes.String, field.FieldType);
        Assert.Null(field.ParentName);

        var record = Assert.Single(detail.Records);
        var user = Assert.IsType<Dictionary<string, object?>>(record["user"]);
        Assert.Equal("Tom", user["name"]);
        Assert.Equal("A-01", user["no"]);

        var rule = Assert.Single(detail.Rules);
        Assert.Equal("GET", rule.HttpMethod);
        Assert.Equal("/profiles", rule.RoutePath);
        Assert.Equal(ResponseShapes.Single, rule.ResponseShape);
        Assert.Equal(1, rule.Version);
    }

    [Fact]
    public async Task should_return_null_when_getting_missing_resource_detail()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var detail = await service.GetByIdAsync("missing-resource", CancellationToken.None);

        Assert.Null(detail);
    }

    [Fact]
    public async Task should_save_and_replace_response_template_for_same_route()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);

        await service.SaveResponseAsync(
            new SaveResponseCommand(
                resource.Id,
                "/articles",
                ResponseShapes.Single,
                new SaveResponseFallbackCaseCommand(
                    JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Tom\"}")),
                Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                Array.Empty<SaveResponseCaseCommand>(),
                null),
            CancellationToken.None);

        var updated = await service.SaveResponseAsync(
            new SaveResponseCommand(
                resource.Id,
                "/articles",
                ResponseShapes.List,
                new SaveResponseFallbackCaseCommand(
                    JsonSerializer.Deserialize<JsonElement>("[{\"name\":\"Tom\"}]")),
                Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                Array.Empty<SaveResponseCaseCommand>(),
                1),
            CancellationToken.None);

        Assert.Equal(1, updated.RuleCount);

        var detail = await service.GetByIdAsync(resource.Id, CancellationToken.None);
        Assert.NotNull(detail);
        var rule = Assert.Single(detail.Rules);
        Assert.Equal(ResponseShapes.List, rule.ResponseShape);
        Assert.True(rule.ResponseTemplate.HasValue);
        Assert.Equal(JsonValueKind.Array, rule.ResponseTemplate.Value.ValueKind);
        Assert.Equal(2, rule.Version);
    }

    [Fact]
    public async Task should_save_response_cases_ordered_by_priority()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles"), CancellationToken.None);

        await service.SaveResponseAsync(
            new SaveResponseCommand(
                resource.Id,
                "/profiles",
                ResponseShapes.Single,
                new SaveResponseFallbackCaseCommand(
                    JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}")),
                new[]
                {
                    new SaveResponseQueryKeyDefinitionCommand("status", false),
                },
                new[]
                {
                    new SaveResponseCaseCommand(
                        10,
                        "status",
                        "active",
                        JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Active\"}"),
                        Name: "Active Case"),
                    new SaveResponseCaseCommand(
                        5,
                        "status",
                        "draft",
                        JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Draft\"}"),
                        Name: "Draft Case"),
                },
                null),
            CancellationToken.None);

        var detail = await service.GetByIdAsync(resource.Id, CancellationToken.None);
        Assert.NotNull(detail);
        var rule = Assert.Single(detail.Rules);
        Assert.Equal(2, rule.Cases.Count);
        Assert.Equal(5, rule.Cases.First().Priority);
        Assert.Equal("Draft Case", rule.Cases.First().Name);
        Assert.Equal(1, rule.Version);
    }

    [Fact]
    public async Task should_save_response_case_without_query_conditions()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/profiles/{id}"), CancellationToken.None);

        await service.SaveResponseAsync(
            new SaveResponseCommand(
                resource.Id,
                "/profiles/{id}",
                ResponseShapes.Single,
                new SaveResponseFallbackCaseCommand(
                    JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}")),
                Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                new[]
                {
                    new SaveResponseCaseCommand(
                        1,
                        string.Empty,
                        string.Empty,
                        JsonSerializer.Deserialize<JsonElement>("{\"name\":\"ByPath\"}"),
                        Array.Empty<SaveResponseCaseConditionCommand>(),
                        "By Path",
                        new[]
                        {
                            new SaveResponseCasePathConditionCommand("id", "1"),
                        }),
                },
                null),
            CancellationToken.None);

        var detail = await service.GetByIdAsync(resource.Id, CancellationToken.None);
        Assert.NotNull(detail);
        var rule = Assert.Single(detail.Rules);
        var responseCase = Assert.Single(rule.Cases);
        Assert.Empty(responseCase.Conditions);
        var pathCondition = Assert.Single(responseCase.PathConditions);
        Assert.Equal("id", pathCondition.PathParam);
        Assert.Equal("1", pathCondition.PathValue);
    }

    [Fact]
    public async Task should_reject_save_response_when_expected_version_conflicts()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/articles"), CancellationToken.None);

        await service.SaveResponseAsync(
            new SaveResponseCommand(
                resource.Id,
                "/articles",
                ResponseShapes.Single,
                new SaveResponseFallbackCaseCommand(
                    JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Tom\"}")),
                Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                Array.Empty<SaveResponseCaseCommand>(),
                null),
            CancellationToken.None);

        await Assert.ThrowsAsync<ResponseConflictException>(() =>
            service.SaveResponseAsync(
                new SaveResponseCommand(
                    resource.Id,
                    "/articles",
                    ResponseShapes.Single,
                    new SaveResponseFallbackCaseCommand(
                        JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Jerry\"}")),
                    Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                    Array.Empty<SaveResponseCaseCommand>(),
                    5),
                CancellationToken.None));
    }

    [Fact]
    public async Task should_reject_save_response_when_equivalent_template_rule_exists()
    {
        var repository = new InMemoryResourceDefinitionRepository();
        var service = new ResourceAdminService(repository);

        var resource = await service.CreateAsync(new CreateResourceCommand("/users/{id}"), CancellationToken.None);

        await service.SaveResponseAsync(
            new SaveResponseCommand(
                resource.Id,
                "/users/{id}",
                ResponseShapes.Single,
                new SaveResponseFallbackCaseCommand(
                    JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}")),
                Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                Array.Empty<SaveResponseCaseCommand>(),
                null),
            CancellationToken.None);

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.SaveResponseAsync(
                new SaveResponseCommand(
                    resource.Id,
                    "/users/{name}",
                    ResponseShapes.Single,
                    new SaveResponseFallbackCaseCommand(
                        JsonSerializer.Deserialize<JsonElement>("{\"name\":\"B\"}")),
                    Array.Empty<SaveResponseQueryKeyDefinitionCommand>(),
                    Array.Empty<SaveResponseCaseCommand>(),
                    0),
                CancellationToken.None));

        Assert.Contains("conflicts with an existing route template", exception.Message);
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
