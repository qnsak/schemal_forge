namespace SchemaForge.Domain;

public sealed class RecordEntry
{
    public RecordEntry(IReadOnlyDictionary<string, object?> values)
    {
        Values = values ?? throw new ArgumentNullException(nameof(values));
    }

    public IReadOnlyDictionary<string, object?> Values { get; }
}
