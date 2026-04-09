using SchemaForge.Domain;

namespace SchemaForge.Application.Runtime;

public sealed class MockRuntimeService
{
    private readonly IMockWorldReader _mockWorldReader;

    public MockRuntimeService(IMockWorldReader mockWorldReader)
    {
        _mockWorldReader = mockWorldReader;
    }

    public async Task<MockResponse> GetResponseAsync(GetMockResponseQuery query, CancellationToken cancellationToken)
    {
        var normalizedPath = NormalizeRoutePath(query.Path);
        var resource = await _mockWorldReader.GetResourceByRoutePathAsync(normalizedPath, cancellationToken);

        if (resource is null)
        {
            return new MockResponse(MockResponseStatus.NotFound, null);
        }

        var rule = resource.ResponseRules.FirstOrDefault(responseRule =>
            responseRule.HttpMethod == query.HttpMethod.ToUpperInvariant() &&
            responseRule.RoutePath == normalizedPath);

        if (rule is null)
        {
            return new MockResponse(MockResponseStatus.NotFound, null);
        }

        var queryValues = query.Query ?? new Dictionary<string, IReadOnlyCollection<string>>(StringComparer.Ordinal);
        var matchedCase = rule.ResponseCases
            .OrderBy(responseCase => responseCase.Priority)
            .FirstOrDefault(responseCase => responseCase.Matches(queryValues));

        if (matchedCase is not null)
        {
            return new MockResponse(MockResponseStatus.Ok, matchedCase.ResponseTemplate.Clone());
        }

        if (rule.ResponseTemplate.HasValue)
        {
            return new MockResponse(MockResponseStatus.Ok, rule.ResponseTemplate.Value.Clone());
        }

        if (rule.ResponseShape == ResponseShapes.Single)
        {
            var record = resource.Records.FirstOrDefault();
            return new MockResponse(
                record is null ? MockResponseStatus.NotFound : MockResponseStatus.Ok,
                record?.Values);
        }

        var listBody = new Dictionary<string, object?>
        {
            ["items"] = resource.Records.Select(record => record.Values).ToArray(),
        };

        return new MockResponse(MockResponseStatus.Ok, listBody);
    }

    private static string NormalizeRoutePath(string path)
    {
        var trimmed = path.Trim();

        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return "/";
        }

        return trimmed.StartsWith("/", StringComparison.Ordinal) ? trimmed : $"/{trimmed}";
    }
}
