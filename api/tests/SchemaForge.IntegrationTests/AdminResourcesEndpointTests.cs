using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SchemaForge.IntegrationTests;

public sealed class AdminResourcesEndpointTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public AdminResourcesEndpointTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task post_resources_should_create_resource()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles",
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var root = document.RootElement;

        Assert.False(string.IsNullOrWhiteSpace(root.GetProperty("id").GetString()));
        Assert.Equal("/articles", root.GetProperty("routePath").GetString());
        Assert.Equal(0, root.GetProperty("fieldCount").GetInt32());
        Assert.Equal(0, root.GetProperty("recordCount").GetInt32());
        Assert.Equal(0, root.GetProperty("ruleCount").GetInt32());
    }

    [Fact]
    public async Task post_resources_should_normalize_route_path()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "articles",
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal("/articles", document.RootElement.GetProperty("routePath").GetString());
    }

    [Fact]
    public async Task post_resources_should_return_created_location()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles",
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotNull(response.Headers.Location);
        Assert.Contains("/admin/api/resources/", response.Headers.Location!.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task post_resources_should_reject_empty_route_path()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "   ",
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task get_resources_should_return_created_resource()
    {
        await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles",
        });

        var response = await _client.GetAsync("/admin/api/resources");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var resource = document.RootElement
            .EnumerateArray()
            .FirstOrDefault(resource => resource.GetProperty("routePath").GetString() == "/articles");

        Assert.Equal(JsonValueKind.Object, resource.ValueKind);
        Assert.False(string.IsNullOrWhiteSpace(resource.GetProperty("id").GetString()));
        Assert.Equal("/articles", resource.GetProperty("routePath").GetString());
    }

    [Fact]
    public async Task get_resource_by_id_should_return_fields_records_and_rules()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles", "user");

        var tableRecordResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records/table", new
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
        Assert.Equal(HttpStatusCode.OK, tableRecordResponse.StatusCode);

        var ruleResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/rules", new
        {
            httpMethod = "GET",
            routePath = "/profiles",
            responseShape = "single",
        });
        Assert.Equal(HttpStatusCode.OK, ruleResponse.StatusCode);

        var response = await _client.GetAsync($"/admin/api/resources/{resourceId}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var root = document.RootElement;
        Assert.Equal(resourceId, root.GetProperty("id").GetString());
        Assert.Equal("/profiles", root.GetProperty("routePath").GetString());

        var fields = root.GetProperty("fields");
        Assert.Equal(1, fields.GetArrayLength());
        Assert.Equal("user", fields[0].GetProperty("name").GetString());
        Assert.Equal("string", fields[0].GetProperty("fieldType").GetString());
        Assert.Equal(JsonValueKind.Null, fields[0].GetProperty("parentName").ValueKind);

        var records = root.GetProperty("records");
        Assert.Equal(1, records.GetArrayLength());
        var user = records[0].GetProperty("user");
        Assert.Equal("Tom", user.GetProperty("name").GetString());
        Assert.Equal("A-01", user.GetProperty("no").GetString());

        var rules = root.GetProperty("rules");
        Assert.Equal(1, rules.GetArrayLength());
        Assert.Equal("GET", rules[0].GetProperty("httpMethod").GetString());
        Assert.Equal("/profiles", rules[0].GetProperty("routePath").GetString());
        Assert.Equal("single", rules[0].GetProperty("responseShape").GetString());
    }

    [Fact]
    public async Task get_resource_by_id_should_return_404_when_resource_does_not_exist()
    {
        var response = await _client.GetAsync("/admin/api/resources/missing-resource");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task post_fields_should_add_field_to_resource()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var response = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "title",
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal(resourceId, document.RootElement.GetProperty("id").GetString());
        Assert.Equal(1, document.RootElement.GetProperty("fieldCount").GetInt32());
    }

    [Fact]
    public async Task post_fields_should_persist_field_type_and_parent_name()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/profiles",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var parentResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "user",
            fieldType = "object",
        });
        Assert.Equal(HttpStatusCode.OK, parentResponse.StatusCode);

        var childResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "name",
            fieldType = "string",
            parentName = "user",
        });
        Assert.Equal(HttpStatusCode.OK, childResponse.StatusCode);

        var detailResponse = await _client.GetAsync($"/admin/api/resources/{resourceId}");
        Assert.Equal(HttpStatusCode.OK, detailResponse.StatusCode);
        await using var detailStream = await detailResponse.Content.ReadAsStreamAsync();
        using var detailDocument = await JsonDocument.ParseAsync(detailStream);

        var fields = detailDocument.RootElement.GetProperty("fields");
        Assert.Equal(2, fields.GetArrayLength());
        var parentField = fields.EnumerateArray()
            .Single(field => field.GetProperty("name").GetString() == "user");
        var childField = fields.EnumerateArray()
            .Single(field => field.GetProperty("name").GetString() == "name");

        Assert.Equal("object", parentField.GetProperty("fieldType").GetString());
        Assert.Equal(JsonValueKind.Null, parentField.GetProperty("parentName").ValueKind);
        Assert.Equal("string", childField.GetProperty("fieldType").GetString());
        Assert.Equal("user", childField.GetProperty("parentName").GetString());
    }

    [Fact]
    public async Task post_fields_should_reject_parent_when_parent_is_not_object_type()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/profiles",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var parentResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "title",
            fieldType = "string",
        });
        Assert.Equal(HttpStatusCode.OK, parentResponse.StatusCode);

        var childResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "subtitle",
            fieldType = "string",
            parentName = "title",
        });
        Assert.Equal(HttpStatusCode.BadRequest, childResponse.StatusCode);
    }

    [Fact]
    public async Task post_fields_should_return_404_when_resource_does_not_exist()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources/missing-resource/fields", new
        {
            name = "title",
        });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task post_fields_should_reject_duplicate_field_names()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/articles",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        var firstResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "title",
        });

        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);

        var secondResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "title",
        });

        Assert.Equal(HttpStatusCode.BadRequest, secondResponse.StatusCode);
    }

    [Fact]
    public async Task put_fields_should_remove_descendants_when_object_field_becomes_non_object()
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath = "/profiles",
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "user",
            fieldType = "object",
        });
        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "name",
            fieldType = "string",
            parentName = "user",
        });
        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "meta",
            fieldType = "object",
            parentName = "user",
        });
        await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = "locale",
            fieldType = "string",
            parentName = "meta",
        });

        var updateResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            fields = new[]
            {
                new
                {
                    name = "user",
                    fieldType = "string",
                    parentName = (string?)null,
                },
                new
                {
                    name = "name",
                    fieldType = "string",
                    parentName = (string?)"user",
                },
                new
                {
                    name = "meta",
                    fieldType = "object",
                    parentName = (string?)"user",
                },
                new
                {
                    name = "locale",
                    fieldType = "string",
                    parentName = (string?)"meta",
                },
            },
        });

        Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);

        var detailResponse = await _client.GetAsync($"/admin/api/resources/{resourceId}");
        Assert.Equal(HttpStatusCode.OK, detailResponse.StatusCode);
        await using var detailStream = await detailResponse.Content.ReadAsStreamAsync();
        using var detailDocument = await JsonDocument.ParseAsync(detailStream);
        var fields = detailDocument.RootElement.GetProperty("fields");

        Assert.Equal(1, fields.GetArrayLength());
        Assert.Equal("user", fields[0].GetProperty("name").GetString());
        Assert.Equal("string", fields[0].GetProperty("fieldType").GetString());
        Assert.Equal(JsonValueKind.Null, fields[0].GetProperty("parentName").ValueKind);
    }

    [Fact]
    public async Task post_records_should_persist_record()
    {
        var resourceId = await CreateResourceWithFieldAsync("/articles", "title");

        var response = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records", new
        {
            values = new
            {
                title = "Hello SchemaForge",
            },
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal(resourceId, document.RootElement.GetProperty("id").GetString());
        Assert.Equal(1, document.RootElement.GetProperty("recordCount").GetInt32());
    }

    [Fact]
    public async Task post_records_should_reject_unknown_fields()
    {
        var resourceId = await CreateResourceWithFieldAsync("/articles", "title");

        var response = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records", new
        {
            values = new
            {
                unknownField = "Hello SchemaForge",
            },
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task post_records_should_return_404_when_resource_does_not_exist()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources/missing-resource/records", new
        {
            values = new
            {
                title = "Hello SchemaForge",
            },
        });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task post_table_records_should_persist_nested_record()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles", "user");

        var response = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records/table", new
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

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal(resourceId, document.RootElement.GetProperty("id").GetString());
        Assert.Equal(1, document.RootElement.GetProperty("recordCount").GetInt32());
    }

    [Fact]
    public async Task post_table_records_should_reject_invalid_rows()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles", "user");

        var response = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/records/table", new
        {
            rows = new[]
            {
                new
                {
                    name = "user",
                    parentName = "user",
                    defaultValue = "self",
                },
            },
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task post_rules_should_persist_rule()
    {
        var resourceId = await CreateResourceWithFieldAsync("/articles", "title");

        var response = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/rules", new
        {
            httpMethod = "GET",
            routePath = "/articles",
            responseShape = "single",
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        Assert.Equal(resourceId, document.RootElement.GetProperty("id").GetString());
        Assert.Equal(1, document.RootElement.GetProperty("ruleCount").GetInt32());
    }

    [Fact]
    public async Task post_rules_should_reject_duplicate_rules()
    {
        var resourceId = await CreateResourceWithFieldAsync("/articles", "title");

        var firstResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/rules", new
        {
            httpMethod = "GET",
            routePath = "/articles",
            responseShape = "single",
        });

        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);

        var secondResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/rules", new
        {
            httpMethod = "GET",
            routePath = "/articles",
            responseShape = "single",
        });

        Assert.Equal(HttpStatusCode.BadRequest, secondResponse.StatusCode);
    }

    [Fact]
    public async Task post_rules_should_return_404_when_resource_does_not_exist()
    {
        var response = await _client.PostAsJsonAsync("/admin/api/resources/missing-resource/rules", new
        {
            httpMethod = "GET",
            routePath = "/articles",
            responseShape = "single",
        });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task put_response_should_save_template_and_replace_existing_rule()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles/{id}", "name");

        var firstResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/profiles",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Tom",
                },
            },
            cases = Array.Empty<object>(),
            expectedVersion = 0,
        });
        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);

        var secondResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/profiles",
            responseShape = "list",
            fallbackCase = new
            {
                responseTemplate = new[]
                {
                    new
                    {
                        name = "Tom",
                    },
                },
            },
            cases = Array.Empty<object>(),
            expectedVersion = 1,
        });
        Assert.Equal(HttpStatusCode.OK, secondResponse.StatusCode);

        var detailResponse = await _client.GetAsync($"/admin/api/resources/{resourceId}");
        Assert.Equal(HttpStatusCode.OK, detailResponse.StatusCode);

        await using var stream = await detailResponse.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var rules = document.RootElement.GetProperty("rules");
        Assert.Equal(1, rules.GetArrayLength());
        Assert.Equal("GET", rules[0].GetProperty("httpMethod").GetString());
        Assert.Equal("/profiles", rules[0].GetProperty("routePath").GetString());
        Assert.Equal("list", rules[0].GetProperty("responseShape").GetString());
        Assert.Equal(JsonValueKind.Array, rules[0].GetProperty("responseTemplate").ValueKind);
        Assert.Equal(JsonValueKind.Array, rules[0].GetProperty("fallbackCase").GetProperty("responseTemplate").ValueKind);
        Assert.Equal(0, rules[0].GetProperty("cases").GetArrayLength());
        Assert.Equal(2, rules[0].GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task put_response_should_reject_shape_and_template_mismatch()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles", "name");

        var response = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/profiles",
            responseShape = "list",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Tom",
                },
            },
            cases = Array.Empty<object>(),
            expectedVersion = 0,
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task put_response_should_save_conditional_cases()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles/{id}", "name");

        var response = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/profiles/{id}",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Default",
                },
            },
            queryKeyDefinitions = new[]
            {
                new
                {
                    key = "status",
                    required = true,
                },
            },
            pathParamDefinitions = new[]
            {
                new
                {
                    name = "id",
                    valueType = "number",
                    example = "1",
                },
            },
            expectedVersion = 0,
            cases = new[]
            {
                new
                {
                    priority = 1,
                    name = "Active Case",
                    queryKey = "status",
                    queryValue = "active",
                    responseTemplate = new
                    {
                        name = "Active",
                    },
                },
            },
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var detailResponse = await _client.GetAsync($"/admin/api/resources/{resourceId}");
        Assert.Equal(HttpStatusCode.OK, detailResponse.StatusCode);

        await using var stream = await detailResponse.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);

        var rules = document.RootElement.GetProperty("rules");
        Assert.Equal(1, rules.GetArrayLength());
        var cases = rules[0].GetProperty("cases");
        Assert.Equal(1, cases.GetArrayLength());
        Assert.Equal(1, cases[0].GetProperty("priority").GetInt32());
        Assert.Equal("Active Case", cases[0].GetProperty("name").GetString());
        Assert.Equal("status", cases[0].GetProperty("queryKey").GetString());
        Assert.Equal("active", cases[0].GetProperty("queryValue").GetString());
        Assert.Equal(1, cases[0].GetProperty("conditions").GetArrayLength());
        Assert.Equal("status", cases[0].GetProperty("conditions")[0].GetProperty("queryKey").GetString());
        Assert.Equal("active", cases[0].GetProperty("conditions")[0].GetProperty("queryValue").GetString());
        var queryKeyDefinitions = rules[0].GetProperty("queryKeyDefinitions");
        Assert.Equal(1, queryKeyDefinitions.GetArrayLength());
        Assert.Equal("status", queryKeyDefinitions[0].GetProperty("key").GetString());
        Assert.True(queryKeyDefinitions[0].GetProperty("required").GetBoolean());
        var pathParamDefinitions = rules[0].GetProperty("pathParamDefinitions");
        Assert.Equal(1, pathParamDefinitions.GetArrayLength());
        Assert.Equal("id", pathParamDefinitions[0].GetProperty("name").GetString());
        Assert.Equal("number", pathParamDefinitions[0].GetProperty("valueType").GetString());
        Assert.Equal("1", pathParamDefinitions[0].GetProperty("example").GetString());
        Assert.Equal(1, rules[0].GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task put_response_should_return_conflict_for_stale_expected_version()
    {
        var resourceId = await CreateResourceWithFieldAsync("/profiles", "name");

        var firstResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/profiles",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Tom",
                },
            },
            cases = Array.Empty<object>(),
            expectedVersion = 0,
        });
        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);

        var staleResponse = await _client.PutAsJsonAsync($"/admin/api/resources/{resourceId}/response", new
        {
            routePath = "/profiles",
            responseShape = "single",
            fallbackCase = new
            {
                responseTemplate = new
                {
                    name = "Jerry",
                },
            },
            cases = Array.Empty<object>(),
            expectedVersion = 0,
        });

        Assert.Equal(HttpStatusCode.Conflict, staleResponse.StatusCode);
    }

    private async Task<string> CreateResourceWithFieldAsync(string routePath, string fieldName)
    {
        var createResponse = await _client.PostAsJsonAsync("/admin/api/resources", new
        {
            routePath,
        });

        await using var createStream = await createResponse.Content.ReadAsStreamAsync();
        using var createDocument = await JsonDocument.ParseAsync(createStream);
        var resourceId = createDocument.RootElement.GetProperty("id").GetString();

        Assert.False(string.IsNullOrWhiteSpace(resourceId));

        var fieldResponse = await _client.PostAsJsonAsync($"/admin/api/resources/{resourceId}/fields", new
        {
            name = fieldName,
        });

        Assert.Equal(HttpStatusCode.OK, fieldResponse.StatusCode);

        return resourceId!;
    }
}
