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

        var result = await service.GetResponseAsync(new GetMockResponseQuery("GET", "/article"), CancellationToken.None);

        Assert.Equal(MockResponseStatus.Ok, result.Status);
        Assert.Equal(1, result.Body?["id"]);
        Assert.Equal("First article", result.Body?["name"]);
    }

    [Fact]
    public async Task should_return_not_found_when_resource_does_not_exist()
    {
        var service = new MockRuntimeService(new StubMockWorldReader(null));

        var result = await service.GetResponseAsync(new GetMockResponseQuery("GET", "/missing"), CancellationToken.None);

        Assert.Equal(MockResponseStatus.NotFound, result.Status);
        Assert.Null(result.Body);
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
