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
}
