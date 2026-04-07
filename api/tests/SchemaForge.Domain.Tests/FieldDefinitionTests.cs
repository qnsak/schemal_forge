using SchemaForge.Domain;

namespace SchemaForge.Domain.Tests;

public sealed class FieldDefinitionTests
{
    [Fact]
    public void should_require_field_name()
    {
        var action = () => new FieldDefinition("");

        Assert.Throws<ArgumentException>(action);
    }
}
