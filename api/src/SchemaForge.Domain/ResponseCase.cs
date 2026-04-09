using System.Linq;
using System.Text.Json;

namespace SchemaForge.Domain;

public sealed class ResponseCase
{
    public ResponseCase(
        int priority,
        string queryKey,
        string queryValue,
        JsonElement responseTemplate,
        string responseShape)
    {
        if (priority < 0)
        {
            throw new ArgumentException("Priority must be zero or greater.", nameof(priority));
        }

        if (string.IsNullOrWhiteSpace(queryKey))
        {
            throw new ArgumentException("Query key is required.", nameof(queryKey));
        }

        if (string.IsNullOrWhiteSpace(queryValue))
        {
            throw new ArgumentException("Query value is required.", nameof(queryValue));
        }

        ValidateTemplateShape(responseShape, responseTemplate);

        Priority = priority;
        QueryKey = queryKey.Trim();
        QueryValue = queryValue.Trim();
        ResponseTemplate = responseTemplate.Clone();
    }

    public int Priority { get; }

    public string QueryKey { get; }

    public string QueryValue { get; }

    public JsonElement ResponseTemplate { get; }

    public bool Matches(IReadOnlyDictionary<string, IReadOnlyCollection<string>> query)
    {
        return query.TryGetValue(QueryKey, out var values) &&
               values.Any(value => string.Equals(value, QueryValue, StringComparison.Ordinal));
    }

    private static void ValidateTemplateShape(string responseShape, JsonElement template)
    {
        if (responseShape == ResponseShapes.Single && template.ValueKind != JsonValueKind.Object)
        {
            throw new ArgumentException("Single response shape requires an object template.", nameof(template));
        }

        if (responseShape == ResponseShapes.List && template.ValueKind != JsonValueKind.Array)
        {
            throw new ArgumentException("List response shape requires an array template.", nameof(template));
        }
    }
}
