using FluentValidation;
using Hotel.Application.Common.Exceptions;
using Hotel.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;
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
        if (context.Response.HasStarted)
        {
            _logger.LogWarning(exception, "Response đã bắt đầu gửi cho {Path}, bỏ qua ghi đè payload lỗi.", context.Request.Path);
            return;
        }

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

            case UnauthorizedException unauthorizedEx:
                statusCode = (int)HttpStatusCode.Unauthorized;
                errorMessage = unauthorizedEx.Message;
                _logger.LogWarning("Phiên đăng nhập không hợp lệ (401): {Message}", unauthorizedEx.Message);
                break;

            case NotFoundException notFoundEx:
                statusCode = (int)HttpStatusCode.NotFound;
                errorMessage = notFoundEx.Message;
                _logger.LogWarning("Không tìm thấy tài nguyên (404) [TraceId: {TraceId}]: {Message}", context.TraceIdentifier, notFoundEx.Message);
                break;

            case KeyNotFoundException keyNotFoundEx:
                statusCode = (int)HttpStatusCode.NotFound;
                errorMessage = string.IsNullOrWhiteSpace(keyNotFoundEx.Message)
                    ? "Không tìm thấy tài nguyên yêu cầu."
                    : keyNotFoundEx.Message;
                _logger.LogWarning("Không tìm thấy tài nguyên (404) [TraceId: {TraceId}]: {Message}", context.TraceIdentifier, errorMessage);
                break;

            case ConflictException conflictEx:
                statusCode = (int)HttpStatusCode.Conflict;
                errorMessage = conflictEx.Message;
                _logger.LogWarning("Trùng lặp dữ liệu duy nhất (409) [TraceId: {TraceId}]: {Message}", context.TraceIdentifier, conflictEx.Message);
                break;

            case ConcurrencyException concurrencyEx:
                statusCode = (int)HttpStatusCode.Conflict;
                errorMessage = concurrencyEx.Message;
                _logger.LogWarning("Xung đột dữ liệu đồng thời (409) [TraceId: {TraceId}]: {Message}", context.TraceIdentifier, concurrencyEx.Message);
                break;

            case DbUpdateConcurrencyException dbConcurrencyEx:
                statusCode = (int)HttpStatusCode.Conflict;
                errorMessage = "Dữ liệu phòng hoặc đơn đặt phòng vừa được một nhân viên khác cập nhật trước đó. Vui lòng tải lại màn hình và thử lại.";
                _logger.LogWarning(dbConcurrencyEx, "Xung đột phiên bản dữ liệu EF Core (409) [TraceId: {TraceId}]", context.TraceIdentifier);
                break;

            case UnauthorizedAccessException unauthorizedAccessEx:
                statusCode = (int)HttpStatusCode.Forbidden;
                errorMessage = string.IsNullOrWhiteSpace(unauthorizedAccessEx.Message)
                    ? "Bạn không có quyền truy cập tài nguyên này."
                    : unauthorizedAccessEx.Message;
                _logger.LogWarning("Lỗi phân quyền (403) [TraceId: {TraceId}]: {Message}", context.TraceIdentifier, errorMessage);
                break;

            default:
                statusCode = (int)HttpStatusCode.InternalServerError;
                errorMessage = "Hệ thống đang gặp sự cố kỹ thuật. Vui lòng thử lại sau.";
                _logger.LogError(exception, "Lỗi hệ thống tại {Path} [TraceId: {TraceId}]", context.Request.Path, context.TraceIdentifier);
                break;
        }

        context.Response.StatusCode = statusCode;

        var payload = new
        {
            status = statusCode,
            message = errorMessage,
            errors = validationErrors,
            traceId = context.TraceIdentifier,
            timestamp = DateTime.UtcNow
        };

        await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
    }
}
