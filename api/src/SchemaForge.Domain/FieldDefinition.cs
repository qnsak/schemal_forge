namespace SchemaForge.Domain;

public sealed class FieldDefinition
{
    public FieldDefinition(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Field name is required.", nameof(name));
        }

        Name = name;
    }

    public string Name { get; }
}
