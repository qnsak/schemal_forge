namespace SchemaForge.Application.Runtime;

public sealed class MockResponse
{
    public MockResponse(MockResponseStatus status, object? body)
    {
        Status = status;
        Body = body;
    }

    public MockResponseStatus Status { get; }

    public object? Body { get; }
}
