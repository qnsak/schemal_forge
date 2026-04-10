using SchemaForge.Domain;

namespace SchemaForge.Application.Resources;

public sealed class ResourceAdminService
{
    private readonly IResourceDefinitionRepository _repository;

    public ResourceAdminService(IResourceDefinitionRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResourceListItem> CreateAsync(CreateResourceCommand command, CancellationToken cancellationToken)
    {
        var resourceDefinition = new ResourceDefinition(
            command.RoutePath,
            Array.Empty<FieldDefinition>(),
            Array.Empty<RecordEntry>(),
            Array.Empty<ResponseRule>());

        var resource = await _repository.AddAsync(resourceDefinition, cancellationToken);

        return Map(resource);
    }

    public async Task<IReadOnlyCollection<ResourceListItem>> GetAllAsync(CancellationToken cancellationToken)
    {
        var resources = await _repository.GetAllAsync(cancellationToken);
        return resources.Select(Map).ToArray();
    }

    public async Task<ResourceDetailItem?> GetByIdAsync(string resourceId, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(resourceId, cancellationToken);
        return resource is null ? null : MapDetail(resource);
    }

    public async Task<ResourceListItem> AddFieldAsync(AddFieldCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.AddField(
            new FieldDefinition(command.Name, command.FieldType, command.ParentName));
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    public async Task<ResourceListItem> UpdateFieldsAsync(UpdateFieldsCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.UpdateFields(
            command.Fields
                .Select(field => new FieldDefinition(field.Name, field.FieldType, field.ParentName))
                .ToArray());
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    public async Task<ResourceListItem> AddRecordAsync(AddRecordCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.AddRecord(new RecordEntry(command.Values));
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    public async Task<ResourceListItem> AddTableRecordAsync(
        AddTableRecordCommand command,
        CancellationToken cancellationToken)
    {
        var values = TableRecordComposer.Compose(command.Rows);

        return await AddRecordAsync(
            new AddRecordCommand(command.ResourceId, values),
            cancellationToken);
    }

    public async Task<ResourceListItem> AddRuleAsync(AddRuleCommand command, CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var updatedDefinition = resource.Definition.AddRule(
            new ResponseRule(command.HttpMethod, command.RoutePath, command.ResponseShape));
        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    public async Task<ResourceListItem> SaveResponseAsync(
        SaveResponseCommand command,
        CancellationToken cancellationToken)
    {
        var resource = await _repository.GetByIdAsync(command.ResourceId, cancellationToken);

        if (resource is null)
        {
            throw new KeyNotFoundException($"Resource '{command.ResourceId}' was not found.");
        }

        var existingRules = resource.Definition.ResponseRules.ToArray();
        var existingIndex = Array.FindIndex(
            existingRules,
            existing =>
                existing.HttpMethod == "GET" &&
                existing.RoutePath == NormalizeRoutePath(command.RoutePath));

        var nextVersion = 1;

        if (existingIndex >= 0)
        {
            var existingRule = existingRules[existingIndex];
            if (command.ExpectedVersion.HasValue && existingRule.Version != command.ExpectedVersion.Value)
            {
                throw new ResponseConflictException(
                    $"Response version conflict. Expected {command.ExpectedVersion.Value}, actual {existingRule.Version}.");
            }

            nextVersion = existingRule.Version + 1;
        }
        else if (command.ExpectedVersion.HasValue && command.ExpectedVersion.Value != 0)
        {
            throw new ResponseConflictException(
                $"Response version conflict. Expected {command.ExpectedVersion.Value}, actual 0.");
        }

        if (existingIndex < 0 && existingRules.Any(existing =>
                existing.HttpMethod == "GET" &&
                RouteTemplate.AreEquivalent(existing.RoutePath, command.RoutePath)))
        {
            throw new InvalidOperationException(
                $"Rule 'GET {command.RoutePath}' conflicts with an existing route template.");
        }

        var responseRule = new ResponseRule(
            "GET",
            command.RoutePath,
            command.ResponseShape,
            command.FallbackCase.ResponseTemplate,
            command.Cases
                .Select(responseCase => new ResponseCase(
                    responseCase.Priority,
                    responseCase.Name,
                    MapResponseCaseConditions(responseCase),
                    MapResponseCasePathConditions(responseCase),
                    responseCase.ResponseTemplate,
                    command.ResponseShape))
                .ToArray(),
            nextVersion,
            MapQueryKeyDefinitions(command),
            MapPathParamDefinitions(command));

        if (existingIndex >= 0)
        {
            existingRules[existingIndex] = responseRule;
        }
        else
        {
            existingRules = existingRules.Concat([responseRule]).ToArray();
        }

        var updatedDefinition = new ResourceDefinition(
            resource.Definition.RoutePath,
            resource.Definition.Fields,
            resource.Definition.Records,
            existingRules);

        var updatedResource = await _repository.UpdateAsync(
            resource with { Definition = updatedDefinition },
            cancellationToken);

        return Map(updatedResource);
    }

    private static ResourceListItem Map(ManagedResource resource)
    {
        return new ResourceListItem(
            resource.Id,
            resource.Definition.RoutePath,
            resource.Definition.Fields.Count,
            resource.Definition.Records.Count,
            resource.Definition.ResponseRules.Count);
    }

    private static ResourceDetailItem MapDetail(ManagedResource resource)
    {
        var fields = resource.Definition.Fields
            .Select(field => new ResourceDetailFieldItem(field.Name, field.FieldType, field.ParentName))
            .ToArray();
        var records = resource.Definition.Records
            .Select(record => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>(record.Values))
            .ToArray();
        var rules = resource.Definition.ResponseRules
            .Select(rule => new ResourceDetailRuleItem(
                rule.HttpMethod,
                rule.RoutePath,
                rule.ResponseShape,
                rule.ResponseTemplate?.Clone(),
                rule.ResponseTemplate.HasValue
                    ? new ResourceDetailRuleFallbackCaseItem(rule.ResponseTemplate.Value.Clone())
                    : null,
                rule.QueryKeyDefinitions
                    .Select(definition => new ResourceDetailRuleQueryKeyDefinitionItem(
                        definition.Key,
                        definition.Required))
                    .ToArray(),
                rule.PathParamDefinitions
                    .Select(definition => new ResourceDetailRulePathParamDefinitionItem(
                        definition.Name,
                        definition.ValueType,
                        definition.Example))
                    .ToArray(),
                rule.ResponseCases
                    .Select(responseCase => new ResourceDetailRuleCaseItem(
                        responseCase.Priority,
                        responseCase.Name,
                        responseCase.QueryKey,
                        responseCase.QueryValue,
                        responseCase.ResponseTemplate.Clone(),
                        responseCase.Conditions
                            .Select(condition => new ResourceDetailRuleCaseConditionItem(
                                condition.QueryKey,
                                condition.QueryValue))
                            .ToArray(),
                        responseCase.PathConditions
                            .Select(pathCondition => new ResourceDetailRuleCasePathConditionItem(
                                pathCondition.PathParam,
                                pathCondition.PathValue))
                            .ToArray()))
                    .ToArray(),
                rule.Version))
            .ToArray();

        return new ResourceDetailItem(
            resource.Id,
            resource.Definition.RoutePath,
            fields,
            records,
            rules);
    }

    private static string NormalizeRoutePath(string routePath)
    {
        var trimmed = routePath.Trim();
        return trimmed.StartsWith("/", StringComparison.Ordinal) ? trimmed : $"/{trimmed}";
    }

    private static IReadOnlyCollection<ResponseCaseCondition> MapResponseCaseConditions(
        SaveResponseCaseCommand responseCase)
    {
        if (responseCase.Conditions is { Count: > 0 })
        {
            return responseCase.Conditions
                .Select(condition => new ResponseCaseCondition(condition.QueryKey, condition.QueryValue))
                .ToArray();
        }

        if (!string.IsNullOrWhiteSpace(responseCase.QueryKey) &&
            !string.IsNullOrWhiteSpace(responseCase.QueryValue))
        {
            return new[]
            {
                new ResponseCaseCondition(responseCase.QueryKey, responseCase.QueryValue),
            };
        }

        return Array.Empty<ResponseCaseCondition>();
    }

    private static IReadOnlyCollection<ResponseCasePathCondition> MapResponseCasePathConditions(
        SaveResponseCaseCommand responseCase)
    {
        if (responseCase.PathConditions is not { Count: > 0 })
        {
            return Array.Empty<ResponseCasePathCondition>();
        }

        return responseCase.PathConditions
            .Select(pathCondition => new ResponseCasePathCondition(
                pathCondition.PathParam,
                pathCondition.PathValue))
            .ToArray();
    }

    private static IReadOnlyCollection<ResponseQueryKeyDefinition> MapQueryKeyDefinitions(
        SaveResponseCommand command)
    {
        if (command.QueryKeyDefinitions.Count > 0)
        {
            return command.QueryKeyDefinitions
                .Select(queryKey => new ResponseQueryKeyDefinition(queryKey.Key, queryKey.Required))
                .ToArray();
        }

        return command.Cases
            .SelectMany(responseCase =>
                MapResponseCaseConditions(responseCase)
                    .Select(condition => condition.QueryKey))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(queryKey => new ResponseQueryKeyDefinition(queryKey, false))
            .ToArray();
    }

    private static IReadOnlyCollection<ResponsePathParamDefinition> MapPathParamDefinitions(
        SaveResponseCommand command)
    {
        if (command.PathParamDefinitions is null || command.PathParamDefinitions.Count == 0)
        {
            return Array.Empty<ResponsePathParamDefinition>();
        }

        return command.PathParamDefinitions
            .Select(pathParam => new ResponsePathParamDefinition(
                pathParam.Name,
                pathParam.ValueType,
                pathParam.Example))
            .ToArray();
    }
}
