using Microsoft.Extensions.DependencyInjection;
using SchemaForge.Application.Resources;

namespace SchemaForge.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<Runtime.MockRuntimeService>();
        services.AddScoped<ResourceAdminService>();

        return services;
    }
}
