using SchemaForge.Application.Runtime;
using SchemaForge.Domain;

namespace SchemaForge.Application.Tests;

public sealed class MockRuntimeServiceTests
{
    [Fact]
    public async Task should_return_first_record_when_response_shape_is_single()
    {
        var resource = new ResourceDefinition(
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
                    ["name"] = "First article",
                    ["context"] = "Seeded article content",
                    ["date"] = "2026-03-31",
                }),
            },
            new[]
            {
                new ResponseRule("GET", "/article", ResponseShapes.Single),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery("GET", "/article", null),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        var body = Assert.IsAssignableFrom<IReadOnlyDictionary<string, object?>>(result.Body);
        Assert.Equal(1, body["id"]);
        Assert.Equal("First article", body["name"]);
    }

    [Fact]
    public async Task should_return_not_found_when_resource_does_not_exist()
    {
        var service = new MockRuntimeService(new StubMockWorldReader(null));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery("GET", "/missing", null),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.NotFound, result.Status);
        Assert.Null(result.Body);
    }

    [Fact]
    public async Task should_return_response_template_when_rule_contains_template()
    {
        var template = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("[{\"name\":\"Tom\",\"no\":0}]");
        var resource = new ResourceDefinition(
            "/profiles",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule("GET", "/profiles", ResponseShapes.List, template),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery("GET", "/profiles", null),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        var body = Assert.IsType<System.Text.Json.JsonElement>(result.Body);
        Assert.Equal(System.Text.Json.JsonValueKind.Array, body.ValueKind);
        Assert.Single(body.EnumerateArray());
    }

    [Fact]
    public async Task should_return_conditional_template_when_query_matches()
    {
        var defaultTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Default\"}");
        var caseTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Active\"}");
        var resource = new ResourceDefinition(
            "/profiles",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule(
                    "GET",
                    "/profiles",
                    ResponseShapes.Single,
                    defaultTemplate,
                    new[]
                    {
                        new ResponseCase(1, "status", "active", caseTemplate, ResponseShapes.Single),
                    }),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery(
                "GET",
                "/profiles",
                new Dictionary<string, IReadOnlyCollection<string>> { ["status"] = new[] { "active" } }),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        var body = Assert.IsType<System.Text.Json.JsonElement>(result.Body);
        Assert.Equal("Active", body.GetProperty("name").GetString());
    }

    [Fact]
    public async Task should_match_conditional_template_when_query_contains_multiple_values()
    {
        var defaultTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Default\"}");
        var caseTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Active\"}");
        var resource = new ResourceDefinition(
            "/profiles",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule(
                    "GET",
                    "/profiles",
                    ResponseShapes.Single,
                    defaultTemplate,
                    new[]
                    {
                        new ResponseCase(1, "status", "active", caseTemplate, ResponseShapes.Single),
                    }),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery(
                "GET",
                "/profiles",
                new Dictionary<string, IReadOnlyCollection<string>>
                {
                    ["status"] = new[] { "draft", "active" },
                }),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        var body = Assert.IsType<System.Text.Json.JsonElement>(result.Body);
        Assert.Equal("Active", body.GetProperty("name").GetString());
    }

    [Fact]
    public async Task should_match_conditional_template_only_when_all_conditions_match()
    {
        var defaultTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Default\"}");
        var caseTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Matched\"}");
        var resource = new ResourceDefinition(
            "/profiles",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule(
                    "GET",
                    "/profiles",
                    ResponseShapes.Single,
                    defaultTemplate,
                    new[]
                    {
                        new ResponseCase(
                            1,
                            new[]
                            {
                                new ResponseCaseCondition("status", "active"),
                                new ResponseCaseCondition("role", "admin"),
                            },
                            caseTemplate,
                            ResponseShapes.Single),
                    }),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var matched = await service.GetResponseAsync(
            new GetMockResponseQuery(
                "GET",
                "/profiles",
                new Dictionary<string, IReadOnlyCollection<string>>
                {
                    ["status"] = new[] { "active" },
                    ["role"] = new[] { "admin" },
                }),
            CancellationToken.None);
        var matchedBody = Assert.IsType<System.Text.Json.JsonElement>(matched.Body);
        Assert.Equal("Matched", matchedBody.GetProperty("name").GetString());

        var fallback = await service.GetResponseAsync(
            new GetMockResponseQuery(
                "GET",
                "/profiles",
                new Dictionary<string, IReadOnlyCollection<string>>
                {
                    ["status"] = new[] { "active" },
                }),
            CancellationToken.None);
        var fallbackBody = Assert.IsType<System.Text.Json.JsonElement>(fallback.Body);
        Assert.Equal("Default", fallbackBody.GetProperty("name").GetString());
    }

    [Fact]
    public async Task should_match_route_template_with_path_parameter()
    {
        var template = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Template Matched\"}");
        var resource = new ResourceDefinition(
            "/users/{id}",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule("GET", "/users/{id}", ResponseShapes.Single, template),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery("GET", "/users/1", null),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        var body = Assert.IsType<System.Text.Json.JsonElement>(result.Body);
        Assert.Equal("Template Matched", body.GetProperty("name").GetString());
    }

    [Fact]
    public async Task should_prefer_static_route_over_template_route()
    {
        var staticTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Static\"}");
        var paramTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Param\"}");
        var staticResource = new ResourceDefinition(
            "/users/me",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule("GET", "/users/me", ResponseShapes.Single, staticTemplate),
            });
        var paramResource = new ResourceDefinition(
            "/users/{id}",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule("GET", "/users/{id}", ResponseShapes.Single, paramTemplate),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(staticResource, paramResource));

        var result = await service.GetResponseAsync(
            new GetMockResponseQuery("GET", "/users/me", null),
            CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        var body = Assert.IsType<System.Text.Json.JsonElement>(result.Body);
        Assert.Equal("Static", body.GetProperty("name").GetString());
    }

    [Fact]
    public async Task should_match_conditional_template_when_path_condition_matches()
    {
        var defaultTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"Default\"}");
        var caseTemplate = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>("{\"name\":\"One\"}");
        var resource = new ResourceDefinition(
            "/users/{id}",
            new[] { new FieldDefinition("name") },
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule(
                    "GET",
                    "/users/{id}",
                    ResponseShapes.Single,
                    defaultTemplate,
                    new[]
                    {
                        new ResponseCase(
                            1,
                            "By Id",
                            new[] { new ResponseCaseCondition("status", "active") },
                            new[] { new ResponseCasePathCondition("id", "1") },
                            caseTemplate,
                            ResponseShapes.Single),
                    }),
            });

        var service = new MockRuntimeService(new StubMockWorldReader(resource));

        var matched = await service.GetResponseAsync(
            new GetMockResponseQuery(
                "GET",
                "/users/1",
                new Dictionary<string, IReadOnlyCollection<string>> { ["status"] = new[] { "active" } }),
            CancellationToken.None);
        var matchedBody = Assert.IsType<System.Text.Json.JsonElement>(matched.Body);
        Assert.Equal("One", matchedBody.GetProperty("name").GetString());

        var fallback = await service.GetResponseAsync(
            new GetMockResponseQuery(
                "GET",
                "/users/2",
                new Dictionary<string, IReadOnlyCollection<string>> { ["status"] = new[] { "active" } }),
            CancellationToken.None);
        var fallbackBody = Assert.IsType<System.Text.Json.JsonElement>(fallback.Body);
        Assert.Equal("Default", fallbackBody.GetProperty("name").GetString());
    }

    private sealed class StubMockWorldReader : IMockWorldReader
    {
        private readonly IReadOnlyCollection<ResourceDefinition> _resources;

        public StubMockWorldReader(params ResourceDefinition?[] resources)
        {
            _resources = (resources ?? Array.Empty<ResourceDefinition?>())
                .Where(resource => resource is not null)
                .Select(resource => resource!)
                .ToArray();
        }

        public Task<IReadOnlyCollection<ResourceDefinition>> GetResourcesAsync(CancellationToken cancellationToken)
        {
            return Task.FromResult(_resources);
        }
    }
}
