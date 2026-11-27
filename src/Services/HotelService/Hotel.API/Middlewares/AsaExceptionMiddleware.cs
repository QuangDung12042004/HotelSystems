using FluentValidation;
using Hotel.Domain.Exceptions;
using System.Net;
using System.Text.Json;

namespace Hotel.API.Middlewares;

public class AsaExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<AsaExceptionMiddleware> _logger;

    public AsaExceptionMiddleware(RequestDelegate next, ILogger<AsaExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        context.Response.ContentType = "application/json";

        int statusCode;
        string errorMessage;
        IDictionary<string, string[]>? validationErrors = null;

        switch (exception)
        {
            case ValidationException validationEx:
                statusCode = (int)HttpStatusCode.BadRequest;
                validationErrors = validationEx.Errors
                    .GroupBy(e => e.PropertyName)
                    .ToDictionary(
                        g => g.Key,
                        g => g.Select(e => e.ErrorMessage).Distinct().ToArray());
                errorMessage = string.Join(" | ", validationEx.Errors.Select(e => e.ErrorMessage));
                _logger.LogWarning("Lỗi dữ liệu đầu vào: {Message}", errorMessage);
                break;

            case DomainException domainEx:
                statusCode = (int)HttpStatusCode.BadRequest;
                errorMessage = domainEx.Message;
                _logger.LogWarning("Lỗi nghiệp vụ: {Message}", domainEx.Message);
                break;
            case ConcurrencyException concurrencyEx:
                statusCode = (int)HttpStatusCode.Conflict; // 409 Conflict
                errorMessage = concurrencyEx.Message;
                _logger.LogWarning("Xung đột dữ liệu đồng thời (409): {Message}", concurrencyEx.Message);
                break;

            default:
                statusCode = (int)HttpStatusCode.InternalServerError;
                errorMessage = "Hệ thống đang gặp sự cố kỹ thuật. Vui lòng thử lại sau.";
                _logger.LogError(exception, "Lỗi hệ thống tại {Path}", context.Request.Path);
                break;
        }

        context.Response.StatusCode = statusCode;

        var payload = new
        {
            status = statusCode,
            message = errorMessage,
            errors = validationErrors,
            timestamp = DateTime.UtcNow
        };

        await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
    }
}