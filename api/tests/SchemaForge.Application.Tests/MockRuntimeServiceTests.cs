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

    private sealed class StubMockWorldReader : IMockWorldReader
    {
        private readonly ResourceDefinition? _resource;

        public StubMockWorldReader(ResourceDefinition? resource)
        {
            _resource = resource;
        }

        public Task<ResourceDefinition?> GetResourceByRoutePathAsync(string routePath, CancellationToken cancellationToken)
        {
            var resource = _resource is not null && _resource.RoutePath == routePath
                ? _resource
                : null;

            return Task.FromResult(resource);
        }
    }
}
