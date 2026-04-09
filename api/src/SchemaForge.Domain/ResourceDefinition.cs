namespace SchemaForge.Domain;

public sealed class ResourceDefinition
{
    public ResourceDefinition(
        string routePath,
        IReadOnlyCollection<FieldDefinition> fields,
        IReadOnlyCollection<RecordEntry> records,
        IReadOnlyCollection<ResponseRule> responseRules)
    {
        if (string.IsNullOrWhiteSpace(routePath))
        {
            throw new ArgumentException("Route path is required.", nameof(routePath));
        }

        RoutePath = NormalizeRoutePath(routePath);
        Fields = fields ?? throw new ArgumentNullException(nameof(fields));
        Records = records ?? throw new ArgumentNullException(nameof(records));
        ResponseRules = responseRules ?? throw new ArgumentNullException(nameof(responseRules));
    }

    public string RoutePath { get; }

    public IReadOnlyCollection<FieldDefinition> Fields { get; }

    public IReadOnlyCollection<RecordEntry> Records { get; }

    public IReadOnlyCollection<ResponseRule> ResponseRules { get; }

    public ResourceDefinition AddField(FieldDefinition field)
    {
        ArgumentNullException.ThrowIfNull(field);

        if (Fields.Any(existing =>
                string.Equals(existing.Name, field.Name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"Field '{field.Name}' already exists.");
        }

        if (field.ParentName is not null)
        {
            var parentField = Fields.FirstOrDefault(existing =>
                string.Equals(existing.Name, field.ParentName, StringComparison.OrdinalIgnoreCase));

            if (parentField is null)
            {
                throw new InvalidOperationException($"Parent field '{field.ParentName}' was not found.");
            }

            if (!string.Equals(parentField.FieldType, FieldTypes.Object, StringComparison.Ordinal))
            {
                throw new InvalidOperationException("Parent field must be an object-type field.");
            }
        }

        return new ResourceDefinition(
            RoutePath,
            Fields.Concat([field]).ToArray(),
            Records,
            ResponseRules);
    }

    public ResourceDefinition AddRecord(RecordEntry record)
    {
        ArgumentNullException.ThrowIfNull(record);

        var fieldNames = Fields
            .Select(field => field.Name)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var unknownFieldNames = record.Values.Keys
            .Where(fieldName => !fieldNames.Contains(fieldName))
            .ToArray();

        if (unknownFieldNames.Length > 0)
        {
            throw new InvalidOperationException(
                $"Record contains unknown fields: {string.Join(", ", unknownFieldNames)}.");
        }

        return new ResourceDefinition(
            RoutePath,
            Fields,
            Records.Concat([record]).ToArray(),
            ResponseRules);
    }

    public ResourceDefinition AddRule(ResponseRule rule)
    {
        ArgumentNullException.ThrowIfNull(rule);

        if (ResponseRules.Any(existing =>
                existing.HttpMethod == rule.HttpMethod &&
                existing.RoutePath == rule.RoutePath))
        {
            throw new InvalidOperationException(
                $"Rule '{rule.HttpMethod} {rule.RoutePath}' already exists.");
        }

        return new ResourceDefinition(
            RoutePath,
            Fields,
            Records,
            ResponseRules.Concat([rule]).ToArray());
    }

    private static string NormalizeRoutePath(string routePath)
    {
        var trimmed = routePath.Trim();

        return trimmed.StartsWith("/", StringComparison.Ordinal) ? trimmed : $"/{trimmed}";
    }
}
