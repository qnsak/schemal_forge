namespace SchemaForge.Domain;

public static class RouteTemplate
{
    public static string Normalize(string routeTemplate)
    {
        var trimmed = routeTemplate.Trim();

        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return "/";
        }

        return trimmed.StartsWith("/", StringComparison.Ordinal) ? trimmed : $"/{trimmed}";
    }

    public static void Validate(string routeTemplate, string argumentName)
    {
        var normalized = Normalize(routeTemplate);
        var segments = SplitSegments(normalized);
        var seenParams = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var segment in segments)
        {
            var paramName = ParseParamName(segment);
            if (paramName is null)
            {
                if (segment.Contains('{') || segment.Contains('}'))
                {
                    throw new ArgumentException(
                        "Route template segment with braces must be in the form '{name}'.",
                        argumentName);
                }

                continue;
            }

            if (!IsValidParamName(paramName))
            {
                throw new ArgumentException(
                    $"Route template parameter '{paramName}' is invalid.",
                    argumentName);
            }

            if (!seenParams.Add(paramName))
            {
                throw new ArgumentException(
                    $"Route template parameter '{paramName}' is duplicated.",
                    argumentName);
            }
        }
    }

    public static IReadOnlyCollection<string> ExtractParamNames(string routeTemplate)
    {
        var normalized = Normalize(routeTemplate);
        var segments = SplitSegments(normalized);
        var result = new List<string>();

        foreach (var segment in segments)
        {
            var paramName = ParseParamName(segment);
            if (paramName is not null)
            {
                result.Add(paramName);
            }
        }

        return result;
    }

    public static int CountLiteralSegments(string routeTemplate)
    {
        var normalized = Normalize(routeTemplate);
        var segments = SplitSegments(normalized);
        var literals = 0;

        foreach (var segment in segments)
        {
            if (ParseParamName(segment) is null)
            {
                literals += 1;
            }
        }

        return literals;
    }

    public static int CountSegments(string routeTemplate)
    {
        return SplitSegments(Normalize(routeTemplate)).Length;
    }

    public static bool TryMatch(
        string routeTemplate,
        string routePath,
        out IReadOnlyDictionary<string, string> pathParams)
    {
        var templateSegments = SplitSegments(Normalize(routeTemplate));
        var pathSegments = SplitSegments(Normalize(routePath));

        if (templateSegments.Length != pathSegments.Length)
        {
            pathParams = new Dictionary<string, string>();
            return false;
        }

        var matchedParams = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        for (var index = 0; index < templateSegments.Length; index += 1)
        {
            var templateSegment = templateSegments[index];
            var pathSegment = pathSegments[index];
            var paramName = ParseParamName(templateSegment);

            if (paramName is null)
            {
                if (!string.Equals(templateSegment, pathSegment, StringComparison.Ordinal))
                {
                    pathParams = new Dictionary<string, string>();
                    return false;
                }

                continue;
            }

            if (string.IsNullOrWhiteSpace(pathSegment))
            {
                pathParams = new Dictionary<string, string>();
                return false;
            }

            matchedParams[paramName] = pathSegment;
        }

        pathParams = matchedParams;
        return true;
    }

    public static bool AreEquivalent(string leftRouteTemplate, string rightRouteTemplate)
    {
        var leftSegments = SplitSegments(Normalize(leftRouteTemplate));
        var rightSegments = SplitSegments(Normalize(rightRouteTemplate));

        if (leftSegments.Length != rightSegments.Length)
        {
            return false;
        }

        for (var index = 0; index < leftSegments.Length; index += 1)
        {
            var leftParam = ParseParamName(leftSegments[index]);
            var rightParam = ParseParamName(rightSegments[index]);

            if ((leftParam is null) != (rightParam is null))
            {
                return false;
            }

            if (leftParam is null && !string.Equals(leftSegments[index], rightSegments[index], StringComparison.Ordinal))
            {
                return false;
            }
        }

        return true;
    }

    private static string[] SplitSegments(string routeTemplate)
    {
        return routeTemplate.Split('/', StringSplitOptions.RemoveEmptyEntries);
    }

    private static string? ParseParamName(string segment)
    {
        if (!segment.StartsWith('{') || !segment.EndsWith('}'))
        {
            return null;
        }

        if (segment.Length <= 2)
        {
            return string.Empty;
        }

        return segment[1..^1];
    }

    private static bool IsValidParamName(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return false;
        }

        if (!(char.IsLetter(value[0]) || value[0] == '_'))
        {
            return false;
        }

        for (var index = 1; index < value.Length; index += 1)
        {
            var ch = value[index];
            if (!(char.IsLetterOrDigit(ch) || ch == '_'))
            {
                return false;
            }
        }

        return true;
    }
}
