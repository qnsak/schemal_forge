using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SchemaForge.IntegrationTests;

public sealed class MockRuntimeEndpointTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public MockRuntimeEndpointTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task get_mock_article_should_return_200_and_expected_json()
    {
        var response = await _client.GetAsync("/mock/article");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var root = document.RootElement;

        Assert.Equal(1, root.GetProperty("id").GetInt32());
        Assert.Equal("Hello SchemaForge", root.GetProperty("name").GetString());
        Assert.Equal("First seeded article record", root.GetProperty("context").GetString());
        Assert.Equal("2026-03-31", root.GetProperty("date").GetString());
    }

    [Fact]
    public async Task get_mock_article_should_continue_to_work_after_admin_resource_creation()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles",
        });

        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

        var response = await _client.GetAsync("/mock/article");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var root = document.RootElement;

        Assert.Equal(1, root.GetProperty("id").GetInt32());
        Assert.Equal("Hello SchemaForge", root.GetProperty("name").GetString());
        Assert.Equal("First seeded article record", root.GetProperty("context").GetString());
        Assert.Equal("2026-03-31", root.GetProperty("date").GetString());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_return_created_record_after_rule_is_added()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles-dynamic",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "title",
        });

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records", new
        {
            values = new
            {
                title = "Dynamic Article",
            },
        });

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/rules", new
        {
            httpMethod = "GET",
            routePath = "/articles-dynamic",
            responseShape = "single",
        });

        var response = await _client.GetAsync("/mock/articles-dynamic");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal("Dynamic Article", document.RootElement.GetProperty("title").GetString());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_return_nested_record_from_table_rows()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/profiles-dynamic",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "user",
        });

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records/table", new
        {
            rows = new[]
            {
                new
                {
                    name = "name",
                    parentName = "user",
                    defaultValue = "Tom",
                },
                new
                {
                    name = "no",
                    parentName = "user",
                    defaultValue = "A-01",
                },
            },
        });

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/rules", new
        {
            httpMethod = "GET",
            routePath = "/profiles-dynamic",
            responseShape = "single",
        });

        var response = await _client.GetAsync("/mock/profiles-dynamic");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var user = document.RootElement.GetProperty("user");
        Assert.Equal("Tom", user.GetProperty("name").GetString());
        Assert.Equal("A-01", user.GetProperty("no").GetString());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_return_saved_response_template()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/template-profiles",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var saveResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/template-profiles",
            responseShape = "list",
            fallbackCase = new
            {
                responseTemplate = new[]
                {
                    new
                    {
                        name = "Tom",
                        no = 0,
                    },
                },
            },
        });
        Assert.Equal(HttpStatusCode.OK, saveResponse.StatusCode);

        var response = await _client.GetAsync("/mock/template-profiles");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal(JsonValueKind.Array, document.RootElement.ValueKind);
        Assert.Equal("Tom", document.RootElement[0].GetProperty("name").GetString());
        Assert.Equal(0, document.RootElement[0].GetProperty("no").GetInt32());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_return_conditional_template_for_query_match()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/template-conditional",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var saveResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/template-conditional",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Default",
                },
            },
            cases = new[]
            {
                new
                {
                    priority = 1,
                    queryKey = "status",
                    queryValue = "active",
                    responseTemplate = new
                    {
                        name = "Active",
                    },
                },
            },
        });
        Assert.Equal(HttpStatusCode.OK, saveResponse.StatusCode);

        var matchedResponse = await _client.GetAsync("/mock/template-conditional?status=active");
        Assert.Equal(HttpStatusCode.OK, matchedResponse.StatusCode);
        await using var matchedStream = await matchedResponse.Content.ReadAsStreamAsync();
        using var matchedDocument = await JsonDocument.ParseAsync(matchedStream);
        Assert.Equal("Active", matchedDocument.RootElement.GetProperty("name").GetString());

        var fallbackResponse = await _client.GetAsync("/mock/template-conditional?status=draft");
        Assert.Equal(HttpStatusCode.OK, fallbackResponse.StatusCode);
        await using var fallbackStream = await fallbackResponse.Content.ReadAsStreamAsync();
        using var fallbackDocument = await JsonDocument.ParseAsync(fallbackStream);
        Assert.Equal("Default", fallbackDocument.RootElement.GetProperty("name").GetString());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_use_lower_priority_case_when_multiple_cases_match()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/template-priority",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var saveResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/template-priority",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Default",
                },
            },
            cases = new[]
            {
                new
                {
                    priority = 5,
                    queryKey = "status",
                    queryValue = "active",
                    responseTemplate = new
                    {
                        name = "Low Priority",
                    },
                },
                new
                {
                    priority = 1,
                    queryKey = "status",
                    queryValue = "active",
                    responseTemplate = new
                    {
                        name = "High Priority",
                    },
                },
            },
        });
        Assert.Equal(HttpStatusCode.OK, saveResponse.StatusCode);

        var matchedResponse = await _client.GetAsync("/mock/template-priority?status=active");
        Assert.Equal(HttpStatusCode.OK, matchedResponse.StatusCode);
        await using var matchedStream = await matchedResponse.Content.ReadAsStreamAsync();
        using var matchedDocument = await JsonDocument.ParseAsync(matchedStream);
        Assert.Equal("High Priority", matchedDocument.RootElement.GetProperty("name").GetString());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_match_when_query_has_multiple_values_for_same_key()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/template-multi-value",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var saveResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/template-multi-value",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Default",
                },
            },
            cases = new[]
            {
                new
                {
                    priority = 1,
                    queryKey = "status",
                    queryValue = "active",
                    responseTemplate = new
                    {
                        name = "Active",
                    },
                },
            },
        });
        Assert.Equal(HttpStatusCode.OK, saveResponse.StatusCode);

        var matchedResponse = await _client.GetAsync("/mock/template-multi-value?status=draft&status=active");
        Assert.Equal(HttpStatusCode.OK, matchedResponse.StatusCode);
        await using var matchedStream = await matchedResponse.Content.ReadAsStreamAsync();
        using var matchedDocument = await JsonDocument.ParseAsync(matchedStream);
        Assert.Equal("Active", matchedDocument.RootElement.GetProperty("name").GetString());
    }

    [Fact]
    public async Task get_mock_dynamic_resource_should_match_case_only_when_all_conditions_match()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/template-and-conditions",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var saveResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/template-and-conditions",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Default",
                },
            },
            cases = new[]
            {
                new
                {
                    priority = 1,
                    queryKey = "status",
                    queryValue = "active",
                    conditions = new[]
                    {
                        new
                        {
                            queryKey = "status",
                            queryValue = "active",
                        },
                        new
                        {
                            queryKey = "role",
                            queryValue = "admin",
                        },
                    },
                    responseTemplate = new
                    {
                        name = "Matched",
                    },
                },
            },
        });
        Assert.Equal(HttpStatusCode.OK, saveResponse.StatusCode);

        var matchedResponse = await _client.GetAsync("/mock/template-and-conditions?status=active&role=admin");
        Assert.Equal(HttpStatusCode.OK, matchedResponse.StatusCode);
        await using var matchedStream = await matchedResponse.Content.ReadAsStreamAsync();
        using var matchedDocument = await JsonDocument.ParseAsync(matchedStream);
        Assert.Equal("Matched", matchedDocument.RootElement.GetProperty("name").GetString());

        var fallbackResponse = await _client.GetAsync("/mock/template-and-conditions?status=active");
        Assert.Equal(HttpStatusCode.OK, fallbackResponse.StatusCode);
        await using var fallbackStream = await fallbackResponse.Content.ReadAsStreamAsync();
        using var fallbackDocument = await JsonDocument.ParseAsync(fallbackStream);
        Assert.Equal("Default", fallbackDocument.RootElement.GetProperty("name").GetString());
    }
}
