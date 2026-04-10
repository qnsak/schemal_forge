namespace SchemaForge.Domain;

public sealed class ResponsePathParamDefinition
{
    public ResponsePathParamDefinition(string name, string valueType, string? example = null)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Path param name is required.", nameof(name));
        }

        if (string.IsNullOrWhiteSpace(valueType))
        {
            throw new ArgumentException("Path param value type is required.", nameof(valueType));
        }

        Name = name.Trim();
        ValueType = valueType.Trim().ToLowerInvariant();
        Example = string.IsNullOrWhiteSpace(example) ? null : example.Trim();
    }

    public string Name { get; }

    public string ValueType { get; }

    public string? Example { get; }
}
