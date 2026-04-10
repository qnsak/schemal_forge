namespace SchemaForge.Domain;

public sealed class ResponseCasePathCondition
{
    public ResponseCasePathCondition(string pathParam, string pathValue)
    {
        if (string.IsNullOrWhiteSpace(pathParam))
        {
            throw new ArgumentException("Path param is required.", nameof(pathParam));
        }

        if (string.IsNullOrWhiteSpace(pathValue))
        {
            throw new ArgumentException("Path value is required.", nameof(pathValue));
        }

        PathParam = pathParam.Trim();
        PathValue = pathValue.Trim();
    }

    public string PathParam { get; }

    public string PathValue { get; }
}
