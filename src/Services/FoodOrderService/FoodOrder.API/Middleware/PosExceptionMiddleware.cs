using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace FoodOrder.API.Middleware;

public class PosExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<PosExceptionMiddleware> _logger;

    public PosExceptionMiddleware(RequestDelegate next, ILogger<PosExceptionMiddleware> logger)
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
        int statusCode;
        string message;

        switch (exception)
        {
            case ArgumentException argEx:
                statusCode = StatusCodes.Status400BadRequest;
                message = argEx.Message;
                break;

            case InvalidOperationException invEx:
                statusCode = StatusCodes.Status409Conflict;
                message = invEx.Message;
                break;

            case KeyNotFoundException notFoundEx:
                statusCode = StatusCodes.Status404NotFound;
                message = notFoundEx.Message;
                break;

            case DbUpdateException dbEx:
                _logger.LogWarning(dbEx, "Xung đột dữ liệu POS khi lưu SQL Server [TraceId: {TraceId}].", context.TraceIdentifier);
                statusCode = StatusCodes.Status409Conflict;
                message = "Dữ liệu bị trùng lặp hoặc xung đột khi lưu. Vui lòng kiểm tra lại.";
                break;

            default:
                _logger.LogError(exception, "Lỗi không mong muốn trong FoodOrder.API [TraceId: {TraceId}].", context.TraceIdentifier);
                statusCode = StatusCodes.Status500InternalServerError;
                message = "Đã xảy ra lỗi nội bộ tại hệ thống nhà hàng (POS).";
                break;
        }

        if (context.Response.HasStarted)
        {
            return;
        }

        context.Response.Clear();
        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/json; charset=utf-8";

        var payload = new
        {
            status = statusCode,
            message,
            traceId = context.TraceIdentifier,
            timestamp = DateTime.UtcNow
        };

        await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
    }
}
