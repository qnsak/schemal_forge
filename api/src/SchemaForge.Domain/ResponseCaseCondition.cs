namespace SchemaForge.Domain;

public sealed class ResponseCaseCondition
{
    public ResponseCaseCondition(string queryKey, string queryValue)
    {
        if (string.IsNullOrWhiteSpace(queryKey))
        {
            throw new ArgumentException("Query key is required.", nameof(queryKey));
        }

        if (string.IsNullOrWhiteSpace(queryValue))
        {
            throw new ArgumentException("Query value is required.", nameof(queryValue));
        }

        QueryKey = queryKey.Trim();
        QueryValue = queryValue.Trim();
    }

    public string QueryKey { get; }

    public string QueryValue { get; }
}
