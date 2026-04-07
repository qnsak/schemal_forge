namespace SchemaForge.Domain;

public sealed class ResponseRule
{
    public ResponseRule(string httpMethod, string routePath, string responseShape)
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

        HttpMethod = httpMethod.ToUpperInvariant();
        RoutePath = NormalizeRoutePath(routePath);
        ResponseShape = responseShape;
    }

    public string HttpMethod { get; }

    public string RoutePath { get; }

    public string ResponseShape { get; }

    private static string NormalizeRoutePath(string routePath)
    {
        var trimmed = routePath.Trim();

        return trimmed.StartsWith("/", StringComparison.Ordinal) ? trimmed : $"/{trimmed}";
    }
}
