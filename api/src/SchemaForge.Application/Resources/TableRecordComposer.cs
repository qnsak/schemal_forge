namespace SchemaForge.Application.Resources;

public static class TableRecordComposer
{
    public static IReadOnlyDictionary<string, object?> Compose(IReadOnlyCollection<TableRecordRow> rows)
    {
        ArgumentNullException.ThrowIfNull(rows);

        var rootValues = new Dictionary<string, object?>(StringComparer.Ordinal);
        var parentGroups = new Dictionary<string, Dictionary<string, object?>>(StringComparer.Ordinal);
        var seenKeys = new HashSet<string>(StringComparer.Ordinal);

        foreach (var row in rows)
        {
            var name = NormalizeName(row.Name, nameof(row.Name));
            var parentName = NormalizeParent(row.ParentName);

            if (parentName is not null && string.Equals(name, parentName, StringComparison.Ordinal))
            {
                throw new InvalidOperationException($"Field '{name}' cannot be its own parent.");
            }

            var seenKey = $"{parentName ?? "<root>"}::{name}";
            if (!seenKeys.Add(seenKey))
            {
                throw new InvalidOperationException($"Duplicate row definition found for '{name}'.");
            }
        }

        // This phase only supports a single parent level. A child cannot be used as another parent.
        var childNames = rows
            .Where(row => !string.IsNullOrWhiteSpace(row.ParentName))
            .Select(row => NormalizeName(row.Name, nameof(row.Name)))
            .ToHashSet(StringComparer.Ordinal);

        foreach (var row in rows)
        {
            var name = NormalizeName(row.Name, nameof(row.Name));
            var parentName = NormalizeParent(row.ParentName);

            if (parentName is null)
            {
                if (parentGroups.ContainsKey(name))
                {
                    throw new InvalidOperationException(
                        $"Field '{name}' cannot be both a root value and a parent object.");
                }

                rootValues[name] = row.DefaultValue;
                continue;
            }

            if (childNames.Contains(parentName))
            {
                throw new InvalidOperationException(
                    $"Nested parent '{parentName}' is not supported in this phase.");
            }

            if (rootValues.ContainsKey(parentName))
            {
                throw new InvalidOperationException(
                    $"Field '{parentName}' cannot be both a root value and a parent object.");
            }

            if (!parentGroups.TryGetValue(parentName, out var children))
            {
                children = new Dictionary<string, object?>(StringComparer.Ordinal);
                parentGroups[parentName] = children;
            }

            children[name] = row.DefaultValue;
        }

        foreach (var parentGroup in parentGroups)
        {
            rootValues[parentGroup.Key] = parentGroup.Value;
        }

        return rootValues;
    }

    private static string NormalizeName(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Field name is required.", paramName);
        }

        return value.Trim();
    }

    private static string? NormalizeParent(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return value.Trim();
    }
}
