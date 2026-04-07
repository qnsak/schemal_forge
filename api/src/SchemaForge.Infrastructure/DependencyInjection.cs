using Microsoft.Extensions.DependencyInjection;
using SchemaForge.Application.Resources;
using SchemaForge.Application.Runtime;

namespace SchemaForge.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services)
    {
        services.AddSingleton<InMemoryResourceDefinitionRepository>();
        services.AddSingleton<InMemoryMockWorldReader>();
        services.AddSingleton<IResourceDefinitionRepository>(serviceProvider =>
            serviceProvider.GetRequiredService<InMemoryResourceDefinitionRepository>());
        services.AddSingleton<IMockWorldReader>(serviceProvider =>
            serviceProvider.GetRequiredService<InMemoryMockWorldReader>());

        return services;
    }
}
