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

    [Fact]
    public void should_remove_descendant_fields_when_object_field_is_downgraded()
    {
        var definition = new ResourceDefinition(
            "/profiles",
            new[]
            {
                new FieldDefinition("user", FieldTypes.Object),
                new FieldDefinition("name", FieldTypes.String, "user"),
                new FieldDefinition("meta", FieldTypes.Object, "user"),
                new FieldDefinition("locale", FieldTypes.String, "meta"),
                new FieldDefinition("title", FieldTypes.String),
            },
            Array.Empty<RecordEntry>(),
            Array.Empty<ResponseRule>());

        var updated = definition.UpdateFields(new[]
        {
            new FieldDefinition("user", FieldTypes.String),
            new FieldDefinition("name", FieldTypes.String, "user"),
            new FieldDefinition("meta", FieldTypes.Object, "user"),
            new FieldDefinition("locale", FieldTypes.String, "meta"),
            new FieldDefinition("title", FieldTypes.String),
        });

        Assert.Collection(
            updated.Fields.OrderBy(field => field.Name),
            field => Assert.Equal("title", field.Name),
            field =>
            {
                Assert.Equal("user", field.Name);
                Assert.Equal(FieldTypes.String, field.FieldType);
                Assert.Null(field.ParentName);
            });
    }

    [Fact]
    public void should_reject_equivalent_route_template_rule_for_same_method()
    {
        var definition = new ResourceDefinition(
            "/users/{id}",
            Array.Empty<FieldDefinition>(),
            Array.Empty<RecordEntry>(),
            new[]
            {
                new ResponseRule("GET", "/users/{id}", ResponseShapes.Single),
            });

        var action = () => definition.AddRule(new ResponseRule("GET", "/users/{name}", ResponseShapes.Single));

        Assert.Throws<InvalidOperationException>(action);
    }
}
