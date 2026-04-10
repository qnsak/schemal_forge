using System.Text.Json;
using SchemaForge.Application;
using SchemaForge.Application.Resources;
using SchemaForge.Application.Runtime;
using SchemaForge.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddApplication();
builder.Services.AddInfrastructure();

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }))
   .WithName("Health");

app.MapPost("/admin/api/resources", async (
    CreateResourceRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        var resource = await resourceAdminService.CreateAsync(
            new CreateResourceCommand(request.RoutePath),
            cancellationToken);

        return Results.Created($"/admin/api/resources/{resource.Id}", resource);
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
});

app.MapGet("/admin/api/resources", async (
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    var resources = await resourceAdminService.GetAllAsync(cancellationToken);
    return Results.Ok(resources);
});

app.MapGet("/admin/api/resources/{id}", async (
    string id,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    var resource = await resourceAdminService.GetByIdAsync(id, cancellationToken);
    return resource is null ? Results.NotFound() : Results.Ok(resource);
});

app.MapPost("/admin/api/resources/{id}/fields", async (
    string id,
    AddFieldRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        var resource = await resourceAdminService.AddFieldAsync(
            new AddFieldCommand(id, request.Name, request.FieldType, request.ParentName),
            cancellationToken);

        return Results.Ok(resource);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (InvalidOperationException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
});

app.MapPut("/admin/api/resources/{id}/fields", async (
    string id,
    UpdateFieldsRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        var resource = await resourceAdminService.UpdateFieldsAsync(
            new UpdateFieldsCommand(
                id,
                request.Fields
                    .Select(field => new UpdateFieldItem(field.Name, field.FieldType, field.ParentName))
                    .ToArray()),
            cancellationToken);

        return Results.Ok(resource);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (InvalidOperationException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
});

app.MapPost("/admin/api/resources/{id}/records", async (
    string id,
    AddRecordRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        var resource = await resourceAdminService.AddRecordAsync(
            new AddRecordCommand(id, request.Values),
            cancellationToken);

        return Results.Ok(resource);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (InvalidOperationException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
});

app.MapPost("/admin/api/resources/{id}/records/table", async (
    string id,
    AddTableRecordRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        var resource = await resourceAdminService.AddTableRecordAsync(
            new AddTableRecordCommand(
                id,
                request.Rows
                    .Select(row => new TableRecordRow(row.Name, row.ParentName, row.DefaultValue))
                    .ToArray()),
            cancellationToken);

        return Results.Ok(resource);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (InvalidOperationException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
});

app.MapPost("/admin/api/resources/{id}/rules", async (
    string id,
    AddRuleRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        var resource = await resourceAdminService.AddRuleAsync(
            new AddRuleCommand(id, request.HttpMethod, request.RoutePath, request.ResponseShape),
            cancellationToken);

        return Results.Ok(resource);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (InvalidOperationException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
});

app.MapPut("/admin/api/resources/{id}/response", async (
    string id,
    SaveResponseRequest request,
    ResourceAdminService resourceAdminService,
    CancellationToken cancellationToken) =>
{
    try
    {
        if (request.FallbackCase is null && request.ResponseTemplate is null)
        {
            return Results.BadRequest(new { error = "Fallback case is required." });
        }

        var fallbackTemplate = request.FallbackCase?.ResponseTemplate ?? request.ResponseTemplate!.Value;
        var resource = await resourceAdminService.SaveResponseAsync(
            new SaveResponseCommand(
                id,
                request.RoutePath,
                request.ResponseShape,
                new SaveResponseFallbackCaseCommand(fallbackTemplate),
                (request.QueryKeyDefinitions ?? Array.Empty<SaveResponseQueryKeyDefinitionRequest>())
                    .Select(queryKeyDefinition => new SaveResponseQueryKeyDefinitionCommand(
                        queryKeyDefinition.Key,
                        queryKeyDefinition.Required))
                    .ToArray(),
                (request.Cases ?? Array.Empty<SaveResponseCaseRequest>())
                    .Select(responseCase => new SaveResponseCaseCommand(
                        responseCase.Priority,
                        responseCase.QueryKey,
                        responseCase.QueryValue,
                        responseCase.ResponseTemplate,
                        responseCase.Conditions?
                            .Select(condition => new SaveResponseCaseConditionCommand(
                                condition.QueryKey,
                                condition.QueryValue))
                            .ToArray(),
                        responseCase.Name,
                        responseCase.PathConditions?
                            .Select(pathCondition => new SaveResponseCasePathConditionCommand(
                                pathCondition.PathParam,
                                pathCondition.PathValue))
                            .ToArray()))
                    .ToArray(),
                request.ExpectedVersion,
                (request.PathParamDefinitions ?? Array.Empty<SaveResponsePathParamDefinitionRequest>())
                    .Select(pathParam => new SaveResponsePathParamDefinitionCommand(
                        pathParam.Name,
                        pathParam.ValueType,
                        pathParam.Example))
                    .ToArray()),
            cancellationToken);

        return Results.Ok(resource);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (InvalidOperationException exception)
    {
        return Results.BadRequest(new { error = exception.Message });
    }
    catch (ResponseConflictException exception)
    {
        return Results.Conflict(new { error = exception.Message });
    }
});

app.MapMethods("/mock/{**path}", new[] { "GET" }, async (
    string? path,
    HttpContext httpContext,
    MockRuntimeService mockRuntimeService,
    CancellationToken cancellationToken) =>
{
    var result = await mockRuntimeService.GetResponseAsync(
        new GetMockResponseQuery(
            httpContext.Request.Method,
            $"/{path ?? string.Empty}",
            httpContext.Request.Query.ToDictionary(
                pair => pair.Key,
                pair => (IReadOnlyCollection<string>)pair.Value
                    .Select(value => value ?? string.Empty)
                    .ToArray(),
                StringComparer.Ordinal)),
        cancellationToken);

    return result.Status switch
    {
        MockResponseStatus.Ok when result.Body is not null => Results.Json(result.Body),
        _ => Results.NotFound(),
    };
});

app.Run();

public partial class Program;

internal sealed record CreateResourceRequest(string RoutePath);
internal sealed record AddFieldRequest(
    string Name,
    string FieldType = "string",
    string? ParentName = null);
internal sealed record UpdateFieldsRequest(IReadOnlyCollection<UpdateFieldRequest> Fields);
internal sealed record UpdateFieldRequest(
    string Name,
    string FieldType = "string",
    string? ParentName = null);
internal sealed record AddRecordRequest(Dictionary<string, object?> Values);
internal sealed record AddTableRecordRequest(IReadOnlyCollection<AddTableRecordRowRequest> Rows);
internal sealed record AddTableRecordRowRequest(string Name, string? ParentName, string DefaultValue);
internal sealed record AddRuleRequest(string HttpMethod, string RoutePath, string ResponseShape);
internal sealed record SaveResponseRequest(
    string RoutePath,
    string ResponseShape,
    JsonElement? ResponseTemplate,
    SaveResponseFallbackCaseRequest? FallbackCase,
    IReadOnlyCollection<SaveResponseQueryKeyDefinitionRequest>? QueryKeyDefinitions,
    IReadOnlyCollection<SaveResponseCaseRequest> Cases,
    int? ExpectedVersion,
    IReadOnlyCollection<SaveResponsePathParamDefinitionRequest>? PathParamDefinitions = null);
internal sealed record SaveResponseFallbackCaseRequest(JsonElement ResponseTemplate);
internal sealed record SaveResponseQueryKeyDefinitionRequest(string Key, bool Required);
internal sealed record SaveResponseCaseRequest(
    int Priority,
    string QueryKey,
    string QueryValue,
    JsonElement ResponseTemplate,
    IReadOnlyCollection<SaveResponseCaseConditionRequest>? Conditions = null,
    string? Name = null,
    IReadOnlyCollection<SaveResponseCasePathConditionRequest>? PathConditions = null);

internal sealed record SaveResponseCaseConditionRequest(
    string QueryKey,
    string QueryValue);

internal sealed record SaveResponseCasePathConditionRequest(
    string PathParam,
    string PathValue);

internal sealed record SaveResponsePathParamDefinitionRequest(
    string Name,
    string ValueType,
    string? Example = null);
