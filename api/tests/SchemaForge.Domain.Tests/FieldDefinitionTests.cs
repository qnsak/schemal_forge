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

    [Fact]
    public void should_reject_unknown_field_type()
    {
        var action = () => new FieldDefinition("title", "date");

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_self_parent()
    {
        var action = () => new FieldDefinition("user", FieldTypes.Object, "user");

        Assert.Throws<ArgumentException>(action);
    }
}
