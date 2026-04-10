using System.Linq;
using System.Text.Json;

namespace SchemaForge.Domain;

public sealed class ResponseCase
{
    public ResponseCase(
        int priority,
        string name,
        string queryKey,
        string queryValue,
        JsonElement responseTemplate,
        string responseShape)
        : this(
            priority,
            name,
            new[] { new ResponseCaseCondition(queryKey, queryValue) },
            null,
            responseTemplate,
            responseShape)
    {
    }

    public ResponseCase(
        int priority,
        string queryKey,
        string queryValue,
        JsonElement responseTemplate,
        string responseShape)
        : this(
            priority,
            null,
            new[] { new ResponseCaseCondition(queryKey, queryValue) },
            null,
            responseTemplate,
            responseShape)
    {
    }

    public ResponseCase(
        int priority,
        string? name,
        IReadOnlyCollection<ResponseCaseCondition> conditions,
        IReadOnlyCollection<ResponseCasePathCondition>? pathConditions,
        JsonElement responseTemplate,
        string responseShape)
    {
        if (priority < 0)
        {
            throw new ArgumentException("Priority must be zero or greater.", nameof(priority));
        }

        if (conditions is null || conditions.Count == 0)
        {
            throw new ArgumentException("At least one condition is required.", nameof(conditions));
        }

        ValidateTemplateShape(responseShape, responseTemplate);

        Priority = priority;
        Name = string.IsNullOrWhiteSpace(name) ? string.Empty : name.Trim();
        Conditions = conditions.ToArray();
        PathConditions = (pathConditions ?? Array.Empty<ResponseCasePathCondition>()).ToArray();
        ResponseTemplate = responseTemplate.Clone();
    }

    public ResponseCase(
        int priority,
        string? name,
        IReadOnlyCollection<ResponseCaseCondition> conditions,
        JsonElement responseTemplate,
        string responseShape)
        : this(priority, name, conditions, null, responseTemplate, responseShape)
    {
    }

    public ResponseCase(
        int priority,
        IReadOnlyCollection<ResponseCaseCondition> conditions,
        JsonElement responseTemplate,
        string responseShape)
        : this(priority, null, conditions, null, responseTemplate, responseShape)
    {
    }

    public int Priority { get; }

    public string Name { get; }

    public IReadOnlyCollection<ResponseCaseCondition> Conditions { get; }

    public IReadOnlyCollection<ResponseCasePathCondition> PathConditions { get; }

    public string QueryKey => Conditions.First().QueryKey;

    public string QueryValue => Conditions.First().QueryValue;

    public JsonElement ResponseTemplate { get; }

    public bool Matches(
        IReadOnlyDictionary<string, IReadOnlyCollection<string>> query,
        IReadOnlyDictionary<string, string> pathParams)
    {
        var queryMatched = Conditions.All(condition =>
            query.TryGetValue(condition.QueryKey, out var values) &&
            values.Any(value => string.Equals(value, condition.QueryValue, StringComparison.Ordinal)));

        if (!queryMatched)
        {
            return false;
        }

        return PathConditions.All(condition =>
            pathParams.TryGetValue(condition.PathParam, out var value) &&
            string.Equals(value, condition.PathValue, StringComparison.Ordinal));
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
