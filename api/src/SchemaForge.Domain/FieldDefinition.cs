namespace SchemaForge.Domain;

public sealed class FieldDefinition
{
    public FieldDefinition(string name, string fieldType = FieldTypes.String, string? parentName = null)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Field name is required.", nameof(name));
        }

        if (string.IsNullOrWhiteSpace(fieldType) || !FieldTypes.All.Contains(fieldType.Trim()))
        {
            throw new ArgumentException(
                $"Field type must be one of: {string.Join(", ", FieldTypes.All)}.",
                nameof(fieldType));
        }

        Name = name.Trim();
        FieldType = fieldType.Trim();
        ParentName = string.IsNullOrWhiteSpace(parentName) ? null : parentName.Trim();

        if (ParentName is not null && string.Equals(Name, ParentName, StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("Field cannot be its own parent.", nameof(parentName));
        }
    }

    public string Name { get; }

    public string FieldType { get; }

    public string? ParentName { get; }
}
