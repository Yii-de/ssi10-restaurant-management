using Npgsql;

namespace RestaurantService.Api.Services;

/// <summary>
/// Cloud-deployment helpers: accept managed-Postgres URIs (Neon, Supabase, Render) and refuse to start in
/// production with the publicly known development JWT secret.
/// </summary>
public static class DeploymentConfig
{
    public const string DevelopmentJwtSecret = "SSI10-Super-Secret-Development-Key-Change-In-Prod-2026!";
    public const int MinimumJwtSecretLength = 32;

    /// <summary>
    /// Npgsql does not understand <c>postgres://user:pass@host/db?sslmode=require</c> URIs, which is the format
    /// Neon and most hosting dashboards hand out. Convert them to a key/value connection string; any value that is
    /// not a postgres URI is returned unchanged.
    /// </summary>
    public static string? NormalizeConnectionString(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return raw;

        var value = raw.Trim();
        var isUri = value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase)
                    || value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase);
        if (!isUri || !Uri.TryCreate(value, UriKind.Absolute, out var uri)) return raw;

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.Trim('/')),
        };

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            var separator = uri.UserInfo.IndexOf(':');
            builder.Username = Uri.UnescapeDataString(separator < 0 ? uri.UserInfo : uri.UserInfo[..separator]);
            if (separator >= 0)
            {
                builder.Password = Uri.UnescapeDataString(uri.UserInfo[(separator + 1)..]);
            }
        }

        // Managed databases require TLS; local ones usually do not. An explicit ?sslmode= always wins.
        var isLocalHost = uri.IsLoopback || uri.Host.Equals("postgres", StringComparison.OrdinalIgnoreCase);
        builder.SslMode = isLocalHost ? SslMode.Prefer : SslMode.Require;

        foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = pair.Split('=', 2);
            if (parts.Length != 2 || !parts[0].Equals("sslmode", StringComparison.OrdinalIgnoreCase)) continue;

            var mode = Uri.UnescapeDataString(parts[1]).Replace("-", string.Empty);
            if (Enum.TryParse<SslMode>(mode, ignoreCase: true, out var parsed)) builder.SslMode = parsed;
        }

        return builder.ConnectionString;
    }

    /// <summary>
    /// The development secret is committed to a public repository, so anyone could forge an Administrator token
    /// against a deployment that still uses it. Fail fast outside Development instead of running insecurely.
    /// </summary>
    public static void EnsureSafeJwtSecret(string? secret, bool isDevelopment)
    {
        if (isDevelopment) return;

        if (string.IsNullOrWhiteSpace(secret)
            || secret == DevelopmentJwtSecret
            || secret.Length < MinimumJwtSecretLength)
        {
            throw new InvalidOperationException(
                $"Jwt:Secret must be set to a private value of at least {MinimumJwtSecretLength} characters " +
                "when ASPNETCORE_ENVIRONMENT is not Development. Set the Jwt__Secret environment variable.");
        }
    }
}
