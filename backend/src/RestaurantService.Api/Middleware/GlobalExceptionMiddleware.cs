using System.Diagnostics;
using System.Security;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace RestaurantService.Api.Middleware;

public sealed record ApiErrorResponse(
    int StatusCode,
    string Message,
    string? Detail,
    string TraceId);

public sealed class GlobalExceptionMiddleware
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;
    private readonly IHostEnvironment _environment;

    public GlobalExceptionMiddleware(
        RequestDelegate next,
        ILogger<GlobalExceptionMiddleware> logger,
        IHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);

            if (!context.Response.HasStarted &&
                string.IsNullOrEmpty(context.Response.ContentType) &&
                context.Response.StatusCode is >= 400 and < 600)
            {
                await WriteStatusCodeResponseAsync(context, context.Response.StatusCode);
            }
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            _logger.LogDebug("Request {Method} {Path} was cancelled by the client.",
                context.Request.Method, context.Request.Path);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var traceId = Activity.Current?.Id ?? context.TraceIdentifier;
        var (statusCode, message) = MapException(exception);

        if (statusCode >= StatusCodes.Status500InternalServerError)
        {
            _logger.LogError(exception,
                "Unhandled exception on {Method} {Path} (StatusCode: {StatusCode}, TraceId: {TraceId})",
                context.Request.Method, context.Request.Path, statusCode, traceId);
        }
        else
        {
            _logger.LogWarning(exception,
                "Handled request exception on {Method} {Path} (StatusCode: {StatusCode}, TraceId: {TraceId})",
                context.Request.Method, context.Request.Path, statusCode, traceId);
        }

        if (context.Response.HasStarted)
        {
            _logger.LogWarning(
                "Response has already started for {Method} {Path}; skipping JSON error body (TraceId: {TraceId}).",
                context.Request.Method, context.Request.Path, traceId);
            return;
        }

        var detail = _environment.IsDevelopment()
            ? exception.InnerException?.Message ?? exception.Message
            : null;

        context.Response.Clear();
        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/json; charset=utf-8";

        var payload = new ApiErrorResponse(statusCode, message, detail, traceId);
        await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOptions));
    }

    private static async Task WriteStatusCodeResponseAsync(HttpContext context, int statusCode)
    {
        var traceId = Activity.Current?.Id ?? context.TraceIdentifier;
        var message = statusCode switch
        {
            StatusCodes.Status400BadRequest => "Invalid request parameters or payload.",
            StatusCodes.Status401Unauthorized => "Authentication is required or JWT token is invalid/expired.",
            StatusCodes.Status403Forbidden => "You do not have permission to perform this action.",
            StatusCodes.Status404NotFound => "The requested resource or endpoint was not found.",
            StatusCodes.Status405MethodNotAllowed => "HTTP method is not allowed for this endpoint.",
            StatusCodes.Status409Conflict => "The request conflicts with the current state of the resource.",
            _ => "An error occurred while processing the request."
        };

        context.Response.ContentType = "application/json; charset=utf-8";
        var payload = new ApiErrorResponse(statusCode, message, null, traceId);
        await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOptions));
    }

    private static (int StatusCode, string Message) MapException(Exception exception)
    {
        return exception switch
        {
            BadHttpRequestException => (
                StatusCodes.Status400BadRequest,
                "Malformed HTTP request or invalid payload."),

            FormatException or JsonException => (
                StatusCodes.Status400BadRequest,
                "Invalid data format in request."),

            ArgumentException => (
                StatusCodes.Status400BadRequest,
                "Invalid argument provided in request."),

            UnauthorizedAccessException => (
                StatusCodes.Status401Unauthorized,
                "Authentication is required to access this resource."),

            SecurityException => (
                StatusCodes.Status403Forbidden,
                "You do not have permission to perform this action."),

            KeyNotFoundException => (
                StatusCodes.Status404NotFound,
                "The requested resource was not found."),

            DbUpdateConcurrencyException => (
                StatusCodes.Status409Conflict,
                "The record was modified by another user. Please refresh and try again."),

            DbUpdateException dbEx when dbEx.InnerException is PostgresException pgEx => MapPostgresException(pgEx),

            DbUpdateException => (
                StatusCodes.Status500InternalServerError,
                "A database error occurred while saving changes."),

            _ => (
                StatusCodes.Status500InternalServerError,
                "An unexpected internal server error occurred.")
        };
    }

    private static (int StatusCode, string Message) MapPostgresException(PostgresException pgEx)
    {
        return pgEx.SqlState switch
        {
            PostgresErrorCodes.UniqueViolation => (
                StatusCodes.Status409Conflict,
                "A record with the same unique key or code already exists."),

            PostgresErrorCodes.ForeignKeyViolation => (
                StatusCodes.Status409Conflict,
                "The operation violates a related record reference constraint."),

            PostgresErrorCodes.NotNullViolation or PostgresErrorCodes.CheckViolation => (
                StatusCodes.Status400BadRequest,
                "The provided data violates required database validation constraints."),

            _ when pgEx.SqlState.StartsWith("23", StringComparison.Ordinal) => (
                StatusCodes.Status409Conflict,
                "A database integrity constraint conflict occurred."),

            _ => (
                StatusCodes.Status500InternalServerError,
                "A database error occurred while processing the request.")
        };
    }
}
