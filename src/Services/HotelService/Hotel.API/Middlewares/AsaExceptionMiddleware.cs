using System.Net;
using System.Text.Json;
using Hotel.Domain.Exceptions;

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

        if (exception is DomainException domainEx)
        {
            // Lỗi vi phạm quy tắc nghiệp vụ -> Trả về 400 kèm nguyên văn câu thông báo
            statusCode = (int)HttpStatusCode.BadRequest;
            errorMessage = domainEx.Message;
            _logger.LogWarning("Lỗi nghiệp vụ: {Message}", domainEx.Message);
        }
        else
        {
            // Lỗi hệ thống bất ngờ -> Ghi log chi tiết nhưng chỉ trả thông báo chung về Client
            statusCode = (int)HttpStatusCode.InternalServerError;
            errorMessage = "Hệ thống đang gặp sự cố kỹ thuật. Vui lòng thử lại sau.";
            _logger.LogError(exception, "Lỗi hệ thống nghiêm trọng tại {Path}", context.Request.Path);
        }

        context.Response.StatusCode = statusCode;

        var payload = new
        {
            status = statusCode,
            message = errorMessage,
            timestamp = DateTime.UtcNow
        };

        string jsonResult = JsonSerializer.Serialize(payload);
        await context.Response.WriteAsync(jsonResult);
    }
}