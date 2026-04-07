namespace SchemaForge.Application.Runtime;

public sealed class MockResponse
{
    public MockResponse(MockResponseStatus status, IReadOnlyDictionary<string, object?>? body)
    {
        Status = status;
        Body = body;
    }

    public MockResponseStatus Status { get; }

    public IReadOnlyDictionary<string, object?>? Body { get; }
}
