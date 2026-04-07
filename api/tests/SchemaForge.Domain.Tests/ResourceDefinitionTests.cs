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
}
