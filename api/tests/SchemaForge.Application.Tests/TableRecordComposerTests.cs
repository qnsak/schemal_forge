using SchemaForge.Application.Resources;

namespace SchemaForge.Application.Tests;

public sealed class TableRecordComposerTests
{
    [Fact]
    public void should_compose_root_fields()
    {
        var result = TableRecordComposer.Compose(
            new[]
            {
                new TableRecordRow("title", null, "Hello"),
                new TableRecordRow("no", "", "42"),
            });

        Assert.Equal("Hello", result["title"]);
        Assert.Equal("42", result["no"]);
    }

    [Fact]
    public void should_compose_parent_child_fields()
    {
        var result = TableRecordComposer.Compose(
            new[]
            {
                new TableRecordRow("name", "user", "Tom"),
                new TableRecordRow("no", "user", "A-01"),
            });

        var user = Assert.IsType<Dictionary<string, object?>>(result["user"]);
        Assert.Equal("Tom", user["name"]);
        Assert.Equal("A-01", user["no"]);
    }

    [Fact]
    public void should_reject_duplicate_rows_with_same_parent()
    {
        Assert.Throws<InvalidOperationException>(() =>
            TableRecordComposer.Compose(
                new[]
                {
                    new TableRecordRow("name", "user", "Tom"),
                    new TableRecordRow("name", "user", "Jerry"),
                }));
    }

    [Fact]
    public void should_reject_self_parent_reference()
    {
        Assert.Throws<InvalidOperationException>(() =>
            TableRecordComposer.Compose(
                new[]
                {
                    new TableRecordRow("user", "user", "x"),
                }));
    }

    [Fact]
    public void should_reject_nested_parent_in_this_phase()
    {
        Assert.Throws<InvalidOperationException>(() =>
            TableRecordComposer.Compose(
                new[]
                {
                    new TableRecordRow("address", "user", "container"),
                    new TableRecordRow("street", "address", "Main"),
                }));
    }

    [Fact]
    public void should_reject_root_and_parent_name_collision()
    {
        Assert.Throws<InvalidOperationException>(() =>
            TableRecordComposer.Compose(
                new[]
                {
                    new TableRecordRow("user", null, "root"),
                    new TableRecordRow("name", "user", "Tom"),
                }));
    }
}
