using SchemaForge.Domain;

namespace SchemaForge.Domain.Tests;

public sealed class ResourceDefinitionTests
{
    [Fact]
    public void should_reject_empty_route_path()
    {
        var fields = new[] { new FieldDefinition("id") };

        var action = () => new ResourceDefinition(
            "",
            fields,
            Array.Empty<RecordEntry>(),
            Array.Empty<ResponseRule>());

        Assert.Throws<ArgumentException>(action);
    }

    [Fact]
    public void should_reject_field_with_non_object_parent()
    {
        var definition = new ResourceDefinition(
            "/profiles",
            new[] { new FieldDefinition("title", FieldTypes.String) },
            Array.Empty<RecordEntry>(),
            Array.Empty<ResponseRule>());

        var action = () => definition.AddField(
            new FieldDefinition("subtitle", FieldTypes.String, "title"));

        Assert.Throws<InvalidOperationException>(action);
    }
}
