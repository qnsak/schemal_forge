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
        int version = 1,
        IReadOnlyCollection<ResponseQueryKeyDefinition>? queryKeyDefinitions = null,
        IReadOnlyCollection<ResponsePathParamDefinition>? pathParamDefinitions = null)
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
        var keyDefinitions = queryKeyDefinitions ?? Array.Empty<ResponseQueryKeyDefinition>();
        var paramDefinitions = pathParamDefinitions ?? Array.Empty<ResponsePathParamDefinition>();
        var duplicatePriority = cases
            .GroupBy(responseCase => responseCase.Priority)
            .FirstOrDefault(group => group.Count() > 1);

        if (duplicatePriority is not null)
        {
            throw new ArgumentException($"Response case priority '{duplicatePriority.Key}' is duplicated.", nameof(responseCases));
        }

        var duplicateKeyDefinition = keyDefinitions
            .GroupBy(definition => definition.Key, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(group => group.Count() > 1);

        if (duplicateKeyDefinition is not null)
        {
            throw new ArgumentException(
                $"Response query key '{duplicateKeyDefinition.Key}' is duplicated.",
                nameof(queryKeyDefinitions));
        }

        var duplicatePathParamDefinition = paramDefinitions
            .GroupBy(definition => definition.Name, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(group => group.Count() > 1);
        if (duplicatePathParamDefinition is not null)
        {
            throw new ArgumentException(
                $"Response path param '{duplicatePathParamDefinition.Key}' is duplicated.",
                nameof(pathParamDefinitions));
        }

        if (keyDefinitions.Count > 0)
        {
            var definedKeys = keyDefinitions
                .Select(definition => definition.Key)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var requiredKeys = keyDefinitions
                .Where(definition => definition.Required)
                .Select(definition => definition.Key)
                .ToArray();

            foreach (var responseCase in cases)
            {
                var caseKeys = responseCase.Conditions
                    .Select(condition => condition.QueryKey)
                    .ToArray();

                var unknownCaseKey = caseKeys.FirstOrDefault(queryKey => !definedKeys.Contains(queryKey));
                if (!string.IsNullOrWhiteSpace(unknownCaseKey))
                {
                    throw new ArgumentException(
                        $"Case {responseCase.Priority} uses undefined query key '{unknownCaseKey}'.",
                        nameof(responseCases));
                }

                var duplicateCaseKey = caseKeys
                    .GroupBy(queryKey => queryKey, StringComparer.OrdinalIgnoreCase)
                    .FirstOrDefault(group => group.Count() > 1)?
                    .Key;
                if (!string.IsNullOrWhiteSpace(duplicateCaseKey))
                {
                    throw new ArgumentException(
                        $"Case {responseCase.Priority} has duplicate query key '{duplicateCaseKey}'.",
                        nameof(responseCases));
                }

                var missingRequiredKey = requiredKeys.FirstOrDefault(requiredKey =>
                    !caseKeys.Any(caseKey => string.Equals(caseKey, requiredKey, StringComparison.OrdinalIgnoreCase)));
                if (!string.IsNullOrWhiteSpace(missingRequiredKey))
                {
                    throw new ArgumentException(
                        $"Case {responseCase.Priority} is missing required query key '{missingRequiredKey}'.",
                        nameof(responseCases));
                }
            }
        }

        if (version < 1)
        {
            throw new ArgumentException("Version must be 1 or greater.", nameof(version));
        }

        var normalizedRoutePath = RouteTemplate.Normalize(routePath);
        RouteTemplate.Validate(normalizedRoutePath, nameof(routePath));
        var routePathParamNames = ExtractPathParamNames(normalizedRoutePath);

        foreach (var responseCase in cases)
        {
            var unknownCasePathParam = responseCase.PathConditions
                .Select(condition => condition.PathParam)
                .FirstOrDefault(pathParam => !routePathParamNames.Contains(pathParam));
            if (!string.IsNullOrWhiteSpace(unknownCasePathParam))
            {
                throw new ArgumentException(
                    $"Case {responseCase.Priority} uses undefined path param '{unknownCasePathParam}'.",
                    nameof(responseCases));
            }

            var duplicateCasePathParam = responseCase.PathConditions
                .Select(condition => condition.PathParam)
                .GroupBy(pathParam => pathParam, StringComparer.OrdinalIgnoreCase)
                .FirstOrDefault(group => group.Count() > 1)?
                .Key;
            if (!string.IsNullOrWhiteSpace(duplicateCasePathParam))
            {
                throw new ArgumentException(
                    $"Case {responseCase.Priority} has duplicate path param '{duplicateCasePathParam}'.",
                    nameof(responseCases));
            }
        }

        var unknownPathParamDefinition = paramDefinitions
            .Select(definition => definition.Name)
            .FirstOrDefault(paramName => !routePathParamNames.Contains(paramName));
        if (!string.IsNullOrWhiteSpace(unknownPathParamDefinition))
        {
            throw new ArgumentException(
                $"Path param definition '{unknownPathParamDefinition}' is not present in route path '{normalizedRoutePath}'.",
                nameof(pathParamDefinitions));
        }

        HttpMethod = httpMethod.ToUpperInvariant();
        RoutePath = normalizedRoutePath;
        ResponseShape = responseShape;
        ResponseTemplate = responseTemplate?.Clone();
        ResponseCases = cases.OrderBy(responseCase => responseCase.Priority).ToArray();
        QueryKeyDefinitions = keyDefinitions.ToArray();
        PathParamDefinitions = paramDefinitions.ToArray();
        Version = version;
    }

    public string HttpMethod { get; }

    public string RoutePath { get; }

    public string ResponseShape { get; }

    public JsonElement? ResponseTemplate { get; }

    public IReadOnlyCollection<ResponseCase> ResponseCases { get; }

    public IReadOnlyCollection<ResponseQueryKeyDefinition> QueryKeyDefinitions { get; }

    public IReadOnlyCollection<ResponsePathParamDefinition> PathParamDefinitions { get; }

    public int Version { get; }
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

    private static IReadOnlySet<string> ExtractPathParamNames(string routePath)
    {
        return routePath
            .Split('/', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(segment => segment.StartsWith("{", StringComparison.Ordinal)
                && segment.EndsWith("}", StringComparison.Ordinal)
                && segment.Length > 2)
            .Select(segment => segment[1..^1])
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
    }
}
