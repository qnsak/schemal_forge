namespace SchemaForge.Domain;

public sealed class ResponseQueryKeyDefinition
{
    public ResponseQueryKeyDefinition(string key, bool required)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            throw new ArgumentException("Query key is required.", nameof(key));
        }

        Key = key.Trim();
        Required = required;
    }

    public string Key { get; }

    public bool Required { get; }
}
