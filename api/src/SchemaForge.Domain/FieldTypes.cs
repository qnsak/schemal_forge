namespace SchemaForge.Domain;

public static class FieldTypes
{
    public const string String = "string";
    public const string Number = "number";
    public const string Boolean = "boolean";
    public const string Object = "object";

    public static readonly IReadOnlyCollection<string> All =
    [
        String,
        Number,
        Boolean,
        Object,
    ];
}
