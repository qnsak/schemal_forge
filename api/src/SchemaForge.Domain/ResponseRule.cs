using System.Text.Json;

namespace SchemaForge.Domain;

public sealed class ResponseRule
{
    public ResponseRule(
        string httpMethod,
        string routePath,
        string responseShape,
        JsonElement? responseTemplate = null,
        IReadOnlyCollection<ResponseCase>? responseCases = null,
        int version = 1)
    {
        if (string.IsNullOrWhiteSpace(httpMethod))
        {
            throw new ArgumentException("HTTP method is required.", nameof(httpMethod));
        }

        if (string.IsNullOrWhiteSpace(routePath))
        {
            throw new ArgumentException("Route path is required.", nameof(routePath));
        }

        if (responseShape is not (ResponseShapes.Single or ResponseShapes.List))
        {
            throw new ArgumentException("Response shape must be single or list.", nameof(responseShape));
        }

        if (responseTemplate.HasValue)
        {
            ValidateTemplateShape(responseShape, responseTemplate.Value);
        }

        var cases = responseCases ?? Array.Empty<ResponseCase>();
        var duplicatePriority = cases
            .GroupBy(responseCase => responseCase.Priority)
            .FirstOrDefault(group => group.Count() > 1);

        if (duplicatePriority is not null)
        {
            throw new ArgumentException($"Response case priority '{duplicatePriority.Key}' is duplicated.", nameof(responseCases));
        }

        if (version < 1)
        {
            throw new ArgumentException("Version must be 1 or greater.", nameof(version));
        }

        HttpMethod = httpMethod.ToUpperInvariant();
        RoutePath = NormalizeRoutePath(routePath);
        ResponseShape = responseShape;
        ResponseTemplate = responseTemplate?.Clone();
        ResponseCases = cases.OrderBy(responseCase => responseCase.Priority).ToArray();
        Version = version;
    }

    public string HttpMethod { get; }

    public string RoutePath { get; }

    public string ResponseShape { get; }

    public JsonElement? ResponseTemplate { get; }

    public IReadOnlyCollection<ResponseCase> ResponseCases { get; }

    public int Version { get; }

    private static string NormalizeRoutePath(string routePath)
    {
        var trimmed = routePath.Trim();

        return trimmed.StartsWith("/", StringComparison.Ordinal) ? trimmed : $"/{trimmed}";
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
