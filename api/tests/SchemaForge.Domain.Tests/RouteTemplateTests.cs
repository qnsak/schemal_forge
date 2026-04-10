using SchemaForge.Domain;

namespace SchemaForge.Domain.Tests;

public sealed class RouteTemplateTests
{
    [Fact]
    public void should_accept_literal_route_template()
    {
        var action = () => RouteTemplate.Validate("/users/1", "routeTemplate");

        action();
    }

    [Fact]
    public void should_reject_duplicated_param_name()
    {
        var action = () => RouteTemplate.Validate("/users/{id}/{id}", "routeTemplate");

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_invalid_param_name()
    {
        var action = () => RouteTemplate.Validate("/users/{1id}", "routeTemplate");

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_match_template_and_extract_params()
    {
        var matched = RouteTemplate.TryMatch(
            "/orgs/{orgId}/users/{userId}",
            "/orgs/10/users/2",
            out var pathParams);

        Assert.True(matched);
        Assert.Equal("10", pathParams["orgId"]);
        Assert.Equal("2", pathParams["userId"]);
    }

    [Fact]
    public void should_treat_different_param_names_as_equivalent_template()
    {
        var equivalent = RouteTemplate.AreEquivalent("/users/{id}", "/users/{name}");

        Assert.True(equivalent);
    }

    [Fact]
    public void should_treat_literal_and_param_segment_as_non_equivalent_template()
    {
        var equivalent = RouteTemplate.AreEquivalent("/users/me", "/users/{id}");

        Assert.False(equivalent);
    }
}
