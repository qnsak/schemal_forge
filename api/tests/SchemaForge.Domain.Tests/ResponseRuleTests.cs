using System.Text.Json;
using SchemaForge.Domain;

namespace SchemaForge.Domain.Tests;

public sealed class ResponseRuleTests
{
    [Theory]
    [InlineData("table")]
    [InlineData("")]
    public void should_allow_only_single_or_list_response_shape(string responseShape)
    {
        var action = () => new ResponseRule("GET", "/article", responseShape);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_non_object_template_for_single_shape()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("[]");

        var action = () => new ResponseRule("GET", "/article", ResponseShapes.Single, template);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_non_array_template_for_list_shape()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{}");

        var action = () => new ResponseRule("GET", "/article", ResponseShapes.List, template);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_duplicate_case_priorities()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}");
        var cases = new[]
        {
            new ResponseCase(1, "Active Case", "status", "active", JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}"), ResponseShapes.Single),
            new ResponseCase(1, "Draft Case", "status", "draft", JsonSerializer.Deserialize<JsonElement>("{\"name\":\"D\"}"), ResponseShapes.Single),
        };

        var action = () => new ResponseRule("GET", "/article", ResponseShapes.Single, template, cases);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_case_when_query_key_is_not_defined()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}");
        var cases = new[]
        {
            new ResponseCase(
                1,
                "Active Case",
                "status",
                "active",
                JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}"),
                ResponseShapes.Single),
        };
        var queryKeys = new[]
        {
            new ResponseQueryKeyDefinition("role", false),
        };

        var action = () => new ResponseRule(
            "GET",
            "/article",
            ResponseShapes.Single,
            template,
            cases,
            1,
            queryKeys);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_case_when_required_query_key_is_missing()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}");
        var cases = new[]
        {
            new ResponseCase(
                1,
                "Active Case",
                "status",
                "active",
                JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}"),
                ResponseShapes.Single),
        };
        var queryKeys = new[]
        {
            new ResponseQueryKeyDefinition("status", false),
            new ResponseQueryKeyDefinition("role", true),
        };

        var action = () => new ResponseRule(
            "GET",
            "/article",
            ResponseShapes.Single,
            template,
            cases,
            1,
            queryKeys);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_store_case_name()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}");
        var cases = new[]
        {
            new ResponseCase(
                1,
                "Active Case",
                "status",
                "active",
                JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}"),
                ResponseShapes.Single),
        };

        var rule = new ResponseRule(
            "GET",
            "/article",
            ResponseShapes.Single,
            template,
            cases);

        var caseItem = Assert.Single(rule.ResponseCases);
        Assert.Equal("Active Case", caseItem.Name);
    }

    [Fact]
    public void should_reject_case_when_path_param_is_not_defined_in_route()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}");
        var cases = new[]
        {
            new ResponseCase(
                1,
                "By User",
                new[] { new ResponseCaseCondition("status", "active") },
                new[] { new ResponseCasePathCondition("userId", "1") },
                JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}"),
                ResponseShapes.Single),
        };

        var action = () => new ResponseRule("GET", "/profiles/{id}", ResponseShapes.Single, template, cases);

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_case_when_path_param_is_duplicated()
    {
        var template = JsonSerializer.Deserialize<JsonElement>("{\"name\":\"Default\"}");
        var cases = new[]
        {
            new ResponseCase(
                1,
                "By User",
                new[] { new ResponseCaseCondition("status", "active") },
                new[]
                {
                    new ResponseCasePathCondition("id", "1"),
                    new ResponseCasePathCondition("id", "2"),
                },
                JsonSerializer.Deserialize<JsonElement>("{\"name\":\"A\"}"),
                ResponseShapes.Single),
        };

        var action = () => new ResponseRule("GET", "/profiles/{id}", ResponseShapes.Single, template, cases);

        Assert.Throws<ArgumentException>(action);
    }
}
