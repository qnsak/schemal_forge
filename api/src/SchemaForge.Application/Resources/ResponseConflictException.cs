namespace SchemaForge.Application.Resources;

public sealed class ResponseConflictException : Exception
{
    public ResponseConflictException(string message) : base(message)
    {
    }
}
